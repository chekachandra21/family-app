const SUPABASE_URL = "https://kmehywttinojjpjppvnz.supabase.co";
const SUPABASE_KEY = "sb_publishable_dQrnya6ld1cAKyHLzvV9Pw_v1yLbWf6";
const DEFAULT_MEMBERS = ["Mamah", "Papah", "Kakak", "Teteh"];
const PARENT_NAMES = new Set(["Mamah", "Papah"]);

const state = {
    name: localStorage.getItem("family_user") || "",
    members: [...DEFAULT_MEMBERS],
    activeTab: "shopping",
    choreFilter: "all",
    choreRepeatFilter: "all",
    scheduleFilter: "all",
    editing: {
        shopping: null,
        finance: null,
        schedule: null,
        chore: null,
        note: null,
    },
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

function isParent() {
    return PARENT_NAMES.has(state.name);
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

function normalizeMemberNames(list) {
    const rename = { fatia: "Kakak", fauzia: "Teteh" };
    const out = [];
    const seen = new Set();
    for (const raw of list) {
        const clean = String(raw || "").trim();
        if (!clean) continue;
        const mapped = rename[clean.toLowerCase()] || clean;
        const key = mapped.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            out.push(mapped);
        }
    }
    return out;
}

async function fetchAllowedMembers() {
    try {
        const rows = await sb("family_members?select=id,name&order=id.asc");
        if (Array.isArray(rows) && rows.length > 0) {
            const names = normalizeMemberNames(rows.map((r) => r.name));
            if (names.length > 0) {
                state.members = names;
                localStorage.setItem(
                    "family_members_cache",
                    JSON.stringify(names)
                );
                return names;
            }
        }
    } catch {
        const cached = localStorage.getItem("family_members_cache");
        if (cached) {
            try {
                const parsed = JSON.parse(cached);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    const names = normalizeMemberNames(parsed);
                    state.members = names;
                    return names;
                }
            } catch {}
        }
    }
    state.members = [...DEFAULT_MEMBERS];
    return state.members;
}

function matchMemberName(inputName, members = state.members) {
    const q = String(inputName || "")
        .trim()
        .toLowerCase();
    if (!q) return null;
    return members.find((m) => m.toLowerCase() === q) || null;
}

function populateChoreAssigneeSelect(selectedValue = state.name) {
    const sel = $("chore-assignee");
    if (!sel) return;
    const options = [...state.members];
    if (selectedValue && !options.includes(selectedValue)) {
        options.push(selectedValue);
    }
    sel.innerHTML = options
        .map((opt) => `<option value="${esc(opt)}">${esc(opt)}</option>`)
        .join("");
    if (selectedValue && options.includes(selectedValue)) {
        sel.value = selectedValue;
    } else if (state.name && options.includes(state.name)) {
        sel.value = state.name;
    }
}

const WEEKDAY_NAMES = [
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
];

function initMonthdayOptions(selectId) {
    const sel = $(selectId);
    if (!sel || sel.options.length > 0) return;
    sel.innerHTML = Array.from({ length: 31 }, (_, i) => {
        const d = i + 1;
        return `<option value="${d}">Setiap tanggal ${d}</option>`;
    }).join("");
}

function updateWhenInputs(prefix, defaultMode) {
    const repeat = $(`${prefix}-repeat`)?.value || defaultMode;
    const row = $(`${prefix}-when-row`);
    const dateEl = $(`${prefix}-date`);
    const weekEl = $(`${prefix}-weekday`);
    const monthEl = $(`${prefix}-monthday`);
    if (!row || !dateEl || !weekEl || !monthEl) return;

    dateEl.classList.add("hidden");
    weekEl.classList.add("hidden");
    monthEl.classList.add("hidden");
    dateEl.required = false;

    if (repeat === "harian") {
        row.classList.add("hidden");
    } else if (repeat === "mingguan") {
        row.classList.remove("hidden");
        weekEl.classList.remove("hidden");
    } else if (repeat === "bulanan") {
        row.classList.remove("hidden");
        monthEl.classList.remove("hidden");
    } else {
        row.classList.remove("hidden");
        dateEl.classList.remove("hidden");
        dateEl.required = true;
    }
}

function resolveRepeatDate(prefix, defaultMode) {
    const repeat = $(`${prefix}-repeat`)?.value || defaultMode;
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const fmt = (d) =>
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (repeat === "harian") {
        return fmt(now);
    }
    if (repeat === "mingguan") {
        const targetDay = parseInt($(`${prefix}-weekday`).value, 10);
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const diff = (targetDay - d.getDay() + 7) % 7;
        d.setDate(d.getDate() + diff);
        return fmt(d);
    }
    if (repeat === "bulanan") {
        const dayNum = parseInt($(`${prefix}-monthday`).value, 10) || 1;
        const y = now.getFullYear();
        const m = now.getMonth();
        const maxInMonth = new Date(y, m + 1, 0).getDate();
        const clamped = Math.min(dayNum, maxInMonth);
        return `${y}-${pad(m + 1)}-${pad(clamped)}`;
    }
    return $(`${prefix}-date`).value || fmt(now);
}

function formatRepeatWhen(repeat, dateStr) {
    if (repeat === "harian") {
        return "🔁 Setiap hari";
    }
    if (repeat === "mingguan") {
        const dt = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
        const dayName = Number.isNaN(dt.getTime())
            ? "-"
            : WEEKDAY_NAMES[dt.getDay()];
        return `🔁 Setiap ${dayName}`;
    }
    if (repeat === "bulanan") {
        const dayNum = dateStr ? parseInt(dateStr.slice(8, 10), 10) : 1;
        return `🔁 Setiap tanggal ${dayNum || 1}`;
    }
    if (repeat === "sekali" && dateStr) {
        return `📅 ${esc(dateStr)}`;
    }
    return "";
}

