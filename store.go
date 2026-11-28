package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"sync"
	"time"
)

type ShoppingItem struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Qty       string `json:"qty"`
	Done      bool   `json:"done"`
	AddedBy   string `json:"added_by"`
	CreatedAt int64  `json:"created_at"`
}

type ScheduleItem struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	Date      string `json:"date"`
	Time      string `json:"time"`
	Category  string `json:"category"`
	Note      string `json:"note"`
	AddedBy   string `json:"added_by"`
	CreatedAt int64  `json:"created_at"`
}

type ChoreItem struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	Assignee  string `json:"assignee"`
	Done      bool   `json:"done"`
	CreatedAt int64  `json:"created_at"`
}

type InfoNote struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	Content   string `json:"content"`
	Category  string `json:"category"`
	UpdatedBy string `json:"updated_by"`
	UpdatedAt int64  `json:"updated_at"`
}

type FamilyData struct {
	FamilyName string         `json:"family_name"`
	Pin        string         `json:"pin"`
	Shopping   []ShoppingItem `json:"shopping"`
	Schedules  []ScheduleItem `json:"schedules"`
	Chores     []ChoreItem    `json:"chores"`
	Notes      []InfoNote     `json:"notes"`
}

type Store struct {
	mu       sync.RWMutex
	filePath string
	data     FamilyData
}

func newID() string {
	b := make([]byte, 6)
	if _, err := rand.Read(b); err != nil {
		return hex.EncodeToString([]byte(time.Now().Format("150405.000")))
	}
	return hex.EncodeToString(b)
}

func NewStore(filePath string) (*Store, error) {
	s := &Store{filePath: filePath}
	if err := s.load(); err != nil {
		return nil, err
	}
	return s, nil
}

func (s *Store) load() error {
	s.mu.Lock()
	defer s.mu.Unlock()

	raw, err := os.ReadFile(s.filePath)
	if os.IsNotExist(err) {
		defaultPin := os.Getenv("FAMILY_PIN")
		if defaultPin == "" {
			defaultPin = "1234"
		}
		today := time.Now().Format("2006-01-02")
		s.data = FamilyData{
			FamilyName: "Keluarga Kita",
			Pin:        defaultPin,
			Shopping: []ShoppingItem{
				{ID: newID(), Name: "Beras 5kg", Qty: "1 karung", Done: false, AddedBy: "Ibu", CreatedAt: time.Now().Unix()},
				{ID: newID(), Name: "Telur Ayam", Qty: "1 kg", Done: false, AddedBy: "Ayah", CreatedAt: time.Now().Unix() - 10},
			},
			Schedules: []ScheduleItem{
				{ID: newID(), Title: "Bayar Listrik / Token", Date: today, Time: "09:00", Category: "Tagihan", Note: "Cek meteran sebelum malam", AddedBy: "Ayah", CreatedAt: time.Now().Unix()},
			},
			Chores: []ChoreItem{
				{ID: newID(), Title: "Buang sampah depan", Assignee: "Budi", Done: false, CreatedAt: time.Now().Unix()},
				{ID: newID(), Title: "Siram tanaman", Assignee: "Ibu", Done: true, CreatedAt: time.Now().Unix() - 20},
			},
			Notes: []InfoNote{
				{ID: newID(), Title: "WiFi Rumah", Content: "Nama: RumahKita_5G\nPassword: tanya Ayah/Ibu", Category: "Rumah", UpdatedBy: "Ayah", UpdatedAt: time.Now().Unix()},
				{ID: newID(), Title: "Nomor Darurat", Content: "Ambulans: 118 / 119\nPolisi: 110\nPemadam: 113", Category: "Darurat", UpdatedBy: "Ibu", UpdatedAt: time.Now().Unix()},
			},
		}
		return s.saveLocked()
	}
	if err != nil {
		return err
	}

	if err := json.Unmarshal(raw, &s.data); err != nil {
		return err
	}
	if s.data.FamilyName == "" {
		s.data.FamilyName = "Keluarga Kita"
	}
	if s.data.Pin == "" {
		s.data.Pin = "1234"
	}
	return nil
}

func (s *Store) saveLocked() error {
	dir := filepath.Dir(s.filePath)
	if dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0755); err != nil {
			return err
		}
	}
	raw, err := json.MarshalIndent(s.data, "", "  ")
	if err != nil {
		return err
	}
	tmp := s.filePath + ".tmp"
	if err := os.WriteFile(tmp, raw, 0600); err != nil {
		return err
	}
	return os.Rename(tmp, s.filePath)
}

