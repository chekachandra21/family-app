const SUPABASE_URL = "https://kmehywttinojjpjppvnz.supabase.co";
const SUPABASE_KEY = "sb_publishable_dQrnya6ld1cAKyHLzvV9Pw_v1yLbWf6";

const state = {
    pin: localStorage.getItem("family_pin") || "",
    name: localStorage.getItem("family_user") || "",
    activeTab: "shopping",
    data: null,
    pollTimer: null,
};

const $ = (id) => document.getElementById(id);

function esc(str) {
    const div = document.createElement("div");
    div.textContent = str ?? "";
    return div.innerHTML;
}

function makeID() {
    if (crypto.randomUUID) return crypto.randomUUID().slice(0, 12);
    return Math.random().toString(36).slice(2, 12);
}

async function sb(path, options = {}) {
    const headers = {
        apikey: SUPABASE_KEY,
        "Content-Type": "application/json",
        ...(options.headers || {}),
    };
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
        ...options,
        headers,
    });
    if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(errText || `HTTP ${res.status}`);
    }
    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
}

async function verifyFamilyPin(pin) {
    const rows = await sb(`family_settings?id=eq.1&select=family_name,pin`);
    if (!rows || !rows.length) {
        throw new Error("Tabel database belum dibuat di Supabase SQL Editor");
    }
    if (rows[0].pin !== pin) {
        throw new Error("PIN keluarga salah");
    }
    return rows[0];
}

function showApp() {
    $("login-screen").classList.add("hidden");
    $("app-screen").classList.remove("hidden");
    $("user-badge").textContent = `Masuk sebagai: ${state.name}`;
    $("sched-date").value = new Date().toISOString().slice(0, 10);
    startSync();
    loadData();
}

function logout() {
    if (state.pollTimer) {
        clearInterval(state.pollTimer);
        state.pollTimer = null;
    }
    localStorage.removeItem("family_pin");
    state.pin = "";
    $("app-screen").classList.add("hidden");
    $("settings-modal").classList.add("hidden");
    $("login-screen").classList.remove("hidden");
}

function startSync() {
    if (state.pollTimer) clearInterval(state.pollTimer);
    state.pollTimer = setInterval(() => {
        if (!document.hidden && state.pin) loadData();
    }, 4000);
}

document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state.pin) loadData();
});

async function loadData() {
    const dot = $("sync-dot");
    try {
        const [settings, shopping, schedules, chores, notes] =
            await Promise.all([
                sb("family_settings?id=eq.1&select=family_name,pin"),
                sb("shopping_items?select=*&order=created_at.desc"),
                sb("schedule_items?select=*&order=date.asc,time.asc"),
                sb("chore_items?select=*&order=created_at.desc"),
                sb("info_notes?select=*&order=updated_at.desc"),
            ]);

        if (settings && settings.length && settings[0].pin !== state.pin) {
            logout();
            return;
        }

        state.data = {
            family_name:
                (settings && settings[0] && settings[0].family_name) ||
                "Keluarga Kita",
            shopping: shopping || [],
            schedules: schedules || [],
            chores: chores || [],
            notes: notes || [],
        };
        localStorage.setItem("family_cache", JSON.stringify(state.data));
        dot.classList.add("online");
        render();
    } catch (e) {
        dot.classList.remove("online");
        const cached = localStorage.getItem("family_cache");
        if (cached) {
            state.data = JSON.parse(cached);
            render();
        }
    }
}

function render() {
    if (!state.data) return;
    $("family-title").textContent = state.data.family_name || "Keluarga Kita";
    $("set-family-name").value = state.data.family_name || "";

    renderShopping();
    renderSchedules();
    renderChores();
    renderNotes();
}

