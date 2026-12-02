// Game Belajar untuk anak umur 6 tahun (berhitung, huruf, membaca, banding jumlah)
(function () {
    const TOTAL_QUESTIONS = 10;
    const el = (id) => document.getElementById(id);

    function safe(str) {
        const d = document.createElement("div");
        d.textContent = str ?? "";
        return d.innerHTML;
    }

    function randInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function pick(arr) {
        return arr[randInt(0, arr.length - 1)];
    }

    function shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = randInt(0, i);
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    const WORDS = [
        { word: "APEL", emoji: "🍎" },
        { word: "BOLA", emoji: "⚽" },
        { word: "BUKU", emoji: "📚" },
        { word: "IKAN", emoji: "🐟" },
        { word: "KUCING", emoji: "🐱" },
        { word: "ANJING", emoji: "🐶" },
        { word: "GAJAH", emoji: "🐘" },
        { word: "MOBIL", emoji: "🚗" },
        { word: "RUMAH", emoji: "🏠" },
        { word: "PISANG", emoji: "🍌" },
        { word: "SEPEDA", emoji: "🚲" },
        { word: "TOPI", emoji: "🧢" },
        { word: "JAM", emoji: "⏰" },
        { word: "BUNGA", emoji: "🌸" },
        { word: "SUSU", emoji: "🥛" },
        { word: "AYAM", emoji: "🐔" },
        { word: "PAYUNG", emoji: "☂️" },
        { word: "KURSI", emoji: "🪑" },
    ];

    const COUNT_EMOJI = ["🍎", "⭐", "🐥", "🍓", "🎈", "🐞", "🧸", "🍪"];

    // --- Pembuat soal per mode ---
    function makeHitungQuestion() {
        const isPlus = Math.random() < 0.6;
        let a;
        let b;
        let answer;
        let sign;
        if (isPlus) {
            a = randInt(1, 10);
            b = randInt(1, 10);
            answer = a + b;
            sign = "+";
        } else {
            a = randInt(2, 20);
            b = randInt(1, a - 1);
            answer = a - b;
            sign = "−";
        }
        const options = new Set([answer]);
        while (options.size < 4) {
            const cand = answer + randInt(-4, 4);
            if (cand >= 0) options.add(cand);
        }
        return {
            prompt: `${a} ${sign} ${b} = ?`,
            visual: isPlus
                ? `${"🟢".repeat(a)} + ${"🔵".repeat(b)}`
                : `${"🟢".repeat(a)}`,
            options: shuffle([...options]).map(String),
            answer: String(answer),
            hint: `Jawaban: ${answer}`,
        };
    }

    function makeHurufQuestion() {
        const target = pick(WORDS);
        const first = target.word[0];
        const others = shuffle("ABCDEFGHIJKLMNOPRSTU".split("")).filter(
            (c) => c !== first
        );
        const options = shuffle([first, ...others.slice(0, 3)]);
        return {
            prompt: `Huruf awal dari gambar ini?`,
            visual: `${target.emoji}<div class="game-word">${safe(
                target.word
            )}</div>`,
            options,
            answer: first,
            hint: `${target.word} diawali huruf ${first}`,
        };
    }

    function makeBacaQuestion() {
        const target = pick(WORDS);
        const others = shuffle(WORDS.filter((w) => w.word !== target.word));
        const options = shuffle([
            target.word,
            ...others.slice(0, 3).map((w) => w.word),
        ]);
        return {
            prompt: "Pilih kata yang benar untuk gambar ini",
            visual: target.emoji,
            options,
            answer: target.word,
            hint: `Ini gambar ${target.word}`,
        };
    }

    function makeBandingQuestion() {
        const emoji = pick(COUNT_EMOJI);
        const count = randInt(1, 10);
        const options = new Set([count]);
        while (options.size < 4) {
            const cand = count + randInt(-3, 3);
            if (cand >= 1 && cand <= 13) options.add(cand);
        }
        return {
            prompt: "Ada berapa banyak?",
            visual: emoji.repeat(count),
            options: shuffle([...options]).map(String),
            answer: String(count),
            hint: `Jumlahnya ${count}`,
        };
    }

    const MODES = {
        hitung: {
            label: "Berhitung 1-20",
            icon: "🔢",
            desc: "Tambah & kurang sampai 20",
            make: makeHitungQuestion,
        },
        huruf: {
            label: "Huruf Awal",
            icon: "🔤",
            desc: "Tebak huruf pertama kata",
            make: makeHurufQuestion,
        },
        baca: {
            label: "Membaca Kata",
            icon: "📖",
            desc: "Cocokkan gambar dengan kata",
            make: makeBacaQuestion,
        },
        banding: {
            label: "Hitung Benda",
            icon: "🍎",
            desc: "Hitung jumlah gambar",
            make: makeBandingQuestion,
        },
    };

    const game = {
        mode: null,
        index: 0,
        score: 0,
        locked: false,
        current: null,
    };

    function statsKey() {
        const who = localStorage.getItem("family_user") || "anak";
        const today = new Date().toISOString().slice(0, 10);
        return `learn_game_${who}_${today}`;
    }

    function readStats() {
        try {
            return JSON.parse(localStorage.getItem(statsKey())) || {
                rounds: 0,
                correct: 0,
            };
        } catch {
            return { rounds: 0, correct: 0 };
        }
    }

    function saveStats(correct) {
        const s = readStats();
        s.rounds += 1;
        s.correct += correct;
        localStorage.setItem(statsKey(), JSON.stringify(s));
        renderDailyStats();
    }

    function renderDailyStats() {
        const box = el("game-daily");
        if (!box) return;
        const s = readStats();
        box.textContent = s.rounds
            ? `Hari ini: ${s.rounds} ronde • ${s.correct} jawaban benar 🎉`
            : "Belum main hari ini. Yuk mulai!";
    }

    function renderMenu() {
        const menu = el("game-menu");
        if (!menu) return;
        menu.innerHTML = Object.entries(MODES)
            .map(
                ([key, m]) => `
      <button type="button" class="game-mode-btn" data-mode="${key}">
        <span class="game-mode-icon">${m.icon}</span>
        <span class="game-mode-text">
          <strong>${safe(m.label)}</strong>
          <small>${safe(m.desc)}</small>
        </span>
      </button>`
            )
            .join("");
    }

    function showPane(name) {
        ["game-menu-pane", "game-play", "game-result"].forEach((id) => {
            const pane = el(id);
            if (pane) pane.classList.toggle("hidden", id !== name);
        });
    }

    function startMode(modeKey) {
        if (!MODES[modeKey]) return;
        game.mode = modeKey;
        game.index = 0;
        game.score = 0;
        showPane("game-play");
        nextQuestion();
    }

    function nextQuestion() {
        if (game.index >= TOTAL_QUESTIONS) {
            finishGame();
            return;
        }
        game.locked = false;
        game.current = MODES[game.mode].make();
        game.index += 1;

        el("game-progress").textContent = `Soal ${
            game.index
        } / ${TOTAL_QUESTIONS} • Skor ${game.score}`;
        el("game-mode-title").textContent = MODES[game.mode].label;
        el("game-prompt").textContent = game.current.prompt;
        el("game-visual").innerHTML = game.current.visual;
        el("game-feedback").textContent = "";
        el("game-feedback").className = "game-feedback";
        el("game-options").innerHTML = game.current.options
            .map(
                (opt) =>
                    `<button type="button" class="game-opt" data-val="${safe(
                        opt
                    )}">${safe(opt)}</button>`
            )
            .join("");
    }

    function answerQuestion(value, btn) {
        if (game.locked || !game.current) return;
        game.locked = true;
        const fb = el("game-feedback");
        const correct = value === game.current.answer;

        if (correct) {
            game.score += 1;
            btn.classList.add("correct");
            fb.textContent = pick([
                "Hebat! Benar 🎉",
                "Pintar sekali! ⭐",
                "Tepat! 👏",
            ]);
            fb.className = "game-feedback ok";
        } else {
            btn.classList.add("wrong");
            document
                .querySelectorAll("#game-options .game-opt")
                .forEach((b) => {
                    if (b.dataset.val === game.current.answer) {
                        b.classList.add("correct");
                    }
                });
            fb.textContent = `Belum tepat. ${game.current.hint}`;
            fb.className = "game-feedback no";
        }

        el("game-progress").textContent = `Soal ${
            game.index
        } / ${TOTAL_QUESTIONS} • Skor ${game.score}`;
        setTimeout(nextQuestion, correct ? 750 : 1600);
    }

    function finishGame() {
        showPane("game-result");
        const stars = game.score >= 9 ? 3 : game.score >= 7 ? 2 : 1;
        el("game-stars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
        el("game-score-text").textContent = `Skor ${game.score} dari ${TOTAL_QUESTIONS}`;
        el("game-score-note").textContent =
            game.score >= 9
                ? "Luar biasa! Kamu jago banget 🏆"
                : game.score >= 7
                ? "Bagus! Coba lagi biar dapat 3 bintang 💪"
                : "Terus berlatih ya, pasti bisa! 😊";
        saveStats(game.score);
    }

    function openGame() {
        renderMenu();
        renderDailyStats();
        showPane("game-menu-pane");
        el("game-modal").classList.remove("hidden");
    }

    function closeGame() {
        el("game-modal").classList.add("hidden");
    }

    // --- Event binding ---
    document.addEventListener("click", (e) => {
        const openBtn = e.target.closest("#btn-open-game");
        if (openBtn) {
            openGame();
            return;
        }
        if (e.target.closest("#btn-close-game") || e.target.closest("#btn-game-exit")) {
            closeGame();
            return;
        }
        const modeBtn = e.target.closest(".game-mode-btn");
        if (modeBtn) {
            startMode(modeBtn.dataset.mode);
            return;
        }
        const optBtn = e.target.closest("#game-options .game-opt");
        if (optBtn) {
            answerQuestion(optBtn.dataset.val, optBtn);
            return;
        }
        if (e.target.closest("#btn-game-again")) {
            startMode(game.mode);
            return;
        }
        if (e.target.closest("#btn-game-menu") || e.target.closest("#btn-game-quit")) {
            renderDailyStats();
            showPane("game-menu-pane");
        }
    });

    window.openLearnGame = openGame;
})();
