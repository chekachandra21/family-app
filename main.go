package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
)

//go:embed web
var webFS embed.FS

type Broker struct {
	mu      sync.Mutex
	clients map[chan struct{}]struct{}
}

func NewBroker() *Broker {
	return &Broker{clients: make(map[chan struct{}]struct{})}
}

func (b *Broker) Subscribe() chan struct{} {
	ch := make(chan struct{}, 1)
	b.mu.Lock()
	b.clients[ch] = struct{}{}
	b.mu.Unlock()
	return ch
}

func (b *Broker) Unsubscribe(ch chan struct{}) {
	b.mu.Lock()
	delete(b.clients, ch)
	b.mu.Unlock()
}

func (b *Broker) Notify() {
	b.mu.Lock()
	defer b.mu.Unlock()
	for ch := range b.clients {
		select {
		case ch <- struct{}{}:
		default:
		}
	}
}

type Server struct {
	store  DataStore
	broker *Broker
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func (s *Server) requireAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		pin := strings.TrimSpace(r.Header.Get("X-Family-Pin"))
		if pin == "" {
			pin = strings.TrimSpace(r.URL.Query().Get("pin"))
		}
		if !s.store.VerifyPin(pin) {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "PIN keluarga salah"})
			return
		}
		next(w, r)
	}
}

func (s *Server) handleAuth(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var req struct {
		Pin string `json:"pin"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "format tidak valid"})
		return
	}
	if !s.store.VerifyPin(strings.TrimSpace(req.Pin)) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "PIN salah"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "data": s.store.Snapshot()})
}

func (s *Server) handleData(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, s.store.Snapshot())
}

func (s *Server) handleEvents(w http.ResponseWriter, r *http.Request) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "streaming unsupported", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")

	ch := s.broker.Subscribe()
	defer s.broker.Unsubscribe(ch)

	fmt.Fprintf(w, "event: sync\ndata: init\n\n")
	flusher.Flush()

	for {
		select {
		case <-r.Context().Done():
			return
		case <-ch:
			fmt.Fprintf(w, "event: sync\ndata: update\n\n")
			flusher.Flush()
		}
	}
}

func (s *Server) handleSettings(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var req struct {
		FamilyName string `json:"family_name"`
		NewPin     string `json:"new_pin"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "format salah"})
		return
	}
	if err := s.store.UpdateSettings(strings.TrimSpace(req.FamilyName), strings.TrimSpace(req.NewPin)); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	s.broker.Notify()
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) handleShopping(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodPost:
		var req struct {
			Name    string `json:"name"`
			Qty     string `json:"qty"`
			AddedBy string `json:"added_by"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Name) == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "nama barang wajib diisi"})
			return
		}
		item, err := s.store.AddShopping(strings.TrimSpace(req.Name), strings.TrimSpace(req.Qty), strings.TrimSpace(req.AddedBy))
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.broker.Notify()
		writeJSON(w, http.StatusCreated, item)
	case http.MethodPatch:
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if err := s.store.ToggleShopping(id); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.broker.Notify()
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	case http.MethodDelete:
		if r.URL.Query().Get("clear_done") == "1" {
			if err := s.store.ClearDoneShopping(); err != nil {
				writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
				return
			}
			s.broker.Notify()
			writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
			return
		}
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if err := s.store.DeleteShopping(id); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.broker.Notify()
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	default:
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
	}
}

func (s *Server) handleSchedules(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodPost:
		var req struct {
			Title    string `json:"title"`
			Date     string `json:"date"`
			Time     string `json:"time"`
			Category string `json:"category"`
			Note     string `json:"note"`
			AddedBy  string `json:"added_by"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.Date) == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "judul dan tanggal wajib diisi"})
			return
		}
		item, err := s.store.AddSchedule(strings.TrimSpace(req.Title), strings.TrimSpace(req.Date), strings.TrimSpace(req.Time), strings.TrimSpace(req.Category), strings.TrimSpace(req.Note), strings.TrimSpace(req.AddedBy))
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.broker.Notify()
		writeJSON(w, http.StatusCreated, item)
	case http.MethodDelete:
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if err := s.store.DeleteSchedule(id); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.broker.Notify()
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	default:
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
	}
}