function renderShopping() {
    const list = $("shopping-list");
    const items = state.data.shopping || [];
    if (!items.length) {
        list.innerHTML = `<div class="empty-state">Belum ada daftar belanja.</div>`;
        return;
    }
    const sorted = [...items].sort((a, b) => Number(a.done) - Number(b.done));
    list.innerHTML = sorted
        .map(
            (it) => `
    <div class="item-card ${it.done ? "done" : ""}">
      <button class="check-btn ${
          it.done ? "checked" : ""
      }" onclick="toggleShop('${it.id}', ${Boolean(it.done)})">${
                it.done ? "✓" : ""
            }</button>
      <div class="item-body">
        <div class="item-title">${esc(it.name)} ${
                it.qty ? `<span class="badge">${esc(it.qty)}</span>` : ""
            }</div>
        <div class="item-meta">Oleh: ${esc(it.added_by || "-")}</div>
      </div>
      <button class="del-btn" onclick="deleteShop('${
          it.id
      }')" title="Hapus">🗑️</button>
    </div>
  `
        )
        .join("");
}

function renderSchedules() {
    const list = $("schedule-list");
    const items = state.data.schedules || [];
    if (!items.length) {
        list.innerHTML = `<div class="empty-state">Belum ada jadwal keluarga.</div>`;
        return;
    }
    list.innerHTML = items
        .map(
            (it) => `
    <div class="item-card">
      <div class="item-body">
        <div class="item-title">
          <span class="badge">${esc(it.category || "Acara")}</span>
          ${esc(it.title)}
        </div>
        <div class="item-meta">📅 ${esc(it.date)} ${
                it.time ? `• ⏰ ${esc(it.time)}` : ""
            } • Oleh: ${esc(it.added_by || "-")}</div>
        ${it.note ? `<div class="item-meta">${esc(it.note)}</div>` : ""}
      </div>
      <button class="del-btn" onclick="deleteSchedule('${
          it.id
      }')" title="Hapus">🗑️</button>
    </div>
  `
        )
        .join("");
}

function renderChores() {
    const list = $("chore-list");
    const items = state.data.chores || [];
    if (!items.length) {
        list.innerHTML = `<div class="empty-state">Belum ada tugas rumah.</div>`;
        return;
    }
    const sorted = [...items].sort((a, b) => Number(a.done) - Number(b.done));
    list.innerHTML = sorted
        .map(
            (it) => `
    <div class="item-card ${it.done ? "done" : ""}">
      <button class="check-btn ${
          it.done ? "checked" : ""
      }" onclick="toggleChore('${it.id}', ${Boolean(it.done)})">${
                it.done ? "✓" : ""
            }</button>
      <div class="item-body">
        <div class="item-title">${esc(it.title)}</div>
        <div class="item-meta">Penanggung jawab: ${esc(
            it.assignee || "Semua"
        )}</div>
      </div>
      <button class="del-btn" onclick="deleteChore('${
          it.id
      }')" title="Hapus">🗑️</button>
    </div>
  `
        )
        .join("");
}

function renderNotes() {
    const list = $("note-list");
    const items = state.data.notes || [];
    if (!items.length) {
        list.innerHTML = `<div class="empty-state">Belum ada info penting.</div>`;
        return;
    }
    list.innerHTML = items
        .map(
            (it) => `
    <div class="item-card">
      <div class="item-body">
        <div class="item-title">
          <span class="badge ${
              it.category === "Darurat" ? "darurat" : ""
          }">${esc(it.category || "Info")}</span>
          ${esc(it.title)}
        </div>
        <p class="note-content">${esc(it.content)}</p>
        <div class="item-meta">Diperbarui oleh: ${esc(
            it.updated_by || "-"
        )}</div>
      </div>
      <button class="del-btn" onclick="deleteNote('${
          it.id
      }')" title="Hapus">🗑️</button>
    </div>
  `
        )
        .join("");
}

