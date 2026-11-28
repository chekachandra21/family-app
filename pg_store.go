package main

import (
	"database/sql"
	"os"
	"strings"
	"time"

	_ "github.com/lib/pq"
)

type DataStore interface {
	VerifyPin(pin string) bool
	Snapshot() FamilyData
	UpdateSettings(familyName, newPin string) error
	AddShopping(name, qty, addedBy string) (ShoppingItem, error)
	ToggleShopping(id string) error
	DeleteShopping(id string) error
	ClearDoneShopping() error
	AddSchedule(title, date, t, category, note, addedBy string) (ScheduleItem, error)
	DeleteSchedule(id string) error
	AddChore(title, assignee string) (ChoreItem, error)
	ToggleChore(id string) error
	DeleteChore(id string) error
	AddNote(title, content, category, updatedBy string) (InfoNote, error)
	DeleteNote(id string) error
}

type PostgresStore struct {
	db *sql.DB
}

func NewPostgresStore(dsn string) (*PostgresStore, error) {
	if !strings.Contains(dsn, "sslmode=") {
		sep := "?"
		if strings.Contains(dsn, "?") {
			sep = "&"
		}
		dsn += sep + "sslmode=require"
	}

	db, err := sql.Open("postgres", dsn)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(5)
	db.SetMaxIdleConns(2)
	db.SetConnMaxLifetime(30 * time.Minute)

	if err := db.Ping(); err != nil {
		return nil, err
	}

	ps := &PostgresStore{db: db}
	if err := ps.init(); err != nil {
		return nil, err
	}
	return ps, nil
}

func (p *PostgresStore) init() error {
	schema := `
CREATE TABLE IF NOT EXISTS family_settings (
	id INT PRIMARY KEY,
	family_name TEXT NOT NULL,
	pin TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS shopping_items (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	qty TEXT NOT NULL DEFAULT '',
	done BOOLEAN NOT NULL DEFAULT FALSE,
	added_by TEXT NOT NULL DEFAULT '',
	created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS schedule_items (
	id TEXT PRIMARY KEY,
	title TEXT NOT NULL,
	date TEXT NOT NULL,
	time TEXT NOT NULL DEFAULT '',
	category TEXT NOT NULL DEFAULT '',
	note TEXT NOT NULL DEFAULT '',
	added_by TEXT NOT NULL DEFAULT '',
	created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS chore_items (
	id TEXT PRIMARY KEY,
	title TEXT NOT NULL,
	assignee TEXT NOT NULL DEFAULT '',
	done BOOLEAN NOT NULL DEFAULT FALSE,
	created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS info_notes (
	id TEXT PRIMARY KEY,
	title TEXT NOT NULL,
	content TEXT NOT NULL,
	category TEXT NOT NULL DEFAULT '',
	updated_by TEXT NOT NULL DEFAULT '',
	updated_at BIGINT NOT NULL
);`
	if _, err := p.db.Exec(schema); err != nil {
		return err
	}

	var count int
	if err := p.db.QueryRow(`SELECT COUNT(*) FROM family_settings WHERE id = 1`).Scan(&count); err != nil {
		return err
	}
	if count == 0 {
		defaultPin := os.Getenv("FAMILY_PIN")
		if defaultPin == "" {
			defaultPin = "1234"
		}
		if _, err := p.db.Exec(`INSERT INTO family_settings (id, family_name, pin) VALUES (1, 'Keluarga Kita', $1)`, defaultPin); err != nil {
			return err
		}
		now := time.Now().Unix()
		today := time.Now().Format("2006-01-02")
		_, _ = p.db.Exec(`INSERT INTO shopping_items (id, name, qty, done, added_by, created_at) VALUES ($1, 'Beras 5kg', '1 karung', FALSE, 'Ibu', $2), ($3, 'Telur Ayam', '1 kg', FALSE, 'Ayah', $4)`,
			newID(), now, newID(), now-10)
		_, _ = p.db.Exec(`INSERT INTO schedule_items (id, title, date, time, category, note, added_by, created_at) VALUES ($1, 'Bayar Listrik / Token', $2, '09:00', 'Tagihan', 'Cek meteran sebelum malam', 'Ayah', $3)`,
			newID(), today, now)
		_, _ = p.db.Exec(`INSERT INTO chore_items (id, title, assignee, done, created_at) VALUES ($1, 'Buang sampah depan', 'Budi', FALSE, $2), ($3, 'Siram tanaman', 'Ibu', TRUE, $4)`,
			newID(), now, newID(), now-20)
		_, _ = p.db.Exec(`INSERT INTO info_notes (id, title, content, category, updated_by, updated_at) VALUES ($1, 'WiFi Rumah', 'Nama: RumahKita_5G' || chr(10) || 'Password: tanya Ayah/Ibu', 'Rumah', 'Ayah', $2), ($3, 'Nomor Darurat', 'Ambulans: 118 / 119' || chr(10) || 'Polisi: 110' || chr(10) || 'Pemadam: 113', 'Darurat', 'Ibu', $4)`,
			newID(), now, newID(), now)
	}
	return nil
}

func (p *PostgresStore) VerifyPin(pin string) bool {
	var dbPin string
	err := p.db.QueryRow(`SELECT pin FROM family_settings WHERE id = 1`).Scan(&dbPin)
	if err != nil {
		return false
	}
	return dbPin == pin
}