// Schedule repeat storage helpers (native column with clean fallback)
function parseScheduleMeta(it) {
    const valid = new Set(["sekali", "harian", "mingguan", "bulanan"]);
    const rawNote = String(it.note || "");
    if (it.repeat && valid.has(String(it.repeat).toLowerCase())) {
        return {
            repeat: String(it.repeat).toLowerCase(),
            cleanNote: rawNote,
        };
    }
    const m = rawNote.match(/^\[Jadwal:(harian|mingguan|bulanan)\]\s*(.*)$/is);
    if (m) {
        return {
            repeat: m[1].toLowerCase(),
            cleanNote: m[2].trim(),
        };
    }
    return { repeat: "sekali", cleanNote: rawNote };
}

function encodeNoteWithRepeat(repeat, cleanNote) {
    if (!repeat || repeat === "sekali") return cleanNote;
    return cleanNote ? `[Jadwal:${repeat}] ${cleanNote}` : `[Jadwal:${repeat}]`;
}

async function saveScheduleRecord(method, path, baseFields, repeat, cleanNote) {
    try {
        await sb(path, {
            method,
            body: JSON.stringify({
                ...baseFields,
                repeat,
                note: cleanNote,
            }),
        });
    } catch (err) {
        const msg = String(err?.message || "");
        if (msg.includes("repeat") || msg.includes("PGRST204")) {
            await sb(path, {
                method,
                body: JSON.stringify({
                    ...baseFields,
                    note: encodeNoteWithRepeat(repeat, cleanNote),
                }),
            });
        } else {
            throw err;
        }
    }
}

// Chore repeat storage helpers (native column with clean fallback)
function parseChoreMeta(it) {
    const valid = new Set(["sekali", "harian", "mingguan", "bulanan"]);
    const rawTitle = String(it.title || "");
    if (it.repeat && valid.has(String(it.repeat).toLowerCase())) {
        return {
            repeat: String(it.repeat).toLowerCase(),
            dueDate: String(it.due_date || ""),
            cleanTitle: rawTitle,
        };
    }
    const m = rawTitle.match(
        /^\[Tugas:(harian|mingguan|bulanan|sekali)(?::(\d{4}-\d{2}-\d{2}))?\]\s*(.*)$/is
    );
    if (m) {
        return {
            repeat: m[1].toLowerCase(),
            dueDate: m[2] || "",
            cleanTitle: m[3].trim(),
        };
    }
    return { repeat: "", dueDate: "", cleanTitle: rawTitle };
}

function encodeTitleWithRepeat(repeat, dueDate, cleanTitle) {
    if (!repeat) return cleanTitle;
    const tag =
        repeat === "harian"
            ? `[Tugas:harian]`
            : `[Tugas:${repeat}:${dueDate || ""}]`;
    return `${tag} ${cleanTitle}`.trim();
}

// Challenge Belajar: disimpan sebagai tag "[Belajar:<mode>]" di judul tugas
function getGameModes() {
    return (window.LearnGame && window.LearnGame.MODES) || {};
}

function parseChallenge(cleanTitle) {
    const m = String(cleanTitle || "").match(/^\[Belajar:([a-z]+)\]\s*(.*)$/is);
    if (!m) return { game: "", title: String(cleanTitle || "") };
    return { game: m[1].toLowerCase(), title: m[2].trim() };
}

function encodeChallengeTitle(game, title) {
    return game ? `[Belajar:${game}] ${title}`.trim() : title;
}

function gameLabel(modeKey) {
    const m = getGameModes()[modeKey];
    return m ? `${m.icon} ${m.label} (${m.age} th)` : modeKey;
}

function populateChoreGameSelect(selected) {
    const sel = $("chore-game");
    if (!sel) return;
    const modes = getGameModes();
    sel.innerHTML = [4, 6]
        .map((age) => {
            const opts = Object.entries(modes)
                .filter(([, m]) => m.age === age)
                .map(
                    ([key, m]) =>
                        `<option value="${key}">${m.icon} ${esc(
                            m.label
                        )}</option>`
                )
                .join("");
            return `<optgroup label="Umur ${age} Tahun">${opts}</optgroup>`;
        })
        .join("");
    if (selected && modes[selected]) sel.value = selected;
}

function updateChoreKindInputs() {
    const isLearn = $("chore-kind").value === "belajar";
    $("chore-game").classList.toggle("hidden", !isLearn);
    $("chore-title").placeholder = isLearn
        ? "Nama challenge (opsional, cth: Latihan pagi)"
        : "Tugas rumah (cth: Cuci piring)";
    $("chore-title").required = !isLearn;
}

function playChallenge(id) {
    const it = (state.data?.chores || []).find((x) => x.id === id);
    if (!it || !window.LearnGame) return;
    const { cleanTitle } = parseChoreMeta(it);
    const ch = parseChallenge(cleanTitle);
    if (!ch.game) return;
    const playerName = isParent() ? it.assignee || state.name : state.name;
    window.LearnGame.open({
        mode: ch.game,
        challenge: {
            title: ch.title || gameLabel(ch.game),
            onFinish: async (res) => {
                await sb("learn_results", {
                    method: "POST",
                    body: JSON.stringify({
                        id: makeID(),
                        member_name: playerName,
                        chore_id: id,
                        mode: res.mode,
                        age: res.age,
                        score: res.score,
                        total: res.total,
                        passed: Boolean(res.passed),
                        played_at: Math.floor(Date.now() / 1000),
                    }),
                });
                loadData();
            },
            onPass: async () => {
                await sb(`chore_items?id=eq.${encodeURIComponent(id)}`, {
                    method: "PATCH",
                    body: JSON.stringify({ done: true }),
                });
                loadData();
            },
        },
    });
}
window.playChallenge = playChallenge;