// Actions
window.toggleShop = async (id, currentDone) => {
    await sb(`shopping_items?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ done: !currentDone }),
    });
    loadData();
};
window.deleteShop = async (id) => {
    await sb(`shopping_items?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
    loadData();
};
window.deleteSchedule = async (id) => {
    await sb(`schedule_items?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
    loadData();
};
window.toggleChore = async (id, currentDone) => {
    await sb(`chore_items?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ done: !currentDone }),
    });
    loadData();
};
window.deleteChore = async (id) => {
    await sb(`chore_items?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
    loadData();
};
window.deleteNote = async (id) => {
    await sb(`info_notes?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
    loadData();
};

// Event Listeners
$("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("login-name").value.trim();
    const pin = $("login-pin").value.trim();
    const errEl = $("login-error");
    errEl.classList.add("hidden");
    try {
        await verifyFamilyPin(pin);
        state.pin = pin;
        state.name = name;
        localStorage.setItem("family_pin", pin);
        localStorage.setItem("family_user", name);
        showApp();
    } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove("hidden");
    }
});

$("form-shopping").addEventListener("submit", async (e) => {
    e.preventDefault();
    await sb("shopping_items", {
        method: "POST",
        body: JSON.stringify({
            id: makeID(),
            name: $("shop-name").value.trim(),
            qty: $("shop-qty").value.trim(),
            done: false,
            added_by: state.name,
            created_at: Math.floor(Date.now() / 1000),
        }),
    });
    $("shop-name").value = "";
    $("shop-qty").value = "";
    loadData();
});

$("btn-clear-shop").addEventListener("click", async () => {
    await sb("shopping_items?done=eq.true", { method: "DELETE" });
    loadData();
});

$("form-schedule").addEventListener("submit", async (e) => {
    e.preventDefault();
    await sb("schedule_items", {
        method: "POST",
        body: JSON.stringify({
            id: makeID(),
            title: $("sched-title").value.trim(),
            date: $("sched-date").value,
            time: $("sched-time").value,
            category: $("sched-cat").value,
            note: $("sched-note").value.trim(),
            added_by: state.name,
            created_at: Math.floor(Date.now() / 1000),
        }),
    });
    $("sched-title").value = "";
    $("sched-note").value = "";
    loadData();
});

$("form-chore").addEventListener("submit", async (e) => {
    e.preventDefault();
    await sb("chore_items", {
        method: "POST",
        body: JSON.stringify({
            id: makeID(),
            title: $("chore-title").value.trim(),
            assignee: $("chore-assignee").value.trim() || state.name,
            done: false,
            created_at: Math.floor(Date.now() / 1000),
        }),
    });
    $("chore-title").value = "";
    $("chore-assignee").value = "";
    loadData();
});

$("form-note").addEventListener("submit", async (e) => {
    e.preventDefault();
    await sb("info_notes", {
        method: "POST",
        body: JSON.stringify({
            id: makeID(),
            title: $("note-title").value.trim(),
            category: $("note-cat").value,
            content: $("note-content").value.trim(),
            updated_by: state.name,
            updated_at: Math.floor(Date.now() / 1000),
        }),
    });
    $("note-title").value = "";
    $("note-content").value = "";
    loadData();
});

// Tab navigation
document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        document
            .querySelectorAll(".nav-btn")
            .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        document
            .querySelectorAll(".tab-panel")
            .forEach((p) => p.classList.add("hidden"));
        $(`tab-${tab}`).classList.remove("hidden");
    });
});

// Settings modal
$("btn-settings").addEventListener("click", () =>
    $("settings-modal").classList.remove("hidden")
);
$("btn-close-settings").addEventListener("click", () =>
    $("settings-modal").classList.add("hidden")
);
$("btn-logout").addEventListener("click", logout);

$("form-settings").addEventListener("submit", async (e) => {
    e.preventDefault();
    const familyName = $("set-family-name").value.trim();
    const newPin = $("set-new-pin").value.trim();
    const payload = { family_name: familyName };
    if (newPin) payload.pin = newPin;
    await sb("family_settings?id=eq.1", {
        method: "PATCH",
        body: JSON.stringify(payload),
    });
    if (newPin) {
        state.pin = newPin;
        localStorage.setItem("family_pin", newPin);
    }
    $("set-new-pin").value = "";
    $("settings-modal").classList.add("hidden");
    loadData();
});

// Init
if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
}

if (state.pin && state.name) {
    showApp();
} else if (state.name) {
    $("login-name").value = state.name;
}