func (p *PostgresStore) Snapshot() FamilyData {
	out := FamilyData{
		FamilyName: "Keluarga Kita",
		Shopping:   []ShoppingItem{},
		Schedules:  []ScheduleItem{},
		Chores:     []ChoreItem{},
		Notes:      []InfoNote{},
	}

	_ = p.db.QueryRow(`SELECT family_name FROM family_settings WHERE id = 1`).Scan(&out.FamilyName)

	if rows, err := p.db.Query(`SELECT id, name, qty, done, added_by, created_at FROM shopping_items ORDER BY created_at DESC`); err == nil {
		defer rows.Close()
		for rows.Next() {
			var it ShoppingItem
			if rows.Scan(&it.ID, &it.Name, &it.Qty, &it.Done, &it.AddedBy, &it.CreatedAt) == nil {
				out.Shopping = append(out.Shopping, it)
			}
		}
	}

	if rows, err := p.db.Query(`SELECT id, title, date, time, category, note, added_by, created_at FROM schedule_items ORDER BY date ASC, time ASC`); err == nil {
		defer rows.Close()
		for rows.Next() {
			var it ScheduleItem
			if rows.Scan(&it.ID, &it.Title, &it.Date, &it.Time, &it.Category, &it.Note, &it.AddedBy, &it.CreatedAt) == nil {
				out.Schedules = append(out.Schedules, it)
			}
		}
	}

	if rows, err := p.db.Query(`SELECT id, title, assignee, done, created_at FROM chore_items ORDER BY created_at DESC`); err == nil {
		defer rows.Close()
		for rows.Next() {
			var it ChoreItem
			if rows.Scan(&it.ID, &it.Title, &it.Assignee, &it.Done, &it.CreatedAt) == nil {
				out.Chores = append(out.Chores, it)
			}
		}
	}

	if rows, err := p.db.Query(`SELECT id, title, content, category, updated_by, updated_at FROM info_notes ORDER BY updated_at DESC`); err == nil {
		defer rows.Close()
		for rows.Next() {
			var it InfoNote
			if rows.Scan(&it.ID, &it.Title, &it.Content, &it.Category, &it.UpdatedBy, &it.UpdatedAt) == nil {
				out.Notes = append(out.Notes, it)
			}
		}
	}

	return out
}

func (p *PostgresStore) UpdateSettings(familyName, newPin string) error {
	if familyName != "" {
		if _, err := p.db.Exec(`UPDATE family_settings SET family_name = $1 WHERE id = 1`, familyName); err != nil {
			return err
		}
	}
	if newPin != "" {
		if _, err := p.db.Exec(`UPDATE family_settings SET pin = $1 WHERE id = 1`, newPin); err != nil {
			return err
		}
	}
	return nil
}

func (p *PostgresStore) AddShopping(name, qty, addedBy string) (ShoppingItem, error) {
	item := ShoppingItem{
		ID:        newID(),
		Name:      name,
		Qty:       qty,
		Done:      false,
		AddedBy:   addedBy,
		CreatedAt: time.Now().Unix(),
	}
	_, err := p.db.Exec(`INSERT INTO shopping_items (id, name, qty, done, added_by, created_at) VALUES ($1, $2, $3, $4, $5, $6)`,
		item.ID, item.Name, item.Qty, item.Done, item.AddedBy, item.CreatedAt)
	return item, err
}

func (p *PostgresStore) ToggleShopping(id string) error {
	_, err := p.db.Exec(`UPDATE shopping_items SET done = NOT done WHERE id = $1`, id)
	return err
}

func (p *PostgresStore) DeleteShopping(id string) error {
	_, err := p.db.Exec(`DELETE FROM shopping_items WHERE id = $1`, id)
	return err
}

func (p *PostgresStore) ClearDoneShopping() error {
	_, err := p.db.Exec(`DELETE FROM shopping_items WHERE done = TRUE`)
	return err
}

func (p *PostgresStore) AddSchedule(title, date, t, category, note, addedBy string) (ScheduleItem, error) {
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
	_, err := p.db.Exec(`INSERT INTO schedule_items (id, title, date, time, category, note, added_by, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		item.ID, item.Title, item.Date, item.Time, item.Category, item.Note, item.AddedBy, item.CreatedAt)
	return item, err
}

func (p *PostgresStore) DeleteSchedule(id string) error {
	_, err := p.db.Exec(`DELETE FROM schedule_items WHERE id = $1`, id)
	return err
}

func (p *PostgresStore) AddChore(title, assignee string) (ChoreItem, error) {
	item := ChoreItem{
		ID:        newID(),
		Title:     title,
		Assignee:  assignee,
		Done:      false,
		CreatedAt: time.Now().Unix(),
	}
	_, err := p.db.Exec(`INSERT INTO chore_items (id, title, assignee, done, created_at) VALUES ($1, $2, $3, $4, $5)`,
		item.ID, item.Title, item.Assignee, item.Done, item.CreatedAt)
	return item, err
}

func (p *PostgresStore) ToggleChore(id string) error {
	_, err := p.db.Exec(`UPDATE chore_items SET done = NOT done WHERE id = $1`, id)
	return err
}

func (p *PostgresStore) DeleteChore(id string) error {
	_, err := p.db.Exec(`DELETE FROM chore_items WHERE id = $1`, id)
	return err
}

func (p *PostgresStore) AddNote(title, content, category, updatedBy string) (InfoNote, error) {
	item := InfoNote{
		ID:        newID(),
		Title:     title,
		Content:   content,
		Category:  category,
		UpdatedBy: updatedBy,
		UpdatedAt: time.Now().Unix(),
	}
	_, err := p.db.Exec(`INSERT INTO info_notes (id, title, content, category, updated_by, updated_at) VALUES ($1, $2, $3, $4, $5, $6)`,
		item.ID, item.Title, item.Content, item.Category, item.UpdatedBy, item.UpdatedAt)
	return item, err
}

func (p *PostgresStore) DeleteNote(id string) error {
	_, err := p.db.Exec(`DELETE FROM info_notes WHERE id = $1`, id)
	return err
}
