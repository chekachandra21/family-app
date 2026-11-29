const SUPABASE_URL = "https://kmehywttinojjpjppvnz.supabase.co";
const SUPABASE_KEY = "sb_publishable_dQrnya6ld1cAKyHLzvV9Pw_v1yLbWf6";

const state = {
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

function formatRp(n) {
    return "Rp " + Number(n || 0).toLocaleString("id-ID");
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

function showApp() {
    $("login-screen").classList.add("hidden");
    $("app-screen").classList.remove("hidden");
    $("user-badge").textContent = `Masuk sebagai: ${state.name}`;
    const today = new Date().toISOString().slice(0, 10);
    $("sched-date").value = today;
    $("fin-date").value = today;
    $("fin-date-start").value = today;
    $("fin-date-end").value = today;
    startSync();
    loadData();
}

function logout() {
    if (state.pollTimer) {
        clearInterval(state.pollTimer);
        state.pollTimer = null;
    }
    localStorage.removeItem("family_user");
    state.name = "";
    $("login-name").value = "";
    $("app-screen").classList.add("hidden");
    $("settings-modal").classList.add("hidden");
    $("login-screen").classList.remove("hidden");
}

function startSync() {
    if (state.pollTimer) clearInterval(state.pollTimer);
    state.pollTimer = setInterval(() => {
        if (!document.hidden && state.name) loadData();
    }, 4000);
}

document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state.name) loadData();
});