async function saveChoreRecord(
    method,
    path,
    baseFields,
    repeat,
    dueDate,
    cleanTitle
) {
    try {
        await sb(path, {
            method,
            body: JSON.stringify({
                ...baseFields,
                title: cleanTitle,
                repeat,
                due_date: dueDate,
            }),
        });
    } catch (err) {
        const msg = String(err?.message || "");
        if (
            msg.includes("repeat") ||
            msg.includes("due_date") ||
            msg.includes("PGRST204")
        ) {
            await sb(path, {
                method,
                body: JSON.stringify({
                    ...baseFields,
                    title: encodeTitleWithRepeat(repeat, dueDate, cleanTitle),
                }),
            });
        } else {
            throw err;
        }
    }
}

function switchTab(tab) {
    const allowedTab = isParent() ? tab : "chores";
    state.activeTab = allowedTab;
    document
        .querySelectorAll(".nav-btn")
        .forEach((b) =>
            b.classList.toggle("active", b.dataset.tab === allowedTab)
        );
    document
        .querySelectorAll(".tab-panel")
        .forEach((p) => p.classList.add("hidden"));
    $(`tab-${allowedTab}`).classList.remove("hidden");
}

function applyRoleRestrictions() {
    const parent = isParent();
    $("bottom-nav").classList.toggle("hidden", !parent);
    $("btn-clear-shop").classList.toggle("hidden", !parent);
    $("form-settings").classList.toggle("hidden", !parent);
    $("settings-divider").classList.toggle("hidden", !parent);
    $("form-chore").classList.toggle("hidden", !parent);
    $("chore-filters").classList.toggle("hidden", !parent);
    $("chore-heading").textContent = parent
        ? "Tugas Rumah"
        : `Tugas ${state.name}`;

    if (!parent) {
        switchTab("chores");
    } else {
        switchTab(state.activeTab || "shopping");
    }
}

