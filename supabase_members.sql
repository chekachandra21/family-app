-- Jalankan di Supabase SQL Editor untuk membuat tabel anggota login keluarga
CREATE TABLE IF NOT EXISTS public.family_members (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

INSERT INTO public.family_members (id, name) VALUES
  (1, 'Mamah'),
  (2, 'Papah'),
  (3, 'Kakak'),
  (4, 'Teteh')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;

-- Pastikan akses anon read diizinkan (menyesuaikan tabel keluarga lain)
ALTER TABLE public.family_members DISABLE ROW LEVEL SECURITY;

-- Tambah kolom format pengulangan jadwal (sekali, harian, mingguan, bulanan)
ALTER TABLE public.schedule_items
  ADD COLUMN IF NOT EXISTS repeat TEXT NOT NULL DEFAULT 'sekali';

-- Tambah kolom format pengulangan tugas rumah (harian, mingguan, bulanan, sekali)
ALTER TABLE public.chore_items
  ADD COLUMN IF NOT EXISTS repeat TEXT NOT NULL DEFAULT 'harian',
  ADD COLUMN IF NOT EXISTS due_date TEXT DEFAULT '';

-- Tabel statistik & riwayat Challenge Belajar
CREATE TABLE IF NOT EXISTS public.learn_results (
  id TEXT PRIMARY KEY,
  member_name TEXT NOT NULL,
  chore_id TEXT DEFAULT '',
  mode TEXT NOT NULL,
  age INTEGER NOT NULL DEFAULT 6,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  played_at BIGINT NOT NULL
);
ALTER TABLE public.learn_results DISABLE ROW LEVEL SECURITY;