async function loadData() {
    const dot = $("sync-dot");
    try {
        const [settings, shopping, schedules, rawChores, notes, finance] =
            await Promise.all([
                sb("family_settings?id=eq.1&select=family_name"),
                sb("shopping_items?select=*&order=created_at.desc"),
                sb("schedule_items?select=*&order=date.asc,time.asc"),
                sb("chore_items?select=*&order=created_at.desc"),
                sb("info_notes?select=*&order=updated_at.desc"),
                sb(
                    "finance_items?select=*&order=tx_date.desc,created_at.desc"
                ).catch(() => null),
            ]);

        let chores = rawChores || [];
        if (typeof syncWeeklyChores === "function") {
            const changed = await syncWeeklyChores(sb, chores);
            if (changed) {
                chores =
                    (await sb("chore_items?select=*&order=created_at.desc")) ||
                    [];
            }
        }

        state.data = {
            family_name:
                (settings && settings[0] && settings[0].family_name) ||
                "Keluarga Kita",
            shopping: shopping || [],
            schedules: schedules || [],
            chores: chores,
            notes: notes || [],
            finance: finance,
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
    renderFinance();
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

function renderFinance() {
    const list = $("finance-list");
    if (state.data.finance === null) {
        $("fin-in").textContent = "Rp 0";
        $("fin-out").textContent = "Rp 0";
        $("fin-bal").textContent = "Rp 0";
        $("fin-range-in").textContent = "Rp 0";
        $("fin-range-out").textContent = "Rp 0";
        $("fin-range-bal").textContent = "Rp 0";
        list.innerHTML = `<div class="empty-state">Tabel <b>finance_items</b> belum dibuat di Supabase SQL Editor.</div>`;
        return;
    }

    const allFinance = state.data.finance || [];
    const today = new Date().toISOString().slice(0, 10);
    const currentMonth = today.slice(0, 7);

    let monthIn = 0;
    let monthOut = 0;
    for (const it of allFinance) {
        if ((it.tx_date || "").startsWith(currentMonth)) {
            if (it.type === "in") monthIn += Number(it.amount || 0);
            else monthOut += Number(it.amount || 0);
        }
    }
    $("fin-in").textContent = formatRp(monthIn);
    $("fin-out").textContent = formatRp(monthOut);
    $("fin-bal").textContent = formatRp(monthIn - monthOut);

    const startVal = $("fin-date-start").value || today;
    const endVal = $("fin-date-end").value || startVal;
    const low = startVal <= endVal ? startVal : endVal;
    const high = startVal <= endVal ? endVal : startVal;

    const items = allFinance.filter(
        (it) => it.tx_date >= low && it.tx_date <= high
    );

    let rangeIn = 0;
    let rangeOut = 0;
    for (const it of items) {
        if (it.type === "in") rangeIn += Number(it.amount || 0);
        else rangeOut += Number(it.amount || 0);
    }
    $("fin-range-in").textContent = formatRp(rangeIn);
    $("fin-range-out").textContent = formatRp(rangeOut);
    $("fin-range-bal").textContent = formatRp(rangeIn - rangeOut);

    if (!items.length) {
        const label = low === high ? low : `${low} s/d ${high}`;
        list.innerHTML = `<div class="empty-state">Belum ada catatan keuangan pada tanggal ${esc(
            label
        )}.</div>`;
        return;
    }

    list.innerHTML = items
        .map(
            (it) => `
    <div class="item-card">
      <div class="item-body">
        <div class="item-title">
          <span class="badge ${it.type === "out" ? "darurat" : ""}">${
                it.type === "in" ? "+" : "-"
            } ${formatRp(it.amount)}</span>
          ${esc(it.title)}
        </div>
        <div class="item-meta">${esc(it.category || "Lainnya")} • 📅 ${esc(
                it.tx_date
            )} • Oleh: ${esc(it.added_by || "-")}</div>
      </div>
      <button class="del-btn" onclick="deleteFinance('${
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
    const routineGroupMap = new Map();
    if (
        typeof WEEKLY_CHORES !== "undefined" &&
        typeof WEEKLY_CHORE_GROUPS !== "undefined"
    ) {
        const groupLabelMap = new Map(
            WEEKLY_CHORE_GROUPS.map((g) => [g.id, g.label])
        );
        for (const rt of WEEKLY_CHORES) {
            routineGroupMap.set(rt.id, groupLabelMap.get(rt.group) || "");
        }
    }
    const sorted = [...items].sort((a, b) => Number(a.done) - Number(b.done));
    list.innerHTML = sorted
        .map((it) => {
            const grpLabel = routineGroupMap.get(it.id);
            return `
    <div class="item-card ${it.done ? "done" : ""}">
      <button class="check-btn ${
          it.done ? "checked" : ""
      }" onclick="toggleChore('${it.id}', ${Boolean(it.done)})">${
                it.done ? "✓" : ""
            }</button>
      <div class="item-body">
        <div class="item-title">${
            grpLabel ? `<span class="badge">${esc(grpLabel)}</span>` : ""
        }${esc(it.title)}</div>
        <div class="item-meta">Penanggung jawab: ${esc(
            it.assignee || "Semua"
        )}</div>
      </div>
      <button class="del-btn" onclick="deleteChore('${
          it.id
      }')" title="Hapus">🗑️</button>
    </div>
  `;
        })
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
window.deleteFinance = async (id) => {
    await sb(`finance_items?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
    loadData();
};

// Event Listeners
$("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("login-name").value.trim();
    const errEl = $("login-error");
    errEl.classList.add("hidden");
    if (!name) {
        errEl.textContent = "Nama panggilan wajib diisi";
        errEl.classList.remove("hidden");
        return;
    }
    state.name = name;
    localStorage.setItem("family_user", name);
    showApp();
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

$("form-finance").addEventListener("submit", async (e) => {
    e.preventDefault();
    const amount = parseInt($("fin-amount").value, 10);
    if (!amount || amount <= 0) return;
    const txDate = $("fin-date").value;
    await sb("finance_items", {
        method: "POST",
        body: JSON.stringify({
            id: makeID(),
            type: $("fin-type").value,
            amount,
            title: $("fin-title").value.trim(),
            category: $("fin-cat").value,
            tx_date: txDate,
            added_by: state.name,
            created_at: Math.floor(Date.now() / 1000),
        }),
    });
    $("fin-amount").value = "";
    $("fin-title").value = "";
    const curStart = $("fin-date-start").value;
    const curEnd = $("fin-date-end").value;
    if (!curStart || txDate < curStart) $("fin-date-start").value = txDate;
    if (!curEnd || txDate > curEnd) $("fin-date-end").value = txDate;
    loadData();
});

$("fin-date-start").addEventListener("change", renderFinance);
$("fin-date-end").addEventListener("change", renderFinance);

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
    await sb("family_settings?id=eq.1", {
        method: "PATCH",
        body: JSON.stringify({ family_name: familyName }),
    });
    $("settings-modal").classList.add("hidden");
    loadData();
});

// Init
if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
}

if (state.name) {
    showApp();
}