func (s *Store) VerifyPin(pin string) bool {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.data.Pin == pin
}

func (s *Store) Snapshot() FamilyData {
	s.mu.RLock()
	defer s.mu.RUnlock()

	out := FamilyData{
		FamilyName: s.data.FamilyName,
		Shopping:   append([]ShoppingItem(nil), s.data.Shopping...),
		Schedules:  append([]ScheduleItem(nil), s.data.Schedules...),
		Chores:     append([]ChoreItem(nil), s.data.Chores...),
		Notes:      append([]InfoNote(nil), s.data.Notes...),
	}
	sort.Slice(out.Schedules, func(i, j int) bool {
		if out.Schedules[i].Date == out.Schedules[j].Date {
			return out.Schedules[i].Time < out.Schedules[j].Time
		}
		return out.Schedules[i].Date < out.Schedules[j].Date
	})
	return out
}

func (s *Store) UpdateSettings(familyName, newPin string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if familyName != "" {
		s.data.FamilyName = familyName
	}
	if newPin != "" {
		s.data.Pin = newPin
	}
	return s.saveLocked()
}

func (s *Store) AddShopping(name, qty, addedBy string) (ShoppingItem, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	item := ShoppingItem{
		ID:        newID(),
		Name:      name,
		Qty:       qty,
		Done:      false,
		AddedBy:   addedBy,
		CreatedAt: time.Now().Unix(),
	}
	s.data.Shopping = append([]ShoppingItem{item}, s.data.Shopping...)
	return item, s.saveLocked()
}

func (s *Store) ToggleShopping(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Shopping {
		if s.data.Shopping[i].ID == id {
			s.data.Shopping[i].Done = !s.data.Shopping[i].Done
			return s.saveLocked()
		}
	}
	return nil
}

func (s *Store) DeleteShopping(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	next := s.data.Shopping[:0]
	for _, it := range s.data.Shopping {
		if it.ID != id {
			next = append(next, it)
		}
	}
	s.data.Shopping = next
	return s.saveLocked()
}

func (s *Store) ClearDoneShopping() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	next := s.data.Shopping[:0]
	for _, it := range s.data.Shopping {
		if !it.Done {
			next = append(next, it)
		}
	}
	s.data.Shopping = next
	return s.saveLocked()
}

func (s *Store) AddSchedule(title, date, t, category, note, addedBy string) (ScheduleItem, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	item := ScheduleItem{
		ID:        newID(),
		Title:     title,
		Date:      date,
		Time:      t,
		Category:  category,
		Note:      note,
		AddedBy:   addedBy,
		CreatedAt: time.Now().Unix(),
	}
	s.data.Schedules = append(s.data.Schedules, item)
	return item, s.saveLocked()
}

func (s *Store) DeleteSchedule(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	next := s.data.Schedules[:0]
	for _, it := range s.data.Schedules {
		if it.ID != id {
			next = append(next, it)
		}
	}
	s.data.Schedules = next
	return s.saveLocked()
}

func (s *Store) AddChore(title, assignee string) (ChoreItem, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	item := ChoreItem{
		ID:        newID(),
		Title:     title,
		Assignee:  assignee,
		Done:      false,
		CreatedAt: time.Now().Unix(),
	}
	s.data.Chores = append([]ChoreItem{item}, s.data.Chores...)
	return item, s.saveLocked()
}

func (s *Store) ToggleChore(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Chores {
		if s.data.Chores[i].ID == id {
			s.data.Chores[i].Done = !s.data.Chores[i].Done
			return s.saveLocked()
		}
	}
	return nil
}

func (s *Store) DeleteChore(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	next := s.data.Chores[:0]
	for _, it := range s.data.Chores {
		if it.ID != id {
			next = append(next, it)
		}
	}
	s.data.Chores = next
	return s.saveLocked()
}

func (s *Store) AddNote(title, content, category, updatedBy string) (InfoNote, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	item := InfoNote{
		ID:        newID(),
		Title:     title,
		Content:   content,
		Category:  category,
		UpdatedBy: updatedBy,
		UpdatedAt: time.Now().Unix(),
	}
	s.data.Notes = append([]InfoNote{item}, s.data.Notes...)
	return item, s.saveLocked()
}

func (s *Store) DeleteNote(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	next := s.data.Notes[:0]
	for _, it := range s.data.Notes {
		if it.ID != id {
			next = append(next, it)
		}
	}
	s.data.Notes = next
	return s.saveLocked()
}