function showApp() {
    $("login-screen").classList.add("hidden");
    $("app-screen").classList.remove("hidden");
    $("user-badge").textContent = `Masuk sebagai: ${state.name}`;
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date();

    initMonthdayOptions("sched-monthday");
    $("sched-repeat").value = "sekali";
    $("sched-date").value = today;
    $("sched-weekday").value = String(now.getDay());
    $("sched-monthday").value = String(now.getDate());
    updateWhenInputs("sched", "sekali");

    initMonthdayOptions("chore-monthday");
    $("chore-repeat").value = "harian";
    $("chore-date").value = today;
    $("chore-weekday").value = String(now.getDay());
    $("chore-monthday").value = String(now.getDate());
    updateWhenInputs("chore", "harian");
    populateChoreGameSelect();
    $("chore-kind").value = "rumah";
    updateChoreKindInputs();

    $("fin-date").value = today;
    $("fin-date-start").value = today;
    $("fin-date-end").value = today;
    populateChoreAssigneeSelect(state.name);
    state.activeTab = isParent() ? "shopping" : "chores";
    applyRoleRestrictions();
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
    state.activeTab = "shopping";
    resetAllEdits();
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
        const [
            settings,
            shopping,
            schedules,
            chores,
            notes,
            finance,
            learnResults,
        ] = await Promise.all([
            sb("family_settings?id=eq.1&select=family_name"),
            sb("shopping_items?select=*&order=created_at.desc"),
            sb("schedule_items?select=*&order=date.asc,time.asc"),
            sb("chore_items?select=*&order=created_at.desc"),
            sb("info_notes?select=*&order=updated_at.desc"),
            sb(
                "finance_items?select=*&order=tx_date.desc,created_at.desc"
            ).catch(() => null),
            sb("learn_results?select=*&order=played_at.desc&limit=100").catch(
                () => null
            ),
        ]);

        state.data = {
            family_name:
                (settings && settings[0] && settings[0].family_name) ||
                "Keluarga Kita",
            shopping: shopping || [],
            schedules: schedules || [],
            chores: chores || [],
            notes: notes || [],
            finance: finance,
            learnResults: learnResults,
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

    applyRoleRestrictions();
    if (isParent()) {
        renderShopping();
        renderFinance();
        renderSchedules();
        renderNotes();
    }
    renderChores();
}

function renderDeleteBtn(fnName, id) {
    if (!isParent()) return "";
    return `<button class="del-btn" onclick="${fnName}('${esc(
        id
    )}')" title="Hapus">🗑️</button>`;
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
      }" onclick="toggleShop('${esc(it.id)}', ${Boolean(it.done)})">${
                it.done ? "✓" : ""
            }</button>
      <div class="item-body">
        <div class="item-title">${esc(it.name)} ${
                it.qty ? `<span class="badge">${esc(it.qty)}</span>` : ""
            }</div>
        <div class="item-meta">Oleh: ${esc(it.added_by || "-")}</div>
      </div>
      <div class="item-actions">
        <button class="edit-btn" onclick="editShop('${esc(
            it.id
        )}')" title="Ubah">✏️</button>
        ${renderDeleteBtn("deleteShop", it.id)}
      </div>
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
      <div class="item-actions">
        <button class="edit-btn" onclick="editFinance('${esc(
            it.id
        )}')" title="Ubah">✏️</button>
        ${renderDeleteBtn("deleteFinance", it.id)}
      </div>
    </div>
  `
        )
        .join("");
}

function renderScheduleCard(it) {
    const { repeat, cleanNote } = parseScheduleMeta(it);
    const repeatLabels = {
        harian: "Harian",
        mingguan: "Mingguan",
        bulanan: "Bulanan",
        sekali: "",
    };
    const repeatLabel = repeatLabels[repeat];
    const whenText = formatRepeatWhen(repeat, it.date);
    return `
    <div class="item-card">
      <div class="item-body">
        <div class="item-title">
          <span class="badge">${esc(it.category || "Acara")}</span>
          ${repeatLabel ? `<span class="badge">${esc(repeatLabel)}</span>` : ""}
          ${esc(it.title)}
        </div>
        <div class="item-meta">${whenText} ${
        it.time ? `• ⏰ ${esc(it.time)}` : ""
    } • Oleh: ${esc(it.added_by || "-")}</div>
        ${cleanNote ? `<div class="item-meta">${esc(cleanNote)}</div>` : ""}
      </div>
      <div class="item-actions">
        <button class="edit-btn" onclick="editSchedule('${esc(
            it.id
        )}')" title="Ubah">✏️</button>
        ${renderDeleteBtn("deleteSchedule", it.id)}
      </div>
    </div>
  `;
}

function renderSchedules() {
    const list = $("schedule-list");
    const items = state.data.schedules || [];

    document
        .querySelectorAll("#schedule-filters .chip")
        .forEach((chip) =>
            chip.classList.toggle(
                "active",
                chip.dataset.filter === state.scheduleFilter
            )
        );

    if (!items.length) {
        list.innerHTML = `<div class="empty-state">Belum ada jadwal keluarga.</div>`;
        return;
    }

    const filtered = items.filter((it) => {
        if (state.scheduleFilter === "all") return true;
        return parseScheduleMeta(it).repeat === state.scheduleFilter;
    });

    if (!filtered.length) {
        list.innerHTML = `<div class="empty-state">Belum ada jadwal untuk format ini.</div>`;
        return;
    }

    const groups = [
        { key: "harian", label: "Jadwal Harian" },
        { key: "mingguan", label: "Jadwal Mingguan" },
        { key: "bulanan", label: "Jadwal Bulanan" },
        { key: "sekali", label: "Jadwal Tanggal Tertentu" },
    ];

    const sectionsHtml = groups
        .map((grp) => {
            const grpItems = filtered.filter(
                (it) => parseScheduleMeta(it).repeat === grp.key
            );
            if (!grpItems.length) return "";
            return `
      <section class="tugas-group">
        <div class="section-head">
          <h2>${esc(grp.label)}</h2>
        </div>
        <div class="list">
          ${grpItems.map(renderScheduleCard).join("")}
        </div>
      </section>
    `;
        })
        .filter(Boolean);

    list.innerHTML = sectionsHtml.join("");
}

function renderChoreCard(it) {
    const isDone = Boolean(it.done);
    const { repeat, dueDate, cleanTitle } = parseChoreMeta(it);
    const repeatLabels = {
        harian: "Harian",
        mingguan: "Mingguan",
        bulanan: "Bulanan",
        sekali: "Sekali",
    };
    const repeatLabel = repeatLabels[repeat] || "";
    const whenText = formatRepeatWhen(repeat, dueDate);
    const parent = isParent();
    const ch = parseChallenge(cleanTitle);
    const isChallenge = Boolean(ch.game);
    const mode = getGameModes()[ch.game];
    const safeId = esc(it.id);

    // Anak wajib main game untuk menyelesaikan challenge; orang tua boleh centang manual
    const checkAction =
        isChallenge && !parent
            ? isDone
                ? ""
                : `playChallenge('${safeId}')`
            : `toggleChore('${safeId}', ${isDone})`;

    const titleText = isChallenge
        ? ch.title || (mode ? mode.label : "Challenge Belajar")
        : cleanTitle;

    const challengeMeta = isChallenge
        ? `<div class="item-meta">🎮 ${esc(gameLabel(ch.game))}${
              mode ? ` • lulus: skor ≥ ${mode.pass}/${mode.questions}` : ""
          }</div>`
        : "";

    const playBtn =
        isChallenge && mode
            ? `<button type="button" class="play-btn" onclick="playChallenge('${safeId}')">${
                  isDone ? "Main lagi" : "▶ Main"
              }</button>`
            : "";

    return `
    <div class="item-card ${isDone ? "done" : ""} ${
        isChallenge ? "challenge" : ""
    }">
      <button class="check-btn ${isDone ? "checked" : ""}" ${
        checkAction ? `onclick="${checkAction}"` : "disabled"
    }>${isDone ? "✓" : ""}</button>
      <div class="item-body">
        <div class="item-title">
          ${isChallenge ? `<span class="badge belajar">🎓 Belajar</span>` : ""}
          ${repeatLabel ? `<span class="badge">${esc(repeatLabel)}</span>` : ""}
          ${esc(titleText)}
        </div>
        ${challengeMeta}
        <div class="item-meta">Penanggung jawab: ${esc(
            it.assignee || "Semua"
        )}${whenText ? ` • ${whenText}` : ""}</div>
      </div>
      ${playBtn}
      ${
          parent
              ? `<div class="item-actions">
        <button class="edit-btn" onclick="editChore('${esc(
            it.id
        )}')" title="Ubah">✏️</button>
        ${renderDeleteBtn("deleteChore", it.id)}
      </div>`
              : ""
      }
    </div>
  `;
}

function renderChores() {
    const list = $("chore-list");
    const items = state.data.chores || [];
    const parent = isParent();

    if (parent) {
        const filterOptions = [...state.members];
        if (
            state.choreFilter !== "all" &&
            !filterOptions.includes(state.choreFilter)
        ) {
            state.choreFilter = "all";
        }

        const filtersEl = $("chore-filters");
        filtersEl.innerHTML = [
            `<button type="button" class="chip ${
                state.choreFilter === "all" ? "active" : ""
            }" data-filter="all">Semua</button>`,
            ...filterOptions.map(
                (name) =>
                    `<button type="button" class="chip ${
                        state.choreFilter === name ? "active" : ""
                    }" data-filter="${esc(name)}">${esc(name)}</button>`
            ),
        ].join("");
    }

    document
        .querySelectorAll("#chore-repeat-filters .chip")
        .forEach((chip) =>
            chip.classList.toggle(
                "active",
                chip.dataset.repeat === state.choreRepeatFilter
            )
        );

    const matchFilter = (it) => {
        const assigneeLower = String(it.assignee || "")
            .trim()
            .toLowerCase();
        const myLower = state.name.toLowerCase();
        const matchMember = parent
            ? state.choreFilter === "all" ||
              assigneeLower === state.choreFilter.toLowerCase()
            : assigneeLower === myLower;
        const meta = parseChoreMeta(it);
        const matchRepeat =
            state.choreRepeatFilter === "all" ||
            meta.repeat === state.choreRepeatFilter;
        return matchMember && matchRepeat;
    };

    const visibleItems = items.filter(matchFilter);
    const doneCount = visibleItems.filter((it) => Boolean(it.done)).length;
    $(
        "chore-progress"
    ).textContent = `${doneCount} / ${visibleItems.length} selesai`;

    renderLearnStats();

    if (!items.length) {
        list.innerHTML = `<div class="empty-state">Belum ada tugas rumah.</div>`;
        return;
    }

    if (!visibleItems.length) {
        list.innerHTML = `<div class="empty-state">${
            parent
                ? "Belum ada tugas untuk filter ini."
                : `Belum ada tugas untuk ${esc(state.name)}.`
        }</div>`;
        return;
    }

    const groups = [
        { key: "harian", label: "Tugas Harian" },
        { key: "mingguan", label: "Tugas Mingguan" },
        { key: "bulanan", label: "Tugas Bulanan" },
        { key: "sekali", label: "Tugas Tanggal Tertentu" },
        { key: "", label: "Tugas Lainnya" },
    ];

    const sectionsHtml = groups
        .map((grp) => {
            const grpItems = visibleItems.filter(
                (it) => parseChoreMeta(it).repeat === grp.key
            );
            if (!grpItems.length) return "";
            const sorted = [...grpItems].sort(
                (a, b) => Number(a.done) - Number(b.done)
            );
            return `
      <section class="tugas-group">
        <div class="section-head">
          <h2>${esc(grp.label)}</h2>
        </div>
        <div class="list">
          ${sorted.map(renderChoreCard).join("")}
        </div>
      </section>
    `;
        })
        .filter(Boolean);

    list.innerHTML = sectionsHtml.join("");
}

