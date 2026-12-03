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

    // Ambil n item acak dari list yang lolos filter
    function pickOthers(list, n, keep) {
        return shuffle(list.filter(keep)).slice(0, n);
    }

    function numberOptions(answer, count, min, max) {
        const opts = new Set([answer]);
        let guard = 0;
        while (opts.size < count && guard++ < 200) {
            const c = answer + randInt(-3, 3);
            if (c >= min && c <= max) opts.add(c);
        }
        for (let v = min; opts.size < count && v <= max; v++) opts.add(v);
        return shuffle([...opts]).map(String);
    }

    // --- Suara (Text-to-Speech) ---
    // Pilih suara bahasa Indonesia secara eksplisit; tanpa ini sebagian HP
    // memakai suara Inggris sehingga kata terdengar tidak jelas.
    let idVoice = null;
    function loadVoice() {
        try {
            const voices = window.speechSynthesis.getVoices() || [];
            const isId = (v) =>
                /^id([-_]|$)/i.test(v.lang || "") ||
                /indonesia/i.test(v.name || "");
            idVoice =
                voices.find((v) => isId(v) && v.localService) ||
                voices.find(isId) ||
                null;
        } catch {
            idVoice = null;
        }
    }
    if ("speechSynthesis" in window) {
        loadVoice();
        try {
            window.speechSynthesis.addEventListener("voiceschanged", loadVoice);
        } catch {
            window.speechSynthesis.onvoiceschanged = loadVoice;
        }
    }

    let EMOJI_RE = null;
    try {
        EMOJI_RE = new RegExp(
            "[\\p{Extended_Pictographic}\\u{FE0F}\\u{200D}\\u{20E3}]",
            "gu"
        );
    } catch {}

    // Emoji dibuang (kalau tidak, dibaca dalam bahasa Inggris, mis. "red circle")
    // dan teks dikecilkan (huruf kapital sering dieja per huruf).
    function cleanSpeech(text) {
        let t = String(text || "");
        if (EMOJI_RE) t = t.replace(EMOJI_RE, " ");
        return t
            .replace(/["“”_]/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    let speakTimer = null;
    function speak(text) {
        if (!("speechSynthesis" in window)) return;
        const t = cleanSpeech(text);
        if (!t) return;
        try {
            const synth = window.speechSynthesis;
            const doSpeak = () => {
                const u = new SpeechSynthesisUtterance(t);
                u.lang = "id-ID";
                if (idVoice) u.voice = idVoice;
                u.rate = 0.85;
                u.pitch = 1.05;
                synth.speak(u);
            };
            clearTimeout(speakTimer);
            if (synth.speaking || synth.pending) {
                // Jeda kecil: beberapa Android memotong ucapan tepat setelah cancel()
                synth.cancel();
                speakTimer = setTimeout(doSpeak, 80);
            } else {
                doSpeak();
            }
        } catch {}
    }

    // --- Data ---
    const WORDS = [
        { word: "APEL", emoji: "🍎", syl: ["A", "PEL"] },
        { word: "BOLA", emoji: "⚽", syl: ["BO", "LA"] },
        { word: "BUKU", emoji: "📚", syl: ["BU", "KU"] },
        { word: "IKAN", emoji: "🐟", syl: ["I", "KAN"] },
        { word: "KUCING", emoji: "🐱", syl: ["KU", "CING"] },
        { word: "GAJAH", emoji: "🐘", syl: ["GA", "JAH"] },
        { word: "MOBIL", emoji: "🚗", syl: ["MO", "BIL"] },
        { word: "RUMAH", emoji: "🏠", syl: ["RU", "MAH"] },
        { word: "PISANG", emoji: "🍌", syl: ["PI", "SANG"] },
        { word: "SEPEDA", emoji: "🚲", syl: ["SE", "PE", "DA"] },
        { word: "TOPI", emoji: "🧢", syl: ["TO", "PI"] },
        { word: "BUNGA", emoji: "🌸", syl: ["BU", "NGA"] },
        { word: "SUSU", emoji: "🥛", syl: ["SU", "SU"] },
        { word: "AYAM", emoji: "🐔", syl: ["A", "YAM"] },
        { word: "PAYUNG", emoji: "☂️", syl: ["PA", "YUNG"] },
        { word: "KURSI", emoji: "🪑", syl: ["KUR", "SI"] },
        { word: "KUDA", emoji: "🐴", syl: ["KU", "DA"] },
        { word: "SAPI", emoji: "🐄", syl: ["SA", "PI"] },
        { word: "BULAN", emoji: "🌙", syl: ["BU", "LAN"] },
        { word: "MATAHARI", emoji: "☀️", syl: ["MA", "TA", "HA", "RI"] },
        { word: "PESAWAT", emoji: "✈️", syl: ["PE", "SA", "WAT"] },
        { word: "KAPAL", emoji: "🚢", syl: ["KA", "PAL"] },
        { word: "ROTI", emoji: "🍞", syl: ["RO", "TI"] },
        { word: "TELUR", emoji: "🥚", syl: ["TE", "LUR"] },
        { word: "JERUK", emoji: "🍊", syl: ["JE", "RUK"] },
        { word: "NANAS", emoji: "🍍", syl: ["NA", "NAS"] },
        { word: "SEMANGKA", emoji: "🍉", syl: ["SE", "MANG", "KA"] },
        { word: "WORTEL", emoji: "🥕", syl: ["WOR", "TEL"] },
        { word: "JAGUNG", emoji: "🌽", syl: ["JA", "GUNG"] },
        { word: "KELINCI", emoji: "🐰", syl: ["KE", "LIN", "CI"] },
        { word: "BEBEK", emoji: "🦆", syl: ["BE", "BEK"] },
        { word: "ULAR", emoji: "🐍", syl: ["U", "LAR"] },
        { word: "LEBAH", emoji: "🐝", syl: ["LE", "BAH"] },
        { word: "PENSIL", emoji: "✏️", syl: ["PEN", "SIL"] },
        { word: "GITAR", emoji: "🎸", syl: ["GI", "TAR"] },
        { word: "BINTANG", emoji: "⭐", syl: ["BIN", "TANG"] },
        { word: "POHON", emoji: "🌳", syl: ["PO", "HON"] },
        { word: "DASI", emoji: "👔", syl: ["DA", "SI"] },
        { word: "SEPATU", emoji: "👟", syl: ["SE", "PA", "TU"] },
        { word: "KUNCI", emoji: "🔑", syl: ["KUN", "CI"] },
        { word: "LAMPU", emoji: "💡", syl: ["LAM", "PU"] },
        { word: "ZEBRA", emoji: "🦓", syl: ["ZE", "BRA"] },
        { word: "TOMAT", emoji: "🍅", syl: ["TO", "MAT"] },
        { word: "MONYET", emoji: "🐵", syl: ["MO", "NYET"] },
        { word: "KEJU", emoji: "🧀", syl: ["KE", "JU"] },
        { word: "GURITA", emoji: "🐙", syl: ["GU", "RI", "TA"] },
        { word: "DOMBA", emoji: "🐑", syl: ["DOM", "BA"] },
        { word: "HUJAN", emoji: "🌧️", syl: ["HU", "JAN"] },
    ];

    const LETTERS = "ABCDEFGHIJKLMNOPRSTUWYZ".split("");

    const COUNT_ITEMS = [
        { e: "🍎", n: "apel" },
        { e: "⭐", n: "bintang" },
        { e: "🐥", n: "anak ayam" },
        { e: "🍓", n: "stroberi" },
        { e: "🎈", n: "balon" },
        { e: "🐞", n: "kumbang" },
        { e: "🧸", n: "boneka" },
        { e: "🍪", n: "kue" },
        { e: "🚗", n: "mobil" },
        { e: "🌸", n: "bunga" },
        { e: "🐟", n: "ikan" },
        { e: "🍌", n: "pisang" },
    ];

    const COLORS = [
        { name: "MERAH", e: "🔴" },
        { name: "HIJAU", e: "🟢" },
        { name: "BIRU", e: "🔵" },
        { name: "KUNING", e: "🟡" },
        { name: "UNGU", e: "🟣" },
        { name: "ORANYE", e: "🟠" },
        { name: "COKELAT", e: "🟤" },
        { name: "HITAM", e: "⚫" },
        { name: "PUTIH", e: "⚪" },
    ];

    const COLOR_OBJECTS = [
        { e: "🍎", c: "MERAH" },
        { e: "🍓", c: "MERAH" },
        { e: "🍅", c: "MERAH" },
        { e: "🍌", c: "KUNING" },
        { e: "🌻", c: "KUNING" },
        { e: "🐥", c: "KUNING" },
        { e: "🥦", c: "HIJAU" },
        { e: "🐸", c: "HIJAU" },
        { e: "🥒", c: "HIJAU" },
        { e: "🍆", c: "UNGU" },
        { e: "🍇", c: "UNGU" },
        { e: "🍊", c: "ORANYE" },
        { e: "🥕", c: "ORANYE" },
        { e: "🍫", c: "COKELAT" },
        { e: "🐻", c: "COKELAT" },
        { e: "🐳", c: "BIRU" },
        { e: "💧", c: "BIRU" },
        { e: "⛄", c: "PUTIH" },
        { e: "☁️", c: "PUTIH" },
        { e: "🎩", c: "HITAM" },
    ];

    const SHAPES = [
        { name: "LINGKARAN", e: "⚪" },
        { name: "SEGITIGA", e: "🔺" },
        { name: "KOTAK", e: "🟥" },
        { name: "BINTANG", e: "⭐" },
        { name: "HATI", e: "❤️" },
        { name: "BULAN", e: "🌙" },
        { name: "BELAH KETUPAT", e: "🔶" },
    ];

    const SHAPE_OBJECTS = [
        { e: "⚽", s: "LINGKARAN" },
        { e: "🏀", s: "LINGKARAN" },
        { e: "🍩", s: "LINGKARAN" },
        { e: "🕒", s: "LINGKARAN" },
        { e: "🍪", s: "LINGKARAN" },
        { e: "🍕", s: "SEGITIGA" },
        { e: "⛺", s: "SEGITIGA" },
        { e: "📐", s: "SEGITIGA" },
        { e: "📦", s: "KOTAK" },
        { e: "🎁", s: "KOTAK" },
        { e: "🖼️", s: "KOTAK" },
    ];

    // sound = yang tampil di layar, say = ejaan yang jelas saat dibacakan
    // kin = hewan yang bunyinya mirip tidak dijadikan pilihan bersamaan
    const ANIMALS = [
        { name: "KUCING", e: "🐱", sound: "meong meong", say: "meong, meong" },
        { name: "ANJING", e: "🐶", sound: "guk guk", say: "guk, guk" },
        { name: "SAPI", e: "🐄", sound: "mooo", say: "muuu" },
        { name: "AYAM", e: "🐔", sound: "kukuruyuk", say: "kukuruyuk" },
        { name: "BEBEK", e: "🦆", sound: "kwek kwek", say: "kwek, kwek" },
        { name: "KAMBING", e: "🐐", sound: "mbeek", say: "embek" },
        { name: "SINGA", e: "🦁", sound: "aum", say: "aum", kin: "besar" },
        { name: "HARIMAU", e: "🐯", sound: "rawr", say: "raur", kin: "besar" },
        { name: "KATAK", e: "🐸", sound: "kwak kwak", say: "kwak, kwak" },
        { name: "KUDA", e: "🐴", sound: "hiii hiii", say: "hi hi hi" },
        { name: "BURUNG", e: "🐦", sound: "cuit cuit", say: "cuit, cuit" },
        { name: "TIKUS", e: "🐭", sound: "cit cit", say: "cit, cit" },
        { name: "MONYET", e: "🐵", sound: "uu aa", say: "u u, a a" },
        { name: "BURUNG HANTU", e: "🦉", sound: "huu huu", say: "hu, hu" },
        { name: "LEBAH", e: "🐝", sound: "nging", say: "nging" },
    ];

    const FLYERS = [
        { name: "BURUNG", e: "🐦" },
        { name: "BURUNG HANTU", e: "🦉" },
        { name: "LEBAH", e: "🐝" },
        { name: "KUPU-KUPU", e: "🦋" },
    ];

    const SWIMMERS = [
        { name: "IKAN", e: "🐟" },
        { name: "GURITA", e: "🐙" },
        { name: "LUMBA-LUMBA", e: "🐬" },
        { name: "KEPITING", e: "🦀" },
        { name: "PAUS", e: "🐳" },
    ];

    const LAND = [
        { name: "KUCING", e: "🐱" },
        { name: "ANJING", e: "🐶" },
        { name: "SAPI", e: "🐄" },
        { name: "KAMBING", e: "🐐" },
        { name: "SINGA", e: "🦁" },
        { name: "HARIMAU", e: "🐯" },
        { name: "KUDA", e: "🐴" },
        { name: "TIKUS", e: "🐭" },
        { name: "MONYET", e: "🐵" },
        { name: "GAJAH", e: "🐘" },
    ];

    const lc = (s) => String(s).toLowerCase();

    // ================= Soal umur 4 tahun (3 pilihan, ada suara) =================
    function makeAngkaQuestion() {
        const item = pick(COUNT_ITEMS);
        const type = pick(["hitung", "hitung", "cari", "banyak", "sedikit"]);

        if (type === "hitung") {
            const count = randInt(1, 5);
            return {
                prompt: "Ada berapa banyak?",
                say: `Ayo hitung ${item.n}. Ada berapa?`,
                visual: item.e.repeat(count),
                options: numberOptions(count, 3, 1, 6),
                answer: String(count),
                hint: `Jumlahnya ${count}`,
            };
        }

        const counts = shuffle([1, 2, 3, 4, 5]).slice(0, 3);
        const options = counts.map((c) => item.e.repeat(c));

        if (type === "cari") {
            const n = pick(counts);
            return {
                prompt: `Mana yang jumlahnya ${n}?`,
                say: `Mana ${item.n} yang jumlahnya ${n}?`,
                visual: `<div class="game-big-num">${n}</div>`,
                options,
                answer: item.e.repeat(n),
                hint: `Yang jumlahnya ${n}`,
                group: true,
            };
        }

        const most = type === "banyak";
        const n = most ? Math.max(...counts) : Math.min(...counts);
        return {
            prompt: most
                ? "Mana yang paling banyak?"
                : "Mana yang paling sedikit?",
            say: most
                ? `Mana ${item.n} yang paling banyak?`
                : `Mana ${item.n} yang paling sedikit?`,
            visual: most ? "⬆️" : "⬇️",
            options,
            answer: item.e.repeat(n),
            hint: `Yang paling ${most ? "banyak" : "sedikit"} ada ${n}`,
            group: true,
        };
    }

    function makeWarnaQuestion() {
        const type = pick(["cari", "cari", "benda", "pilihbenda", "beda"]);

        if (type === "benda") {
            const obj = pick(COLOR_OBJECTS);
            const target = COLORS.find((c) => c.name === obj.c);
            const others = pickOthers(COLORS, 2, (c) => c.name !== target.name);
            return {
                prompt: "Apa warna benda ini?",
                say: "Apa warna benda ini?",
                visual: obj.e,
                options: shuffle([target, ...others]).map((c) => c.e),
                answer: target.e,
                hint: `Warnanya ${lc(target.name)} ${target.e}`,
                emoji: true,
            };
        }

        if (type === "pilihbenda") {
            const obj = pick(COLOR_OBJECTS);
            const others = pickOthers(COLOR_OBJECTS, 2, (o) => o.c !== obj.c);
            return {
                prompt: `Mana benda yang warnanya ${obj.c}?`,
                say: `Mana benda yang warnanya ${lc(obj.c)}?`,
                visual: COLORS.find((c) => c.name === obj.c).e,
                options: shuffle([obj, ...others]).map((o) => o.e),
                answer: obj.e,
                hint: `${obj.e} warnanya ${lc(obj.c)}`,
                emoji: true,
            };
        }

        if (type === "beda") {
            const [same, diff] = shuffle(COLORS);
            return {
                prompt: "Mana warna yang berbeda?",
                say: "Mana warna yang berbeda?",
                visual: "👀",
                options: shuffle([same.e, same.e, diff.e]),
                answer: diff.e,
                hint: `Yang beda warna ${lc(diff.name)}`,
                emoji: true,
                oddOne: true,
            };
        }

        const target = pick(COLORS);
        const others = pickOthers(COLORS, 2, (c) => c.name !== target.name);
        return {
            prompt: `Mana warna ${target.name}?`,
            say: `Mana warna ${lc(target.name)}?`,
            visual: "🎨",
            options: shuffle([target, ...others]).map((c) => c.e),
            answer: target.e,
            hint: `Warna ${lc(target.name)} itu ${target.e}`,
            emoji: true,
        };
    }

    function makeBentukQuestion() {
        const type = pick(["cari", "cari", "benda", "beda"]);

        if (type === "benda") {
            const obj = pick(SHAPE_OBJECTS);
            const target = SHAPES.find((s) => s.name === obj.s);
            const others = pickOthers(SHAPES, 2, (s) => s.name !== target.name);
            return {
                prompt: "Benda ini bentuknya seperti apa?",
                say: "Benda ini bentuknya seperti apa?",
                visual: obj.e,
                options: shuffle([target, ...others]).map((s) => s.e),
                answer: target.e,
                hint: `Bentuknya ${lc(target.name)} ${target.e}`,
                emoji: true,
            };
        }

        if (type === "beda") {
            const [same, diff] = shuffle(SHAPES);
            return {
                prompt: "Mana bentuk yang berbeda?",
                say: "Mana bentuk yang berbeda?",
                visual: "👀",
                options: shuffle([same.e, same.e, diff.e]),
                answer: diff.e,
                hint: `Yang beda bentuk ${lc(diff.name)}`,
                emoji: true,
                oddOne: true,
            };
        }

        const target = pick(SHAPES);
        const others = pickOthers(SHAPES, 2, (s) => s.name !== target.name);
        return {
            prompt: `Mana bentuk ${target.name}?`,
            say: `Mana bentuk ${lc(target.name)}?`,
            visual: "🔷",
            options: shuffle([target, ...others]).map((s) => s.e),
            answer: target.e,
            hint: `${lc(target.name)} itu ${target.e}`,
            emoji: true,
        };
    }

    function makeHewanQuestion() {
        const type = pick(["nama", "suara", "suara", "terbang", "air"]);

        if (type === "terbang" || type === "air") {
            const fly = type === "terbang";
            const target = pick(fly ? FLYERS : SWIMMERS);
            const others = pickOthers(LAND, 2, () => true);
            return {
                prompt: fly
                    ? "Hewan mana yang bisa terbang?"
                    : "Hewan mana yang tinggal di air?",
                say: fly
                    ? "Hewan mana yang bisa terbang?"
                    : "Hewan mana yang tinggal di air?",
                visual: fly ? "☁️" : "🌊",
                options: shuffle([target, ...others]).map((a) => a.e),
                answer: target.e,
                hint: `${lc(target.name)} ${
                    fly ? "bisa terbang" : "tinggal di air"
                }`,
                emoji: true,
            };
        }

        const target = pick(ANIMALS);
        const others = pickOthers(
            ANIMALS,
            2,
            (a) =>
                a.name !== target.name && (!target.kin || a.kin !== target.kin)
        );

        if (type === "suara") {
            return {
                prompt: `Hewan apa yang bunyinya "${target.sound}"?`,
                say: `Hewan apa yang bunyinya, ${target.say}?`,
                visual: "🔊",
                options: shuffle([target, ...others]).map((a) => a.e),
                answer: target.e,
                hint: `Itu ${lc(target.name)} ${target.e}`,
                hintSay: `Itu ${lc(target.name)}. Bunyinya ${target.say}`,
                emoji: true,
            };
        }

        return {
            prompt: `Mana hewan ${target.name}?`,
            say: `Mana hewan ${lc(target.name)}?`,
            visual: "🐾",
            options: shuffle([target, ...others]).map((a) => a.e),
            answer: target.e,
            hint: `Itu ${lc(target.name)} ${target.e}`,
            emoji: true,
        };
    }

    // ================= Soal umur 6 tahun (4 pilihan) =================
    function makeHitungQuestion() {
        const type = pick([
            "tambah",
            "tambah",
            "kurang",
            "kurang",
            "hilang",
            "pola",
            "besar",
        ]);

        if (type === "hilang") {
            const a = randInt(1, 10);
            const ans = randInt(1, 10);
            const c = a + ans;
            return {
                prompt: `${a} + ? = ${c}`,
                say: `${a} tambah berapa sama dengan ${c}?`,
                visual: `${"🟢".repeat(a)} + ❓`,
                options: numberOptions(ans, 4, 0, 20),
                answer: String(ans),
                hint: `${a} + ${ans} = ${c}`,
            };
        }

        if (type === "pola") {
            const step = pick([1, 2, 2, 3, 5]);
            const start = randInt(0, 20 - 4 * step);
            let seq = Array.from({ length: 5 }, (_, i) => start + i * step);
            if (Math.random() < 0.4) seq = seq.reverse();
            const ans = seq[4];
            const shown = seq.slice(0, 4).join(", ");
            return {
                prompt: `${shown}, ?`,
                say: `Lanjutkan polanya. ${shown}, lalu berapa?`,
                visual: "🔢",
                options: numberOptions(ans, 4, 0, 20),
                answer: String(ans),
                hint: `Polanya ${
                    seq[1] > seq[0] ? "tambah" : "kurang"
                } ${step}, jadi ${ans}`,
            };
        }

        if (type === "besar") {
            const big = Math.random() < 0.5;
            const nums = shuffle(Array.from({ length: 21 }, (_, i) => i)).slice(
                0,
                4
            );
            const ans = big ? Math.max(...nums) : Math.min(...nums);
            return {
                prompt: `Angka mana yang paling ${big ? "besar" : "kecil"}?`,
                say: `Angka mana yang paling ${big ? "besar" : "kecil"}?`,
                visual: "⚖️",
                options: nums.map(String),
                answer: String(ans),
                hint: `Yang paling ${big ? "besar" : "kecil"} ${ans}`,
            };
        }

        const isPlus = type === "tambah";
        let a;
        let b;
        let answer;
        if (isPlus) {
            a = randInt(1, 10);
            b = randInt(1, 10);
            answer = a + b;
        } else {
            a = randInt(2, 20);
            b = randInt(1, a - 1);
            answer = a - b;
        }
        return {
            prompt: `${a} ${isPlus ? "+" : "−"} ${b} = ?`,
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

    function letterOptions(answer) {
        return shuffle([
            answer,
            ...pickOthers(LETTERS, 3, (c) => c !== answer),
        ]);
    }

    function makeHurufQuestion() {
        const target = pick(WORDS);
        const type = pick(["awal", "awal", "akhir", "hilang"]);
        const wordHtml = (w) => `<div class="game-word">${safe(w)}</div>`;

        if (type === "akhir") {
            const last = target.word[target.word.length - 1];
            return {
                prompt: "Huruf terakhir dari kata ini?",
                say: "Huruf terakhirnya apa?",
                visual: `${target.emoji}${wordHtml(target.word)}`,
                options: letterOptions(last),
                answer: last,
                hint: `${target.word} diakhiri huruf ${last}`,
            };
        }

        if (type === "hilang") {
            const idx = randInt(0, target.word.length - 1);
            const missing = target.word[idx];
            const masked =
                target.word.slice(0, idx) + "_" + target.word.slice(idx + 1);
            return {
                prompt: "Huruf apa yang hilang?",
                say: "Huruf apa yang hilang?",
                visual: `${target.emoji}${wordHtml(masked)}`,
                options: letterOptions(missing),
                answer: missing,
                hint: `Kata lengkapnya ${target.word}`,
            };
        }

        const first = target.word[0];
        return {
            prompt: "Huruf awal dari gambar ini?",
            say: "Huruf awalnya apa?",
            visual: `${target.emoji}${wordHtml(target.word)}`,
            options: letterOptions(first),
            answer: first,
            hint: `${target.word} diawali huruf ${first}`,
        };
    }

    function makeBacaQuestion() {
        const target = pick(WORDS);
        const others = pickOthers(WORDS, 3, (w) => w.word !== target.word);
        const type = pick(["kata", "kata", "gambar", "suku", "gabung"]);

        if (type === "gambar") {
            return {
                prompt: `Mana gambar ${target.word}?`,
                say: "Baca katanya, lalu pilih gambarnya",
                visual: `<div class="game-word">${safe(target.word)}</div>`,
                options: shuffle([target, ...others]).map((w) => w.emoji),
                answer: target.emoji,
                hint: `${target.word} itu ${target.emoji}`,
                emoji: true,
            };
        }

        if (type === "suku") {
            const ans = target.syl[0];
            const pool = [...new Set(WORDS.map((w) => w.syl[0]))];
            return {
                prompt: "Suku kata pertama dari gambar ini?",
                say: "Suku kata pertamanya apa?",
                visual: target.emoji,
                options: shuffle([
                    ans,
                    ...pickOthers(pool, 3, (s) => s !== ans),
                ]),
                answer: ans,
                hint: `${target.syl.join(" - ")}`,
            };
        }

        if (type === "gabung") {
            return {
                prompt: `${target.syl.join(" + ")} = ?`,
                say: "Gabungkan suku katanya, jadi kata apa?",
                visual: target.emoji,
                options: shuffle([target.word, ...others.map((w) => w.word)]),
                answer: target.word,
                hint: `${target.syl.join(" + ")} = ${target.word}`,
            };
        }

        return {
            prompt: "Pilih kata yang benar untuk gambar ini",
            say: "Pilih kata yang benar",
            visual: target.emoji,
            options: shuffle([target.word, ...others.map((w) => w.word)]),
            answer: target.word,
            hint: `Ini gambar ${target.word}`,
        };
    }

    function makeBandingQuestion() {
        const type = pick([
            "hitung",
            "hitung",
            "sepuluh",
            "gabung",
            "campur",
            "banding",
        ]);
        const [it1, it2] = shuffle(COUNT_ITEMS);

        if (type === "sepuluh") {
            const n = randInt(1, 9);
            return {
                prompt: "Kurang berapa lagi supaya jadi 10?",
                say: `Ada ${n} ${it1.n}. Kurang berapa lagi supaya jadi sepuluh?`,
                visual: it1.e.repeat(n),
                options: numberOptions(10 - n, 4, 0, 10),
                answer: String(10 - n),
                hint: `${n} + ${10 - n} = 10`,
            };
        }

        if (type === "gabung") {
            const a = randInt(1, 6);
            const b = randInt(1, 6);
            return {
                prompt: "Ada berapa semuanya?",
                say: `Ada ${it1.n} dan ${it2.n}. Ada berapa semuanya?`,
                visual: `${it1.e.repeat(a)} + ${it2.e.repeat(b)}`,
                options: numberOptions(a + b, 4, 1, 15),
                answer: String(a + b),
                hint: `${a} + ${b} = ${a + b}`,
            };
        }

        if (type === "campur") {
            const a = randInt(1, 7);
            const b = randInt(1, 6);
            const mixed = shuffle([
                ...Array(a).fill(it1.e),
                ...Array(b).fill(it2.e),
            ]).join("");
            return {
                prompt: `Ada berapa ${it1.e}?`,
                say: `Ada berapa ${it1.n}?`,
                visual: mixed,
                options: numberOptions(a, 4, 1, 10),
                answer: String(a),
                hint: `${it1.e} ada ${a}`,
            };
        }

        if (type === "banding") {
            const a = randInt(1, 9);
            const b = Math.random() < 0.2 ? a : randInt(1, 9);
            const ans = a > b ? "A" : b > a ? "B" : "SAMA";
            return {
                prompt: "Mana yang lebih banyak?",
                say: `Mana ${it1.n} yang lebih banyak, A atau B?`,
                visual: `<div class="game-compare"><div><b>A</b> ${it1.e.repeat(
                    a
                )}</div><div><b>B</b> ${it1.e.repeat(b)}</div></div>`,
                options: ["A", "B", "SAMA"],
                answer: ans,
                hint: `A ada ${a}, B ada ${b}`,
            };
        }

        const count = randInt(1, 12);
        return {
            prompt: "Ada berapa banyak?",
            say: `Ada berapa ${it1.n}?`,
            visual: it1.e.repeat(count),
            options: numberOptions(count, 4, 1, 15),
            answer: String(count),
            hint: `Jumlahnya ${count}`,
        };
    }

    const MODES = {
        // Umur 4 tahun
        angka: {
            age: 4,
            label: "Hitung 1-5",
            icon: "🖐️",
            desc: "Hitung, cari jumlah, banyak & sedikit",
            questions: 10,
            pass: 6,
            autoSpeak: true,
            make: makeAngkaQuestion,
        },
        warna: {
            age: 4,
            label: "Kenal Warna",
            icon: "🎨",
            desc: "Warna, warna benda, cari yang beda",
            questions: 10,
            pass: 6,
            autoSpeak: true,
            make: makeWarnaQuestion,
        },
        bentuk: {
            age: 4,
            label: "Kenal Bentuk",
            icon: "🔺",
            desc: "Bentuk, bentuk benda, cari yang beda",
            questions: 10,
            pass: 6,
            autoSpeak: true,
            make: makeBentukQuestion,
        },
        hewan: {
            age: 4,
            label: "Suara Hewan",
            icon: "🐮",
            desc: "Nama, bunyi, terbang & hewan air",
            questions: 10,
            pass: 6,
            autoSpeak: true,
            make: makeHewanQuestion,
        },
        // Umur 6 tahun
        hitung: {
            age: 6,
            label: "Berhitung 1-20",
            icon: "🔢",
            desc: "Tambah, kurang, angka hilang, pola",
            questions: 20,
            pass: 14,
            make: makeHitungQuestion,
        },
        huruf: {
            age: 6,
            label: "Huruf",
            icon: "🔤",
            desc: "Huruf awal, akhir & huruf hilang",
            questions: 20,
            pass: 14,
            make: makeHurufQuestion,
        },
        baca: {
            age: 6,
            label: "Membaca Kata",
            icon: "📖",
            desc: "Kata, gambar & suku kata",
            questions: 20,
            pass: 14,
            make: makeBacaQuestion,
        },
        banding: {
            age: 6,
            label: "Hitung Benda",
            icon: "🍎",
            desc: "Hitung, gabung, banding, jadi 10",
            questions: 20,
            pass: 14,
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
        seen: new Set(),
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
        game.seen = new Set();

        const banner = el("game-challenge-banner");
        banner.textContent = `🎓 Challenge: ${game.challenge.title} • minimal skor ${MODES[modeKey].pass}`;
        banner.classList.remove("hidden");

        showPane("game-play");
        nextQuestion();
    }

    // Buat soal baru yang belum muncul di ronde ini
    function makeFreshQuestion(m) {
        let q = null;
        for (let i = 0; i < 30; i++) {
            q = m.make();
            const key = `${q.prompt}|${q.answer}|${q.visual}`;
            if (!game.seen.has(key)) {
                game.seen.add(key);
                break;
            }
        }
        return q;
    }

    function nextQuestion() {
        clearTimer();
        const m = MODES[game.mode];
        if (game.index >= m.questions) {
            finishGame();
            return;
        }
        game.locked = false;
        game.current = makeFreshQuestion(m);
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
                    }${q.group ? " group" : ""}" data-val="${safe(opt)}">${safe(
                        opt
                    )}</button>`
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
            const praise = pick([
                "Hebat! Benar",
                "Pintar sekali!",
                "Tepat!",
                "Keren!",
                "Wah, kamu jago!",
            ]);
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
            if (m.autoSpeak) {
                speak(
                    `Belum tepat. ${game.current.hintSay || game.current.hint}`
                );
            }
        }

        updateProgress();
        const delay = m.autoSpeak
            ? correct
                ? 1400
                : 2800
            : correct
            ? 900
            : 1800;
        game.timer = setTimeout(nextQuestion, delay);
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
        clearTimeout(speakTimer);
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
        _cleanSpeech: cleanSpeech,
    };
})();
