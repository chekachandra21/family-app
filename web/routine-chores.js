const WEEKLY_CHORE_GROUPS = [
    { id: "pagi", label: "Pagi (Bangun & Sarapan)" },
    { id: "srj", label: "Sore (Senin, Rabu, Jumat)" },
    { id: "sks", label: "Sore (Selasa, Kamis, Sabtu)" },
    { id: "malam", label: "Malam (Sebelum Tidur)" },
    { id: "minggu", label: "Minggu (Kerja Bakti 5 Menit)" },
];

const WEEKLY_CHORES = [
    // Pagi (Bangun & Sarapan)
    {
        id: "wk-pagi-1",
        group: "pagi",
        title: "Merapikan seprai & bantal sendiri.",
        assignee: "Anak 6 Tahun (Kapten)",
    },
    {
        id: "wk-pagi-2",
        group: "pagi",
        title: "Menata piring & sendok plastik di meja.",
        assignee: "Anak 6 Tahun (Kapten)",
    },
    {
        id: "wk-pagi-3",
        group: "pagi",
        title: "Menaruh baju kotor ke keranjang.",
        assignee: "Anak 4 Tahun",
    },
    {
        id: "wk-pagi-4",
        group: "pagi",
        title: "Menaruh tisu/serbet di meja makan.",
        assignee: "Anak 4 Tahun",
    },

    // Sore (Senin, Rabu, Jumat)
    {
        id: "wk-srj-1",
        group: "srj",
        title: "Menyapu remah makanan/lantai.",
        assignee: "Anak 6 Tahun (Kapten)",
    },
    {
        id: "wk-srj-2",
        group: "srj",
        title: "Mengelap debu meja rendah.",
        assignee: "Anak 6 Tahun (Kapten)",
    },
    {
        id: "wk-srj-3",
        group: "srj",
        title: "Merapikan sepatu/sandal di rak.",
        assignee: "Anak 4 Tahun",
    },
    {
        id: "wk-srj-4",
        group: "srj",
        title: "Menyemprot daun tanaman pakai spray.",
        assignee: "Anak 4 Tahun",
    },

    // Sore (Selasa, Kamis, Sabtu)
    {
        id: "wk-sks-1",
        group: "sks",
        title: "Menyiram tanaman pakai gembor kecil.",
        assignee: "Anak 6 Tahun (Kapten)",
    },
    {
        id: "wk-sks-2",
        group: "sks",
        title: "Buang sampah mini ke tempat sampah utama.",
        assignee: "Anak 6 Tahun (Kapten)",
    },
    {
        id: "wk-sks-3",
        group: "sks",
        title: "Memungut sampah kering di lantai.",
        assignee: "Anak 4 Tahun",
    },
    {
        id: "wk-sks-4",
        group: "sks",
        title: "Mengelap tumpahan air di meja.",
        assignee: "Anak 4 Tahun",
    },

    // Malam (Sebelum Tidur)
    {
        id: "wk-malam-1",
        group: "malam",
        title: "Sortir mainan sesuai kotak jenisnya.",
        assignee: "Anak 6 Tahun (Kapten)",
    },
    {
        id: "wk-malam-2",
        group: "malam",
        title: "Siapkan baju ganti untuk besok.",
        assignee: "Anak 6 Tahun (Kapten)",
    },
    {
        id: "wk-malam-3",
        group: "malam",
        title: "Masukkan semua mainan ke kotak.",
        assignee: "Anak 4 Tahun",
    },
    {
        id: "wk-malam-4",
        group: "malam",
        title: "Susun buku cerita ke rak.",
        assignee: "Anak 4 Tahun",
    },

    // Minggu (Kerja Bakti 5 Menit)
    {
        id: "wk-minggu-1",
        group: "minggu",
        title: "Melipat handuk kecil & baju sederhana.",
        assignee: "Anak 6 Tahun (Kapten)",
    },
    {
        id: "wk-minggu-2",
        group: "minggu",
        title: "Cek & pimpin adik merapikan kamar.",
        assignee: "Anak 6 Tahun (Kapten)",
    },
    {
        id: "wk-minggu-3",
        group: "minggu",
        title: "Bantu bawa lipatan handuk ke lemari.",
        assignee: "Anak 4 Tahun",
    },
    {
        id: "wk-minggu-4",
        group: "minggu",
        title: "Lomba timer 3 menit bereskan ruang tengah.",
        assignee: "Anak 4 Tahun",
    },
];

function getWeekStartUnix() {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const day = d.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diffToMonday);
    return Math.floor(
        Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 1000
    );
}

function getWeekRangeLabel(weekStartUnix) {
    const start = new Date(weekStartUnix * 1000);
    const end = new Date((weekStartUnix + 6 * 86400) * 1000);
    const fmt = (dt) =>
        dt.toLocaleDateString("id-ID", {
            day: "numeric",
            month: "short",
            timeZone: "UTC",
        });
    return `${fmt(start)} - ${fmt(end)}`;
}

async function syncWeeklyChores(sbFn, existingChores, forceReset = false) {
    const weekStart = getWeekStartUnix();
    const existingMap = new Map((existingChores || []).map((it) => [it.id, it]));

    const hasOutdatedRoutine = WEEKLY_CHORES.some((rt) => {
        const cur = existingMap.get(rt.id);
        return cur && Number(cur.created_at || 0) < weekStart;
    });

    if (forceReset || hasOutdatedRoutine) {
        if (forceReset) {
            await sbFn("chore_items?id=not.is.null", { method: "DELETE" });
        } else {
            await sbFn(`chore_items?created_at=lt.${weekStart}`, {
                method: "DELETE",
            });
        }
        const rows = WEEKLY_CHORES.map((rt) => ({
            id: rt.id,
            title: rt.title,
            assignee: rt.assignee,
            done: false,
            created_at: weekStart,
        }));
        await sbFn("chore_items?on_conflict=id", {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify(rows),
        });
        return true;
    }

    const missing = WEEKLY_CHORES.filter((rt) => !existingMap.has(rt.id));
    if (missing.length > 0) {
        const rows = missing.map((rt) => ({
            id: rt.id,
            title: rt.title,
            assignee: rt.assignee,
            done: false,
            created_at: weekStart,
        }));
        await sbFn("chore_items?on_conflict=id", {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify(rows),
        });
        return true;
    }

    return false;
}
