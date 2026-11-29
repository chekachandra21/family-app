const SUPABASE_URL = "https://kmehywttinojjpjppvnz.supabase.co";
const SUPABASE_KEY = "sb_publishable_dQrnya6ld1cAKyHLzvV9Pw_v1yLbWf6";

const tugasState = {
    chores: [],
    filter: "all",
    pollTimer: null,
};

const $ = (id) => document.getElementById(id);

function esc(str) {
    const div = document.createElement("div");
    div.textContent = str ?? "";
    return div.innerHTML;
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

async function loadChores() {
    const dot = $("sync-dot");
    try {
        let chores = await sb("chore_items?select=*&order=created_at.desc");
        const changed = await syncWeeklyChores(sb, chores);
        if (changed) {
            chores = await sb("chore_items?select=*&order=created_at.desc");
        }
        tugasState.chores = chores || [];
        localStorage.setItem("family_tugas_cache", JSON.stringify(tugasState.chores));
        dot.classList.add("online");
        renderBoard();
    } catch (e) {
        dot.classList.remove("online");
        const cached = localStorage.getItem("family_tugas_cache");
        if (cached) {
            tugasState.chores = JSON.parse(cached);
            renderBoard();
        }
    }
}

function renderCard(it) {
    const isDone = Boolean(it.done);
    return `
    <div class="item-card ${isDone ? "done" : ""}">
      <button class="check-btn ${isDone ? "checked" : ""}" onclick="toggleTugas('${esc(it.id)}', ${isDone})" aria-label="Ceklis tugas">
        ${isDone ? "✓" : ""}
      </button>
      <div class="item-body">
        <div class="item-title">${esc(it.title)}</div>
        <div class="item-meta">Penanggung jawab: ${esc(it.assignee || "Semua")}</div>
      </div>
    </div>
  `;
}

function renderBoard() {
    const weekLabel = getWeekRangeLabel(getWeekStartUnix());
    $("week-badge").textContent = `Minggu: ${weekLabel} (Reset otomatis tiap Senin)`;

    const choreMap = new Map(tugasState.chores.map((it) => [it.id, it]));
    const routineIds = new Set(WEEKLY_CHORES.map((rt) => rt.id));

    const matchFilter = (it) =>
        tugasState.filter === "all" || it.assignee === tugasState.filter;

    const visibleAll = tugasState.chores.filter(matchFilter);
    const doneCount = visibleAll.filter((it) => Boolean(it.done)).length;
    $("tugas-progress").textContent = `${doneCount} / ${visibleAll.length} selesai`;

    const sectionsHtml = [];

    for (const grp of WEEKLY_CHORE_GROUPS) {
        const groupItems = WEEKLY_CHORES.filter((rt) => rt.group === grp.id)
            .map((rt) => choreMap.get(rt.id) || { ...rt, done: false })
            .filter(matchFilter);

        if (!groupItems.length) continue;

        sectionsHtml.push(`
      <section class="tugas-group">
        <div class="section-head">
          <h2>${esc(grp.label)}</h2>
        </div>
        <div class="list">
          ${groupItems.map(renderCard).join("")}
        </div>
      </section>
    `);
    }

    const customItems = tugasState.chores.filter(
        (it) => !routineIds.has(it.id) && matchFilter(it)
    );

    if (customItems.length > 0) {
        const sortedCustom = [...customItems].sort(
            (a, b) => Number(a.done) - Number(b.done)
        );
        sectionsHtml.push(`
      <section class="tugas-group">
        <div class="section-head">
          <h2>Tugas Tambahan (Menu Tugas)</h2>
        </div>
        <div class="list">
          ${sortedCustom.map(renderCard).join("")}
        </div>
      </section>
    `);
    }

    $("tugas-board").innerHTML =
        sectionsHtml.join("") ||
        `<div class="empty-state">Belum ada tugas untuk filter ini.</div>`;
}

window.toggleTugas = async (id, currentDone) => {
    await sb(`chore_items?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ done: !currentDone }),
    });
    loadChores();
};

document.querySelectorAll("#assignee-filters .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
        document
            .querySelectorAll("#assignee-filters .chip")
            .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        tugasState.filter = btn.dataset.filter;
        renderBoard();
    });
});

$("btn-reset-week").addEventListener("click", async () => {
    if (!confirm("Reset semua ceklis tugas untuk minggu ini?")) return;
    await syncWeeklyChores(sb, tugasState.chores, true);
    loadChores();
});

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) loadChores();
});

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
}

loadChores();
tugasState.pollTimer = setInterval(() => {
    if (!document.hidden) loadChores();
}, 4000);