func (s *Server) handleChores(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodPost:
		var req struct {
			Title    string `json:"title"`
			Assignee string `json:"assignee"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Title) == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "nama tugas wajib diisi"})
			return
		}
		item, err := s.store.AddChore(strings.TrimSpace(req.Title), strings.TrimSpace(req.Assignee))
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.broker.Notify()
		writeJSON(w, http.StatusCreated, item)
	case http.MethodPatch:
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if err := s.store.ToggleChore(id); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.broker.Notify()
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	case http.MethodDelete:
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if err := s.store.DeleteChore(id); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.broker.Notify()
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	default:
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
	}
}

func (s *Server) handleNotes(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodPost:
		var req struct {
			Title     string `json:"title"`
			Content   string `json:"content"`
			Category  string `json:"category"`
			UpdatedBy string `json:"updated_by"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.Content) == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "judul dan isi catatan wajib diisi"})
			return
		}
		item, err := s.store.AddNote(strings.TrimSpace(req.Title), strings.TrimSpace(req.Content), strings.TrimSpace(req.Category), strings.TrimSpace(req.UpdatedBy))
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.broker.Notify()
		writeJSON(w, http.StatusCreated, item)
	case http.MethodDelete:
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if err := s.store.DeleteNote(id); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.broker.Notify()
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	default:
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
	}
}

func localIPs() []string {
	var ips []string
	ifaces, err := net.Interfaces()
	if err != nil {
		return ips
	}
	for _, iface := range ifaces {
		if iface.Flags&net.FlagUp == 0 || iface.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, err := iface.Addrs()
		if err != nil {
			continue
		}
		for _, addr := range addrs {
			var ip net.IP
			switch v := addr.(type) {
			case *net.IPNet:
				ip = v.IP
			case *net.IPAddr:
				ip = v.IP
			}
			if ip == nil || ip.IsLoopback() {
				continue
			}
			if ip4 := ip.To4(); ip4 != nil {
				ips = append(ips, ip4.String())
			}
		}
	}
	return ips
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	dataPath := os.Getenv("DATA_FILE")
	if dataPath == "" {
		dataPath = "data/family.json"
	}

	var store DataStore
	var err error
	if dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL")); dbURL != "" {
		store, err = NewPostgresStore(dbURL)
		if err != nil {
			log.Fatalf("gagal terhubung ke PostgreSQL: %v", err)
		}
		log.Println("Mode Cloud: menggunakan database PostgreSQL")
	} else {
		store, err = NewStore(dataPath)
		if err != nil {
			log.Fatalf("gagal memuat data lokal: %v", err)
		}
		log.Printf("Mode Lokal: menggunakan file %s", dataPath)
	}

	srv := &Server{
		store:  store,
		broker: NewBroker(),
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.HandleFunc("/api/auth", srv.handleAuth)
	mux.HandleFunc("/api/data", srv.requireAuth(srv.handleData))
	mux.HandleFunc("/api/events", srv.requireAuth(srv.handleEvents))
	mux.HandleFunc("/api/settings", srv.requireAuth(srv.handleSettings))
	mux.HandleFunc("/api/shopping", srv.requireAuth(srv.handleShopping))
	mux.HandleFunc("/api/schedules", srv.requireAuth(srv.handleSchedules))
	mux.HandleFunc("/api/chores", srv.requireAuth(srv.handleChores))
	mux.HandleFunc("/api/notes", srv.requireAuth(srv.handleNotes))

	staticFS, err := fs.Sub(webFS, "web")
	if err != nil {
		log.Fatal(err)
	}
	mux.Handle("/", http.FileServer(http.FS(staticFS)))

	log.Printf("Aplikasi Keluarga berjalan di http://localhost:%s", port)
	for _, ip := range localIPs() {
		log.Printf("Akses dari HP (satu WiFi): http://%s:%s", ip, port)
	}
	log.Printf("PIN default (jika file data baru): 1234")

	if err := http.ListenAndServe(":"+port, mux); err != nil {
		log.Fatal(err)
	}
}