function formatPlayedAt(unixSec) {
    if (!unixSec) return "-";
    const d = new Date(Number(unixSec) * 1000);
    if (Number.isNaN(d.getTime())) return "-";
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(
        d.getHours()
    )}:${pad(d.getMinutes())}`;
}

function renderLearnStats() {
    const sec = $("learn-stats-section");
    const list = $("learn-stats-list");
    if (!sec || !list) return;

    const parent = isParent();
    const raw = state.data?.learnResults;

    if (raw === null || raw === undefined) {
        if (!parent) {
            sec.classList.add("hidden");
            return;
        }
        sec.classList.remove("hidden");
        $("learn-stat-rounds").textContent = "0";
        $("learn-stat-passed").textContent = "0";
        $("learn-stat-avg").textContent = "0%";
        list.innerHTML = `<div class="empty-state">Tabel <b>learn_results</b> belum dibuat di Supabase SQL Editor.</div>`;
        return;
    }

    sec.classList.remove("hidden");
    const myLower = state.name.toLowerCase();
    const items = raw.filter((it) => {
        const who = String(it.member_name || "")
            .trim()
            .toLowerCase();
        return parent
            ? state.choreFilter === "all" ||
                  who === state.choreFilter.toLowerCase()
            : who === myLower;
    });

    const rounds = items.length;
    const passed = items.filter((it) => Boolean(it.passed)).length;
    let sumScore = 0;
    let sumTotal = 0;
    for (const it of items) {
        sumScore += Number(it.score || 0);
        sumTotal += Number(it.total || 0);
    }
    const avg = sumTotal > 0 ? Math.round((sumScore / sumTotal) * 100) : 0;

    $("learn-stat-rounds").textContent = String(rounds);
    $("learn-stat-passed").textContent = String(passed);
    $("learn-stat-avg").textContent = `${avg}%`;

    if (!items.length) {
        list.innerHTML = `<div class="empty-state">Belum ada riwayat Challenge Belajar.</div>`;
        return;
    }

    list.innerHTML = items
        .slice(0, 15)
        .map((it) => {
            const ok = Boolean(it.passed);
            return `
    <div class="item-card">
      <div class="item-body">
        <div class="item-title">
          <span class="badge ${ok ? "lulus" : "darurat"}">${
                ok ? "✓ Lulus" : "Ulangi"
            }</span>
          ${esc(gameLabel(it.mode))}
        </div>
        <div class="item-meta">${esc(it.member_name)} • Skor ${Number(
                it.score
            )}/${Number(it.total)} • ${formatPlayedAt(it.played_at)}</div>
      </div>
      ${
          parent
              ? `<div class="item-actions">${renderDeleteBtn(
                    "deleteLearnResult",
                    it.id
                )}</div>`
              : ""
      }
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
      <div class="item-actions">
        <button class="edit-btn" onclick="editNote('${esc(
            it.id
        )}')" title="Ubah">✏️</button>
        ${renderDeleteBtn("deleteNote", it.id)}
      </div>
    </div>
  `
        )
        .join("");
}

// Edit Helpers
function cancelShopEdit() {
    state.editing.shopping = null;
    $("form-shopping").classList.remove("editing");
    $("btn-submit-shop").textContent = "+ Tambah Belanjaan";
    $("btn-cancel-shop").classList.add("hidden");
    $("shop-name").value = "";
    $("shop-qty").value = "";
}

function cancelFinanceEdit() {
    state.editing.finance = null;
    $("form-finance").classList.remove("editing");
    $("btn-submit-fin").textContent = "+ Catat Keuangan";
    $("btn-cancel-fin").classList.add("hidden");
    $("fin-type").value = "out";
    $("fin-amount").value = "";
    $("fin-title").value = "";
    $("fin-cat").value = "Dapur/Makan";
    $("fin-date").value = new Date().toISOString().slice(0, 10);
}

function cancelScheduleEdit() {
    state.editing.schedule = null;
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date();
    $("form-schedule").classList.remove("editing");
    $("btn-submit-sched").textContent = "+ Simpan Jadwal";
    $("btn-cancel-sched").classList.add("hidden");
    $("sched-title").value = "";
    $("sched-repeat").value = "sekali";
    $("sched-date").value = today;
    $("sched-weekday").value = String(now.getDay());
    $("sched-monthday").value = String(now.getDate());
    updateWhenInputs("sched", "sekali");
    $("sched-time").value = "";
    $("sched-cat").value = "Acara";
    $("sched-note").value = "";
}

function cancelChoreEdit() {
    state.editing.chore = null;
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date();
    $("form-chore").classList.remove("editing");
    $("btn-submit-chore").textContent = "+ Tambah Tugas";
    $("btn-cancel-chore").classList.add("hidden");
    $("chore-kind").value = "rumah";
    updateChoreKindInputs();
    $("chore-title").value = "";
    $("chore-repeat").value = "harian";
    $("chore-date").value = today;
    $("chore-weekday").value = String(now.getDay());
    $("chore-monthday").value = String(now.getDate());
    updateWhenInputs("chore", "harian");
    populateChoreAssigneeSelect(state.name);
}

function cancelNoteEdit() {
    state.editing.note = null;
    $("form-note").classList.remove("editing");
    $("btn-submit-note").textContent = "+ Simpan Info";
    $("btn-cancel-note").classList.add("hidden");
    $("note-title").value = "";
    $("note-cat").value = "Rumah";
    $("note-content").value = "";
}

function resetAllEdits() {
    cancelShopEdit();
    cancelFinanceEdit();
    cancelScheduleEdit();
    cancelChoreEdit();
    cancelNoteEdit();
}

// Actions
window.toggleShop = async (id, currentDone) => {
    await sb(`shopping_items?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ done: !currentDone }),
    });
    loadData();
};
window.editShop = (id) => {
    const it = (state.data?.shopping || []).find((x) => x.id === id);
    if (!it) return;
    state.editing.shopping = id;
    $("shop-name").value = it.name || "";
    $("shop-qty").value = it.qty || "";
    $("form-shopping").classList.add("editing");
    $("btn-submit-shop").textContent = "Simpan Perubahan";
    $("btn-cancel-shop").classList.remove("hidden");
    $("form-shopping").scrollIntoView({ behavior: "smooth", block: "nearest" });
    $("shop-name").focus();
};
window.deleteShop = async (id) => {
    if (!isParent()) return;
    if (state.editing.shopping === id) cancelShopEdit();
    await sb(`shopping_items?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
    loadData();
};

window.editFinance = (id) => {
    const it = (state.data?.finance || []).find((x) => x.id === id);
    if (!it) return;
    state.editing.finance = id;
    $("fin-type").value = it.type || "out";
    $("fin-amount").value = it.amount || "";
    $("fin-title").value = it.title || "";
    $("fin-cat").value = it.category || "Lainnya";
    $("fin-date").value = it.tx_date || new Date().toISOString().slice(0, 10);
    $("form-finance").classList.add("editing");
    $("btn-submit-fin").textContent = "Simpan Perubahan";
    $("btn-cancel-fin").classList.remove("hidden");
    $("form-finance").scrollIntoView({ behavior: "smooth", block: "nearest" });
    $("fin-amount").focus();
};
window.deleteFinance = async (id) => {
    if (!isParent()) return;
    if (state.editing.finance === id) cancelFinanceEdit();
    await sb(`finance_items?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
    loadData();
};

window.editSchedule = (id) => {
    const it = (state.data?.schedules || []).find((x) => x.id === id);
    if (!it) return;
    const { repeat, cleanNote } = parseScheduleMeta(it);
    const today = new Date().toISOString().slice(0, 10);
    const dt = it.date ? new Date(`${it.date}T00:00:00`) : new Date();
    initMonthdayOptions("sched-monthday");

    state.editing.schedule = id;
    $("sched-title").value = it.title || "";
    $("sched-repeat").value = repeat;
    $("sched-date").value = it.date || today;
    if (!Number.isNaN(dt.getTime())) {
        $("sched-weekday").value = String(dt.getDay());
        $("sched-monthday").value = String(dt.getDate());
    }
    updateWhenInputs("sched", "sekali");
    $("sched-time").value = it.time || "";
    $("sched-cat").value = it.category || "Acara";
    $("sched-note").value = cleanNote;
    $("form-schedule").classList.add("editing");
    $("btn-submit-sched").textContent = "Simpan Perubahan";
    $("btn-cancel-sched").classList.remove("hidden");
    $("form-schedule").scrollIntoView({ behavior: "smooth", block: "nearest" });
    $("sched-title").focus();
};
window.deleteSchedule = async (id) => {
    if (!isParent()) return;
    if (state.editing.schedule === id) cancelScheduleEdit();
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
window.editChore = (id) => {
    if (!isParent()) return;
    const it = (state.data?.chores || []).find((x) => x.id === id);
    if (!it) return;
    const { repeat, dueDate, cleanTitle } = parseChoreMeta(it);
    const today = new Date().toISOString().slice(0, 10);
    const dt = dueDate ? new Date(`${dueDate}T00:00:00`) : new Date();
    initMonthdayOptions("chore-monthday");

    state.editing.chore = id;
    const ch = parseChallenge(cleanTitle);
    $("chore-kind").value = ch.game ? "belajar" : "rumah";
    populateChoreGameSelect(ch.game);
    updateChoreKindInputs();
    $("chore-title").value = ch.game ? ch.title : cleanTitle;
    populateChoreAssigneeSelect(it.assignee || state.name);
    $("chore-repeat").value = repeat || "harian";
    $("chore-date").value = dueDate || today;
    if (!Number.isNaN(dt.getTime())) {
        $("chore-weekday").value = String(dt.getDay());
        $("chore-monthday").value = String(dt.getDate());
    }
    updateWhenInputs("chore", "harian");
    $("form-chore").classList.add("editing");
    $("btn-submit-chore").textContent = "Simpan Perubahan";
    $("btn-cancel-chore").classList.remove("hidden");
    $("form-chore").scrollIntoView({ behavior: "smooth", block: "nearest" });
    $("chore-title").focus();
};
window.deleteChore = async (id) => {
    if (!isParent()) return;
    if (state.editing.chore === id) cancelChoreEdit();
    await sb(`chore_items?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
    loadData();
};
window.deleteLearnResult = async (id) => {
    if (!isParent()) return;
    await sb(`learn_results?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
    loadData();
};

window.editNote = (id) => {
    const it = (state.data?.notes || []).find((x) => x.id === id);
    if (!it) return;
    state.editing.note = id;
    $("note-title").value = it.title || "";
    $("note-cat").value = it.category || "Rumah";
    $("note-content").value = it.content || "";
    $("form-note").classList.add("editing");
    $("btn-submit-note").textContent = "Simpan Perubahan";
    $("btn-cancel-note").classList.remove("hidden");
    $("form-note").scrollIntoView({ behavior: "smooth", block: "nearest" });
    $("note-title").focus();
};
window.deleteNote = async (id) => {
    if (!isParent()) return;
    if (state.editing.note === id) cancelNoteEdit();
    await sb(`info_notes?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
    });
    loadData();
};

// Event Listeners
$("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const rawName = $("login-name").value.trim();
    const errEl = $("login-error");
    const submitBtn = $("btn-login-submit");
    errEl.classList.add("hidden");

    if (!rawName) {
        errEl.textContent = "Nama panggilan wajib diisi";
        errEl.classList.remove("hidden");
        return;
    }

    submitBtn.disabled = true;
    try {
        const members = await fetchAllowedMembers();
        const matched = matchMemberName(rawName, members);
        if (!matched) {
            errEl.textContent = "Nama tidak terdaftar.";
            errEl.classList.remove("hidden");
            return;
        }
        state.name = matched;
        localStorage.setItem("family_user", matched);
        showApp();
    } finally {
        submitBtn.disabled = false;
    }
});

$("form-shopping").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("shop-name").value.trim();
    const qty = $("shop-qty").value.trim();
    if (!name) return;

    if (state.editing.shopping) {
        await sb(
            `shopping_items?id=eq.${encodeURIComponent(
                state.editing.shopping
            )}`,
            {
                method: "PATCH",
                body: JSON.stringify({ name, qty }),
            }
        );
        cancelShopEdit();
    } else {
        await sb("shopping_items", {
            method: "POST",
            body: JSON.stringify({
                id: makeID(),
                name,
                qty,
                done: false,
                added_by: state.name,
                created_at: Math.floor(Date.now() / 1000),
            }),
        });
        $("shop-name").value = "";
        $("shop-qty").value = "";
    }
    loadData();
});
$("btn-cancel-shop").addEventListener("click", cancelShopEdit);

$("btn-clear-shop").addEventListener("click", async () => {
    if (!isParent()) return;
    await sb("shopping_items?done=eq.true", { method: "DELETE" });
    loadData();
});

$("form-finance").addEventListener("submit", async (e) => {
    e.preventDefault();
    const amount = parseInt($("fin-amount").value, 10);
    if (!amount || amount <= 0) return;
    const type = $("fin-type").value;
    const title = $("fin-title").value.trim();
    const category = $("fin-cat").value;
    const txDate = $("fin-date").value;

    if (state.editing.finance) {
        await sb(
            `finance_items?id=eq.${encodeURIComponent(state.editing.finance)}`,
            {
                method: "PATCH",
                body: JSON.stringify({
                    type,
                    amount,
                    title,
                    category,
                    tx_date: txDate,
                }),
            }
        );
        cancelFinanceEdit();
    } else {
        await sb("finance_items", {
            method: "POST",
            body: JSON.stringify({
                id: makeID(),
                type,
                amount,
                title,
                category,
                tx_date: txDate,
                added_by: state.name,
                created_at: Math.floor(Date.now() / 1000),
            }),
        });
        $("fin-amount").value = "";
        $("fin-title").value = "";
    }

    const curStart = $("fin-date-start").value;
    const curEnd = $("fin-date-end").value;
    if (!curStart || txDate < curStart) $("fin-date-start").value = txDate;
    if (!curEnd || txDate > curEnd) $("fin-date-end").value = txDate;
    loadData();
});
$("btn-cancel-fin").addEventListener("click", cancelFinanceEdit);

$("fin-date-start").addEventListener("change", renderFinance);
$("fin-date-end").addEventListener("change", renderFinance);

$("sched-repeat").addEventListener("change", () =>
    updateWhenInputs("sched", "sekali")
);

$("schedule-filters").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.scheduleFilter = btn.dataset.filter || "all";
    renderSchedules();
});

$("form-schedule").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = $("sched-title").value.trim();
    const repeat = $("sched-repeat").value || "sekali";
    const date = resolveRepeatDate("sched", "sekali");
    const time = $("sched-time").value;
    const category = $("sched-cat").value;
    const cleanNote = $("sched-note").value.trim();
    if (!title || !date) return;

    if (state.editing.schedule) {
        await saveScheduleRecord(
            "PATCH",
            `schedule_items?id=eq.${encodeURIComponent(
                state.editing.schedule
            )}`,
            { title, date, time, category },
            repeat,
            cleanNote
        );
        cancelScheduleEdit();
    } else {
        await saveScheduleRecord(
            "POST",
            "schedule_items",
            {
                id: makeID(),
                title,
                date,
                time,
                category,
                added_by: state.name,
                created_at: Math.floor(Date.now() / 1000),
            },
            repeat,
            cleanNote
        );
        $("sched-title").value = "";
        $("sched-note").value = "";
    }
    loadData();
});
$("btn-cancel-sched").addEventListener("click", cancelScheduleEdit);

$("chore-repeat").addEventListener("change", () =>
    updateWhenInputs("chore", "harian")
);
$("chore-kind").addEventListener("change", updateChoreKindInputs);

$("form-chore").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isParent()) return;

    const isLearn = $("chore-kind").value === "belajar";
    const gameKey = isLearn ? $("chore-game").value : "";
    const typedTitle = $("chore-title").value.trim();
    const cleanTitle = isLearn
        ? encodeChallengeTitle(gameKey, typedTitle)
        : typedTitle;
    const assignee = $("chore-assignee").value || state.name;
    const repeat = $("chore-repeat").value || "harian";
    const dueDate = resolveRepeatDate("chore", "harian");

    if (isLearn ? !gameKey : !typedTitle) return;

    if (state.editing.chore) {
        await saveChoreRecord(
            "PATCH",
            `chore_items?id=eq.${encodeURIComponent(state.editing.chore)}`,
            { assignee },
            repeat,
            dueDate,
            cleanTitle
        );
        cancelChoreEdit();
    } else {
        await saveChoreRecord(
            "POST",
            "chore_items",
            {
                id: makeID(),
                assignee,
                done: false,
                created_at: Math.floor(Date.now() / 1000),
            },
            repeat,
            dueDate,
            cleanTitle
        );
        $("chore-title").value = "";
        populateChoreAssigneeSelect(state.name);
    }
    loadData();
});
$("btn-cancel-chore").addEventListener("click", cancelChoreEdit);

$("chore-filters").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.choreFilter = btn.dataset.filter || "all";
    renderChores();
});

$("chore-repeat-filters").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.choreRepeatFilter = btn.dataset.repeat || "all";
    renderChores();
});

$("form-note").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = $("note-title").value.trim();
    const category = $("note-cat").value;
    const content = $("note-content").value.trim();
    if (!title || !content) return;

    if (state.editing.note) {
        await sb(`info_notes?id=eq.${encodeURIComponent(state.editing.note)}`, {
            method: "PATCH",
            body: JSON.stringify({
                title,
                category,
                content,
                updated_by: state.name,
                updated_at: Math.floor(Date.now() / 1000),
            }),
        });
        cancelNoteEdit();
    } else {
        await sb("info_notes", {
            method: "POST",
            body: JSON.stringify({
                id: makeID(),
                title,
                category,
                content,
                updated_by: state.name,
                updated_at: Math.floor(Date.now() / 1000),
            }),
        });
        $("note-title").value = "";
        $("note-content").value = "";
    }
    loadData();
});
$("btn-cancel-note").addEventListener("click", cancelNoteEdit);

// Tab navigation
document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
        switchTab(btn.dataset.tab);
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
    if (!isParent()) return;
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
    // Reload sekali saat service worker versi baru mengambil alih
    let swReloaded = false;
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController || swReloaded) return;
        swReloaded = true;
        window.location.reload();
    });

    navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .then((reg) => {
            const checkUpdate = () => reg.update().catch(() => {});
            checkUpdate();
            // iPhone/Android: app sering hanya di-resume, jadi cek saat kembali dibuka
            document.addEventListener("visibilitychange", () => {
                if (!document.hidden) checkUpdate();
            });
        })
        .catch(() => {});
}

(async function init() {
    const members = await fetchAllowedMembers();
    if (state.name) {
        const matched = matchMemberName(state.name, members);
        if (matched) {
            state.name = matched;
            localStorage.setItem("family_user", matched);
            showApp();
        } else {
            localStorage.removeItem("family_user");
            state.name = "";
        }
    }
})();
