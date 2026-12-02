// Game Belajar anak (umur 4 & 6 tahun) + dukungan Challenge di jadwal tugas
(function () {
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

    function numberOptions(answer, count, min, max) {
        const opts = new Set([answer]);
        let guard = 0;
        while (opts.size < count && guard++ < 200) {
            const c = answer + randInt(-3, 3);
            if (c >= min && c <= max) opts.add(c);
        }
        return shuffle([...opts]).map(String);
    }

    // Suara (Text-to-Speech) untuk anak yang belum lancar membaca
    function speak(text) {
        if (!text || !("speechSynthesis" in window)) return;
        try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(text);
            u.lang = "id-ID";
            u.rate = 0.9;
            window.speechSynthesis.speak(u);
        } catch {}
    }

    // --- Data ---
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

    const COLORS = [
        { name: "MERAH", e: "🔴" },
        { name: "HIJAU", e: "🟢" },
        { name: "BIRU", e: "🔵" },
        { name: "KUNING", e: "🟡" },
        { name: "UNGU", e: "🟣" },
        { name: "ORANYE", e: "🟠" },
        { name: "COKELAT", e: "🟤" },
        { name: "HITAM", e: "⚫" },
    ];

    const SHAPES = [
        { name: "LINGKARAN", e: "⚪" },
        { name: "SEGITIGA", e: "🔺" },
        { name: "KOTAK", e: "🟥" },
        { name: "BINTANG", e: "⭐" },
        { name: "HATI", e: "❤️" },
        { name: "BULAN", e: "🌙" },
    ];

    const ANIMALS = [
        { name: "KUCING", e: "🐱", sound: "meong meong" },
        { name: "ANJING", e: "🐶", sound: "guk guk" },
        { name: "SAPI", e: "🐄", sound: "mooo" },
        { name: "AYAM", e: "🐔", sound: "kukuruyuk" },
        { name: "BEBEK", e: "🦆", sound: "kwek kwek" },
        { name: "KAMBING", e: "🐐", sound: "mbeek" },
        { name: "SINGA", e: "🦁", sound: "aummm" },
        { name: "KATAK", e: "🐸", sound: "kwak kwak" },
    ];

    // --- Soal umur 6 tahun ---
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
        return {
            prompt: `${a} ${sign} ${b} = ?`,
            say: `${a} ${
                isPlus ? "tambah" : "kurang"
            } ${b} sama dengan berapa?`,
            visual: isPlus
                ? `${"🟢".repeat(a)} + ${"🔵".repeat(b)}`
                : `${"🟢".repeat(a)}`,
            options: numberOptions(answer, 4, 0, 20),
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
        return {
            prompt: "Huruf awal dari gambar ini?",
            say: "Huruf awalnya apa?",
            visual: `${target.emoji}<div class="game-word">${safe(
                target.word
            )}</div>`,
            options: shuffle([first, ...others.slice(0, 3)]),
            answer: first,
            hint: `${target.word} diawali huruf ${first}`,
        };
    }

    function makeBacaQuestion() {
        const target = pick(WORDS);
        const others = shuffle(WORDS.filter((w) => w.word !== target.word));
        return {
            prompt: "Pilih kata yang benar untuk gambar ini",
            say: "Pilih kata yang benar",
            visual: target.emoji,
            options: shuffle([
                target.word,
                ...others.slice(0, 3).map((w) => w.word),
            ]),
            answer: target.word,
            hint: `Ini gambar ${target.word}`,
        };
    }

    function makeBandingQuestion() {
        const emoji = pick(COUNT_EMOJI);
        const count = randInt(1, 10);
        return {
            prompt: "Ada berapa banyak?",
            say: "Ada berapa banyak?",
            visual: emoji.repeat(count),
            options: numberOptions(count, 4, 1, 13),
            answer: String(count),
            hint: `Jumlahnya ${count}`,
        };
    }

    // --- Soal umur 4 tahun (3 pilihan, gambar besar, ada suara) ---
    function makeAngkaQuestion() {
        const emoji = pick(COUNT_EMOJI);
        const count = randInt(1, 5);
        return {
            prompt: "Ada berapa banyak?",
            say: "Ayo hitung. Ada berapa banyak?",
            visual: emoji.repeat(count),
            options: numberOptions(count, 3, 1, 6),
            answer: String(count),
            hint: `Jumlahnya ${count}`,
        };
    }

    function makeWarnaQuestion() {
        const target = pick(COLORS);
        const others = shuffle(
            COLORS.filter((c) => c.name !== target.name)
        ).slice(0, 2);
        return {
            prompt: `Mana warna ${target.name}?`,
            say: `Mana warna ${target.name.toLowerCase()}?`,
            visual: "🎨",
            options: shuffle([target, ...others]).map((c) => c.e),
            answer: target.e,
            hint: `Warna ${target.name.toLowerCase()} itu ${target.e}`,
            emoji: true,
        };
    }

    function makeBentukQuestion() {
        const target = pick(SHAPES);
        const others = shuffle(
            SHAPES.filter((s) => s.name !== target.name)
        ).slice(0, 2);
        return {
            prompt: `Mana bentuk ${target.name}?`,
            say: `Mana bentuk ${target.name.toLowerCase()}?`,
            visual: "🔷",
            options: shuffle([target, ...others]).map((s) => s.e),
            answer: target.e,
            hint: `${target.name} itu ${target.e}`,
            emoji: true,
        };
    }

    function makeHewanQuestion() {
        const target = pick(ANIMALS);
        const others = shuffle(
            ANIMALS.filter((a) => a.name !== target.name)
        ).slice(0, 2);
        const bySound = Math.random() < 0.5;
        return {
            prompt: bySound
                ? `Hewan apa yang bunyinya "${target.sound}"?`
                : `Mana hewan ${target.name}?`,
            say: bySound
                ? `Hewan apa yang bunyinya ${target.sound}?`
                : `Mana hewan ${target.name.toLowerCase()}?`,
            visual: bySound ? "🔊" : "🐾",
            options: shuffle([target, ...others]).map((a) => a.e),
            answer: target.e,
            hint: `Itu ${target.name.toLowerCase()} ${target.e}`,
            emoji: true,
        };
    }

    const MODES = {
        // Umur 4 tahun
        angka: {
            age: 4,
            label: "Hitung 1-5",
            icon: "🖐️",
            desc: "Hitung gambar sampai 5",
            questions: 5,
            pass: 3,
            autoSpeak: true,
            make: makeAngkaQuestion,
        },
        warna: {
            age: 4,
            label: "Kenal Warna",
            icon: "🎨",
            desc: "Pilih warna yang disebut",
            questions: 5,
            pass: 3,
            autoSpeak: true,
            make: makeWarnaQuestion,
        },
        bentuk: {
            age: 4,
            label: "Kenal Bentuk",
            icon: "🔺",
            desc: "Lingkaran, segitiga, kotak, dll",
            questions: 5,
            pass: 3,
            autoSpeak: true,
            make: makeBentukQuestion,
        },
        hewan: {
            age: 4,
            label: "Suara Hewan",
            icon: "🐮",
            desc: "Tebak hewan dari nama/bunyi",
            questions: 5,
            pass: 3,
            autoSpeak: true,
            make: makeHewanQuestion,
        },
        // Umur 6 tahun
        hitung: {
            age: 6,
            label: "Berhitung 1-20",
            icon: "🔢",
            desc: "Tambah & kurang sampai 20",
            questions: 10,
            pass: 7,
            make: makeHitungQuestion,
        },
        huruf: {
            age: 6,
            label: "Huruf Awal",
            icon: "🔤",
            desc: "Tebak huruf pertama kata",
            questions: 10,
            pass: 7,
            make: makeHurufQuestion,
        },
        baca: {
            age: 6,
            label: "Membaca Kata",
            icon: "📖",
            desc: "Cocokkan gambar dengan kata",
            questions: 10,
            pass: 7,
            make: makeBacaQuestion,
        },
        banding: {
            age: 6,
            label: "Hitung Benda",
            icon: "🍎",
            desc: "Hitung jumlah gambar sampai 10",
            questions: 10,
            pass: 7,
            make: makeBandingQuestion,
        },
    };

    const game = {
        mode: null,
        index: 0,
        score: 0,
        locked: false,
        current: null,
        challenge: null,
        timer: null,
    };

    // --- UI (game hanya dibuka lewat Challenge di jadwal tugas) ---
    function showPane(name) {
        ["game-play", "game-result"].forEach((id) => {
            const pane = el(id);
            if (pane) pane.classList.toggle("hidden", id !== name);
        });
    }

    function clearTimer() {
        if (game.timer) {
            clearTimeout(game.timer);
            game.timer = null;
        }
    }

    function updateProgress() {
        const m = MODES[game.mode];
        el(
            "game-progress"
        ).textContent = `Soal ${game.index} / ${m.questions} • Skor ${game.score}`;
    }

    function startMode(modeKey) {
        if (!MODES[modeKey]) return;
        clearTimer();
        game.mode = modeKey;
        game.index = 0;
        game.score = 0;

        const banner = el("game-challenge-banner");
        banner.textContent = `🎓 Challenge: ${game.challenge.title} • minimal skor ${MODES[modeKey].pass}`;
        banner.classList.remove("hidden");

        showPane("game-play");
        nextQuestion();
    }

    function nextQuestion() {
        clearTimer();
        const m = MODES[game.mode];
        if (game.index >= m.questions) {
            finishGame();
            return;
        }
        game.locked = false;
        game.current = m.make();
        game.index += 1;
        const q = game.current;

        updateProgress();
        el("game-mode-title").textContent = `${m.icon} ${m.label}`;
        el("game-prompt").textContent = q.prompt;
        el("game-visual").innerHTML = q.visual;
        el("game-feedback").textContent = "";
        el("game-feedback").className = "game-feedback";

        const opts = el("game-options");
        opts.className = `game-options${
            q.options.length === 3 ? " three" : ""
        }`;
        opts.innerHTML = q.options
            .map(
                (opt) =>
                    `<button type="button" class="game-opt${
                        q.emoji ? " emoji" : ""
                    }" data-val="${safe(opt)}">${safe(opt)}</button>`
            )
            .join("");

        if (m.autoSpeak) speak(q.say || q.prompt);
    }

    function answerQuestion(value, btn) {
        if (game.locked || !game.current) return;
        game.locked = true;
        const m = MODES[game.mode];
        const fb = el("game-feedback");
        const correct = value === game.current.answer;

        if (correct) {
            game.score += 1;
            btn.classList.add("correct");
            const praise = pick(["Hebat! Benar", "Pintar sekali!", "Tepat!"]);
            fb.textContent = `${praise} 🎉`;
            fb.className = "game-feedback ok";
            if (m.autoSpeak) speak(praise);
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
            if (m.autoSpeak) speak("Belum tepat, tidak apa-apa");
        }

        updateProgress();
        game.timer = setTimeout(nextQuestion, correct ? 900 : 1800);
    }

    async function finishGame() {
        const m = MODES[game.mode];
        showPane("game-result");
        const ratio = game.score / m.questions;
        const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
        const passed = game.score >= m.pass;

        el("game-stars").textContent =
            "⭐".repeat(stars) + "☆".repeat(3 - stars);
        el(
            "game-score-text"
        ).textContent = `Skor ${game.score} dari ${m.questions}`;
        el("game-score-note").textContent =
            stars === 3
                ? "Luar biasa! Kamu jago banget 🏆"
                : stars === 2
                ? "Bagus! Coba lagi biar dapat 3 bintang 💪"
                : "Terus berlatih ya, pasti bisa! 😊";
        if (m.autoSpeak)
            speak(passed ? "Hebat! Kamu berhasil" : "Ayo coba lagi");

        const box = el("game-challenge-result");
        box.classList.remove("hidden");

        // Catat hasil ke statistik (gagal tidak menghalangi status challenge)
        if (typeof game.challenge.onFinish === "function") {
            try {
                await game.challenge.onFinish({
                    mode: game.mode,
                    age: m.age,
                    score: game.score,
                    total: m.questions,
                    passed,
                });
            } catch {}
        }

        if (!passed) {
            box.className = "game-challenge-result no";
            box.textContent = `Challenge belum selesai. Butuh minimal skor ${m.pass}. Ayo main lagi!`;
            return;
        }
        box.className = "game-challenge-result ok";
        box.textContent = "Menyimpan challenge...";
        try {
            if (typeof game.challenge.onPass === "function") {
                await game.challenge.onPass(game.score);
            }
            box.textContent = "✅ Challenge selesai! Tugas sudah tercentang.";
        } catch {
            box.className = "game-challenge-result no";
            box.textContent =
                "Skor lulus, tapi gagal menyimpan. Cek koneksi lalu main lagi.";
        }
    }

    // Wajib dipanggil dengan mode + challenge (dari tugas terjadwal)
    function open(opts = {}) {
        if (!opts.challenge || !MODES[opts.mode]) return;
        clearTimer();
        game.challenge = opts.challenge;
        el("game-modal").classList.remove("hidden");
        startMode(opts.mode);
    }

    function close() {
        clearTimer();
        game.challenge = null;
        game.current = null;
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        el("game-modal").classList.add("hidden");
    }

    // --- Event binding ---
    document.addEventListener("click", (e) => {
        if (
            e.target.closest("#btn-close-game") ||
            e.target.closest("#btn-game-exit") ||
            e.target.closest("#btn-game-quit")
        ) {
            close();
            return;
        }
        if (e.target.closest("#btn-game-speak")) {
            if (game.current) speak(game.current.say || game.current.prompt);
            return;
        }
        const optBtn = e.target.closest("#game-options .game-opt");
        if (optBtn) {
            answerQuestion(optBtn.dataset.val, optBtn);
            return;
        }
        if (e.target.closest("#btn-game-again") && game.challenge) {
            startMode(game.mode);
        }
    });

    window.LearnGame = {
        MODES,
        open,
        close,
    };
})();
