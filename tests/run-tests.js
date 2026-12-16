// Automatisierte Tests für Nihongo Stufen.
// Aufruf:  node tests/run-tests.js            (benötigt: npm i playwright && npx playwright install chromium)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

// Standard: die lokale index.html. Mit APP_URL=https://… läuft dieselbe Prüfung gegen die veröffentlichte Seite.
const URL = process.env.APP_URL || "file://" + path.join(__dirname, "..", "index.html");
const LAUNCH = /^https?:/.test(URL) && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {};

let pass = 0, fail = 0;
const results = [];
async function test(name, fn) {
  try { await fn(); pass++; results.push("  ✓ " + name); }
  catch (e) { fail++; results.push("  ✗ " + name + "\n      " + (e && e.message || e)); }
}
function assert(c, msg) { if (!c) throw new Error(msg || "Assertion fehlgeschlagen"); }
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || "") + " erwartet " + JSON.stringify(b) + ", erhalten " + JSON.stringify(a)); }

(async () => {
  const browser = await chromium.launch(LAUNCH);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error" && !/fonts\.g/.test(m.text()) && !/ERR_/.test(m.text())) errors.push(m.text()); });
  await page.goto(URL);
  const ev = (fn, arg) => page.evaluate(fn, arg);

  results.push("Unit: Schriftumwandlung");
  await test("Hiragana → Katakana → Hiragana ist verlustfrei für alle Kana", async () => {
    const bad = await ev(() => { const N = window.NihongoStufen; return N.LEVELS[0].items.filter(k => N.toHira(N.toKata(k.kana)) !== k.kana).map(k => k.kana); });
    eq(bad, []);
  });
  await test("Konkrete Umwandlungen (きょう→キョウ, ー bleibt, Latein bleibt)", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; return [N.toKata("きょう"), N.toHira("テレビー"), N.toKata("abc")]; });
    eq(r, ["キョウ", "てれびー", "abc"]);
  });
  await test("displayText liefert jede Schreibweise korrekt (今日)", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const w = N.LEVELS[1].items.find(x => x.kanji === "今日"); return ["furigana", "kanji", "hiragana", "katakana", "romaji"].map(s => N.displayText(w, s)); });
    eq(r, ["今日", "今日", "きょう", "キョウ", "kyō"]);
  });

  results.push("Unit: Datenintegrität");
  await test("Jede Vokabel hat Schreibung, Kana-Lesung, Rōmaji und Deutsch (alle ~7.700)", async () => {
    const bad = await ev(() => window.NihongoStufen.LEVELS.slice(1).flatMap(l => l.items).filter(w => !w.kanji || !/^[\u3041-\u3096\u30A1-\u30FAー]+$/.test(w.kana) || !/^[a-zāīūēō']+$/.test(w.romaji) || !w.de || /^\s|\s$/.test(w.de)).map(w => w.id + ":" + w.kanji));
    eq(bad.slice(0, 10), []);
  });
  await test("Keine doppelten IDs (stufenübergreifend) und kein Wort doppelt in einer Stufe", async () => {
    const r = await ev(() => {
      const L = window.NihongoStufen.LEVELS, ids = L.flatMap(l => l.items.map(x => x.id).concat(l.words.map(x => x.id)));
      const dupIds = ids.length - new Set(ids).size - L[0].words.length * 0 - L.slice(1).reduce((a, l) => a + l.items.length, 0);
      const dupWords = L.slice(1).filter(l => new Set(l.items.map(x => x.kanji + "|" + x.kana)).size !== l.items.length).map(l => l.id);
      return [new Set(L.flatMap(l => l.items.map(x => x.id))).size === L.reduce((a, l) => a + l.items.length, 0), dupWords];
    });
    eq(r, [true, []]);
  });
  await test("Kein Wort steht in zwei Stufen (jedes nur in der leichtesten)", async () => {
    const r = await ev(() => { const seen = {}, out = []; window.NihongoStufen.LEVELS.slice(1).forEach(l => l.items.forEach(x => { const k = x.kanji + "|" + x.kana; if (seen[k]) out.push(k); seen[k] = 1; })); return out.slice(0, 5); });
    eq(r, []);
  });
  await test("Rōmaji-Stichproben (lange Vokale, っ, ん vor Vokal, Fremdwörter)", async () => {
    const r = await ev(() => { const all = window.NihongoStufen.LEVELS.slice(1).flatMap(l => l.items), f = k => (all.find(x => x.kanji === k) || {}).romaji;
      return ["学校", "思う", "喫茶店", "原因", "コーヒー", "ちょっと", "お姉さん", "雰囲気", "ファックス"].map(f); });
    eq(r, ["gakkō", "omou", "kissaten", "gen'in", "kōhī", "chotto", "onēsan", "fun'iki", "fakkusu"]);
  });
  await test("Jede Stufe hat genug Einträge für einen vollen Test (≥ 12)", async () => {
    const r = await ev(() => window.NihongoStufen.LEVELS.filter(l => l.items.length < window.NihongoStufen.TEST_LEN).map(l => l.id));
    eq(r, []);
  });
  await test("Kana-Stufe: 46 Grundzeichen, 25 mit ゛/゜, 33 Kombinationen", async () => {
    eq(await ev(() => { const it = window.NihongoStufen.LEVELS[0].items; return ["basis", "dakuten", "yoon"].map(g => it.filter(x => x.group === g).length); }), [46, 25, 33]);
  });
  await test("Nur じ/ぢ und ず/づ teilen sich eine Rōmaji-Lesung", async () => {
    const r = await ev(() => { const it = window.NihongoStufen.LEVELS[0].items, m = {}; it.forEach(x => (m[x.romaji] = m[x.romaji] || []).push(x.kana)); return Object.entries(m).filter(e => e[1].length > 1).map(e => e[0] + ":" + e[1].join("")); });
    eq(r, ["ji:じぢ", "zu:ずづ"]);
  });
  await test("Wortlisten-Größe pro Stufe", async () => {
    eq(await ev(() => window.NihongoStufen.LEVELS.map(l => l.words.length)), [30, 675, 633, 2135, 1636, 2651]);
  });

  results.push("Unit: Fragen-Generator");
  await test("200 Seeds × alle Stufen × alle Schriften: 4 eindeutige Antworten, genau 1 richtig", async () => {
    const bad = await ev(() => {
      const N = window.NihongoStufen, out = [];
      for (let seed = 1; seed <= 200; seed++) for (const l of N.LEVELS) for (const s of ["furigana", "kanji", "hiragana", "katakana", "romaji"]) for (const t of [true, false]) {
        const qs = N.buildQuiz(l.id, t ? 12 : 10, s, N.makeRng(seed), t);
        if (qs.length !== (t ? 12 : 10)) out.push("len " + l.id);
        if (new Set(qs.map(q => q.item.id)).size !== qs.length) out.push("dup item " + l.id);
        for (const q of qs) {
          if (q.choices.length !== 4) out.push("choices " + l.id + s);
          if (q.choices.filter(c => c.correct).length !== 1) out.push("correct " + l.id);
          if (new Set(q.choices.map(c => c.text)).size !== 4) out.push("unique " + l.id + s + q.type);
        }
      }
      return [...new Set(out)];
    });
    eq(bad, []);
  });
  await test("Gleich klingende Zeichen (じ/ぢ, ず/づ) stehen nie als richtige + falsche Antwort nebeneinander", async () => {
    const bad = await ev(() => {
      const N = window.NihongoStufen, out = [];
      for (let seed = 1; seed <= 400; seed++) for (const s of ["hiragana", "katakana", "romaji"]) for (const q of N.buildQuiz("kana", 104, s, N.makeRng(seed), seed % 2 === 0)) {
        // Ist die richtige Antwort じ/ぢ/ず/づ (oder deren Lesung), darf der gleich klingende Zwilling nicht daneben stehen
        const twin = { "じ": "ぢ", "ぢ": "じ", "ず": "づ", "づ": "ず" }, texts = q.choices.map(c => N.toHira(c.text)), right = N.toHira(q.choices.find(c => c.correct).text);
        if (twin[right] && texts.includes(twin[right])) out.push(q.prompt + " → " + texts.join("|"));
        if (new Set(q.choices.map(c => c.text)).size !== q.choices.length) out.push("doppelt " + q.prompt);
      }
      return out.slice(0, 5);
    });
    eq(bad, []);
  });
  await test("Bei „Wie schreibt man das?“ steht kein Wort mit gleicher Kernbedeutung als falsche Antwort", async () => {
    const bad = await ev(() => {
      const N = window.NihongoStufen, out = [], g = d => d.split(/[,;(]/)[0].trim().toLowerCase();
      for (const l of N.LEVELS.slice(1)) for (let seed = 1; seed <= 60; seed++) for (const q of N.buildQuiz(l.id, 12, "kanji", N.makeRng(seed), true)) {
        if (q.type !== "reverse") continue;
        const right = g(q.item.de);
        for (const c of q.choices) if (!c.correct) { const w = l.items.find(x => x.kanji === c.text); if (w && g(w.de) === right) out.push(q.prompt + " → " + c.text); }
      }
      return out.slice(0, 5);
    });
    eq(bad, []);
  });
  await test("Reine Kana-Wörter bekommen keine (triviale) Lesungsfrage", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; let n = 0; for (let seed = 1; seed <= 100; seed++) for (const q of N.buildQuiz("n5", 12, "kanji", N.makeRng(seed), true)) if (q.type === "reading" && q.item.kanji === q.item.kana) n++; return n; });
    eq(r, 0);
  });
  await test("Tempo: N1-Test (2.651 Wörter) wird in unter 20 ms erzeugt", async () => {
    const ms = await ev(() => { const N = window.NihongoStufen, t = performance.now(); for (let i = 0; i < 20; i++) N.buildQuiz("n1", 12, "furigana", N.makeRng(i), true); return (performance.now() - t) / 20; });
    assert(ms < 20, ms.toFixed(1) + " ms");
  });
  await test("Kana-Aufstiegstest fragt Hiragana UND Katakana ab", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const qs = N.buildQuiz("kana", 12, "hiragana", N.makeRng(7), true); const all = qs.map(q => q.prompt + q.choices.map(c => c.text).join("")).join(""); return [/[ぁ-ゖ]/.test(all), /[ァ-ヶ]/.test(all)]; });
    eq(r, [true, true]);
  });
  await test("Wortstufen-Test mischt Bedeutung, Schreibweise und Lesung", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; return [...new Set(N.buildQuiz("n4", 12, "romaji", N.makeRng(3), true).map(q => q.type))].sort(); });
    eq(r, ["meaning", "reading", "reverse"]);
  });
  await test("Gleicher Seed → gleiche Fragen (reproduzierbar)", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const a = N.buildQuiz("n3", 12, "kanji", N.makeRng(42), true), b = N.buildQuiz("n3", 12, "kanji", N.makeRng(42), true); return JSON.stringify(a) === JSON.stringify(b); });
    assert(r);
  });

  results.push("Unit: Kanji-Bausteine");
  await test("酒 = 氵 (Wasser, links) + 酉 (Krug, rechts) mit Erklärung", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const k = N.KDATA.K["酒"]; return [k[5].filter(c => c[0]).map(c => [c[0], c[1]]), N.KDATA.C["氵"], /Wasser|Flüssig/.test(N.kanjiExplain("酒"))]; });
    eq(r[0], [["氵", "left"], ["酉", "right"]]); assert(/Wasser/.test(r[1]), r[1]); assert(r[2], "Erklärung erwähnt Wasser");
  });
  await test("Jedes Kanji in allen ~7.700 Wörtern hat einen Eintrag mit Bedeutung, Strichen und Erklärung", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const miss = [], bad = [];
      N.LEVELS.slice(1).forEach(l => l.words.forEach(w => [...w.kanji].forEach(c => { if (/[\u4e00-\u9fff々]/.test(c) && c !== "々" && !N.KDATA.K[c]) miss.push(c); })));
      Object.keys(N.KDATA.K).forEach(c => { const k = N.KDATA.K[c]; if (!k[0] || !k[4].length || !N.kanjiExplain(c)) bad.push(c); });
      return [[...new Set(miss)], bad, Object.keys(N.KDATA.K).length]; });
    eq(r[0], [], "fehlende Kanji"); eq(r[1], [], "unvollständig"); assert(r[2] > 1900, r[2]);
  });
  await test("Strich-Indizes: Bausteine + Einzelstriche decken alle Striche ab, Einzelstriche gehören zu keinem Baustein, Unterbausteine liegen in ihrem Baustein", async () => {
    eq(await ev(() => { const K = window.NihongoStufen.KDATA.K, bad = [];
      const sub = (n, c) => n[5].forEach(x => { const seen = {}; x[4].forEach(i => { if (n[4].indexOf(i) < 0 || seen[i]) bad.push(c); seen[i] = 1; }); sub(x, c); });
      Object.keys(K).forEach(c => { const parts = new Set(K[c][5].flatMap(n => n[4])), all = new Set([...parts, ...K[c][6]]);
        if (all.size !== K[c][4].length || [...all].some(i => i < 0 || i >= K[c][4].length) || K[c][6].some(i => parts.has(i))) bad.push(c);
        K[c][5].forEach(n => { const seen = {}; n[4].forEach(i => { if (seen[i]) bad.push(c); seen[i] = 1; }); sub(n, c); }); });
      return [...new Set(bad)]; }), []);
  });
  await test("Gemeinsame Striche: in 果 gehört der Mittelstrich zu 田 und zu 木; 里 = 田 + 土", async () => {
    const r = await ev(() => { const K = window.NihongoStufen.KDATA.K; const f = K["果"][5], l = K["里"][5];
      return [f.map(n => n[0]), f[0][4].filter(i => f[1][4].includes(i)).length, l.map(n => [n[0], n[4].length])]; });
    eq(r, [["田", "木"], 1, [["田", 5], ["土", 3]]]);
  });
  await test("Keine Bruchstücke mehr: 巨 ≠ 匚+匚+匚, 曲 = 日 + 廾, Unterbausteine haben mindestens so viele Striche wie ihr Zeichen allein", async () => {
    const r = await ev(() => { const K = window.NihongoStufen.KDATA.K, bad = new Set();
      const walk = (ns, d, ch) => ns.forEach(n => { if (d > 0 && n[0] && K[n[0]] && n[4].length < K[n[0]][4].length) bad.add(ch + ":" + n[0]); walk(n[5], d + 1, ch); });
      Object.keys(K).forEach(c => walk(K[c][5], 0, c));
      return [K["巨"][5][0][5].length, K["曲"][5].map(n => n[0]), [...bad]]; });
    eq(r, [0, ["日", "廾"], []]);
  });
  await test("Von Hand ergänzte Bausteine: 金 = 今 (Laut) + 土 + Goldkörner, 左 = 𠂇 + 工, 石 = 厂 + 口, 北 = 匕 + 匕, 師 = 𠂤 + 帀", async () => {
    const r = await ev(() => { const K = window.NihongoStufen.KDATA.K, top = c => K[c][5].map(n => n[0]).join("");
      return [top("金"), K["金"][5][0][2], K["金"][9], top("左"), top("石"), top("北"), top("師"), K["赤"][6]]; });
    eq(r.slice(0, 2), ["今土", 1]); assert(/Gold/.test(r[2]), r[2]); eq(r.slice(3), ["𠂇工", "厂口", "匕匕", "𠂤帀", []]);
  });
  await test("Jedes Zeichen, das eine Erklärung in Klammern nennt, ist auch als Baustein antippbar", async () => {
    eq(await ev(() => { const K = window.NihongoStufen.KDATA.K, bad = [];
      const chars = ns => ns.flatMap(n => [n[0], n[3]].concat(chars(n[5])));
      Object.keys(K).forEach(c => { if (K[c][8]) return; const have = new Set(chars(K[c][5]));
        (K[c][1].match(/\((\S)\)/g) || []).map(m => m[1]).filter(m => /[\u2e80-\u9fff\u{20000}-\u{3ffff}]/u.test(m) && m !== c && !have.has(m)).forEach(m => bad.push(c + m)); });
      return bad; }), []);
  });
  await test("Alle 2.136 Jōyō-Kanji sind dabei: 314 zusätzliche ohne Wort, mit Bedeutung, Zerlegung und Erklärung", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, K = N.KDATA.K; const x = Object.keys(K).filter(c => K[c][3] === 5);
      return [x.length, x.every(c => K[c][0] && K[c][1] && K[c][4].length), ["阪", "韓", "亀", "鶴", "麺", "璧"].every(c => K[c] && K[c][3] === 5), K["熊"][5].find(n => n[0] === "灬")[6]]; });
    eq(r.slice(0, 3), [314, true, true]); assert(/kein Feuer/.test(r[3]), r[3]);
  });
  await test("Hinweise an Bausteinen: 灬 in 鳥/馬 ist kein Feuer; graue Striche in 鳥 sind beschriftet", async () => {
    const r = await ev(() => { const K = window.NihongoStufen.KDATA.K; return [K["鳥"][5].find(n => n[0] === "灬")[6], K["馬"][5].find(n => n[0] === "灬")[6], K["鳥"][9]]; });
    assert(/Füße/.test(r[0]) && /Beine/.test(r[1]) && /Kopf/.test(r[2]), JSON.stringify(r));
  });
  await test("Kun-Lesungen ohne KANJIDIC-Bindestrich (あら- → あら～); Zusammenfassung ohne doppeltes Kana-Wort", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; return [N.kunShow("あら-"), N.kunShow("-がた"), N.kunShow("あたら.しい"), N.itemSummary({ kanji: "ああ", kana: "ああ", romaji: "aa", de: "Ah!" })]; });
    eq(r, ["あら～", "～がた", "あたら(しい)", "ああ · aa · Ah!"]);
  });
  await test("Strichpfade sind gültig: jeder SVG-Befehl hat die richtige Anzahl Zahlen, alle Punkte im Zeichenfeld", async () => {
    eq(await ev(() => { const K = window.NihongoStufen.KDATA.K, AR = { m: 2, l: 2, c: 6, s: 4, q: 4, t: 2, h: 1, v: 1 }, bad = new Set();
      Object.keys(K).forEach(ch => K[ch][4].forEach(d => {
        const cmds = d.match(/[a-zA-Z][^a-zA-Z]*/g) || []; let x = 0, y = 0;
        cmds.forEach(c => { const n = (c.slice(1).match(/-?\d*\.?\d+/g) || []).map(Number), ar = AR[c[0].toLowerCase()];
          if (!ar || n.length === 0 || n.length % ar) bad.add(ch);
          if (c[0] === "M") { x = n[0]; y = n[1]; } else if (c[0] === "C") { x = n[n.length - 2]; y = n[n.length - 1]; }
          if (x < -5 || x > 114 || y < -5 || y > 114) bad.add(ch); });
      })); return [...bad]; }), []);
  });
  await test("Automatische Erklärungen sind konkret: Bedeutung, Lautteil und Lesungsvergleich (洗 wie 先 = セン)", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, K = N.KDATA.K; const ks = Object.keys(K).filter(c => K[c][8]);
      return [ks.length, ks.every(c => /Aussprache|setzt sich zusammen/.test(K[c][1]) && K[c][1].indexOf(c) === 0), N.kanjiExplain("洗"), N.kanjiExplain("塩")]; });
    assert(r[0] > 500, r[0]); eq(r[1], true); assert(/先.*セン/.test(r[2]), r[2]); assert(/verschoben/.test(r[3]), r[3]);
  });
  await test("Verschachtelte Bausteine: 語 → 吾 → 五 + 口; 高 ohne graue Striche (亠, 口, 冋)", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, K = N.KDATA.K; const g = K["語"];
      return [N.kNode(g, "1")[0], N.kNode(g, "1").at(5).map(n => n[0]), N.kNode(g, "1.0")[4].length, K["高"][5].map(n => n[0]), K["高"][6]]; });
    eq(r, ["吾", ["五", "口"], 4, ["亠", "口", "冋"], []]);
  });
  await test("Jeder Baustein (auch verschachtelt) hat einen deutschen Namen; 器 erklärt das 大", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, K = N.KDATA.K, C = N.KDATA.C, miss = new Set();
      const walk = ns => ns.forEach(n => { if (n[0] && !C[n[0]]) miss.add(n[0]); walk(n[5]); });
      Object.keys(K).forEach(c => walk(K[c][5])); return [[...miss], /大/.test(K["器"][1])]; });
    eq(r, [[], true]);
  });
  await test("Lesungen: 酒 On しゅ, Kun さけ; höchstens 3 je Art", async () => {
    const r = await ev(() => { const K = window.NihongoStufen.KDATA.K; return [K["酒"][2], K["酒"][7].split("/")[0], Object.keys(K).every(c => K[c][2].split("/").length <= 3 && K[c][7].split("/").length <= 3)]; });
    eq(r, ["しゅ", "さけ", true]);
  });
  await test("Baustein-Suche: 氵 kommt in 酒, 海, 洗 vor; kanjiIn findet nur Kanji", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const w = N.kanjiWithComp("氵"); return [["酒", "海", "洗"].every(c => w.includes(c)), N.kanjiIn("お酒を飲む")]; });
    eq(r, [true, ["酒", "飲"]]);
  });

  results.push("Unit: Nachzeichnen (Strich-Erkennung)");
  await test("Strich-Erkennung: genau nachgefahren = richtig, leicht zittrig = richtig, umgekehrt = falsche Richtung, 30 daneben = falsch", async () => {
    const r = await ev(() => { const J = window.NihongoStufen.judgeStroke, d = "M10,50L90,50";
      return [J([[10, 50], [50, 50], [90, 50]], d), J([[11, 53], [30, 47], [50, 54], [70, 47], [89, 52]], d), J([[90, 50], [50, 50], [10, 50]], d), J([[10, 80], [90, 80]], d)].map(x => [x.ok, x.reversed]); });
    eq(r, [[true, false], [true, false], [false, true], [false, false]]);
  });
  await test("Kurze Striche (Punkte): ein kurzes Antippen an der richtigen Stelle zählt, weit daneben nicht", async () => {
    const r = await ev(() => { const J = window.NihongoStufen.judgeStroke, d = "M50,40l4,6"; return [J([[51, 41], [53, 45]], d).ok, J([[52, 43]], d).ok, J([[20, 90], [22, 93]], d).ok]; });
    eq(r, [true, true, false]);
  });
  await test("Strichdaten: jedes Kana der App (Grundzeichen, が/ぱ-Reihen, kleine ゃゅょ, alle als Hiragana und Katakana) hat Strichpfade", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, miss = new Set();
      N.LEVELS[0].items.forEach(it => [...it.kana, ...N.toKata(it.kana)].forEach(c => { if (!(N.KANA_PATHS[c] || []).length) miss.add(c); }));
      return [[...miss], N.KANA_PATHS["あ"].length, N.KANA_PATHS["ツ"].length, N.KANA_PATHS["き"].length]; });
    eq(r, [[], 3, 3, 4]);
  });

  results.push("Unit: Bestehen & Freischalten");
  await test("Bestehensgrenze 80 %: 9/12 nicht bestanden, 10/12 bestanden, 0/0 nicht bestanden", async () => {
    eq(await ev(() => { const N = window.NihongoStufen; return [N.passed(9, 12), N.passed(10, 12), N.passed(12, 12), N.passed(0, 0)]; }), [false, true, true, false]);
  });
  await test("Bestandener Kana-Test schaltet N5 frei, sonst nichts", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const p = N.applyTestResult(N.freshProgress(), "kana", 11, 12); return [p.unlocked, p.passed, N.levelState(p, 2)]; });
    eq(r, [1, { kana: true }, "locked"]);
  });
  await test("Nicht bestandener Test ändert nur das Bestergebnis", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const p = N.applyTestResult(N.freshProgress(), "kana", 5, 12); return [p.unlocked, p.passed, p.best]; });
    eq(r, [0, {}, { kana: 42 }]);
  });
  await test("Einstufungstest N3 bestanden → Kana bis N3 bestanden, N2 offen", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const p = N.applyTestResult(N.freshProgress(), "n3", 12, 12); return [Object.keys(p.passed).sort(), p.unlocked]; });
    eq(r, [["kana", "n3", "n4", "n5"], 4]);
  });
  await test("Schlechteres Ergebnis überschreibt Bestwert nicht; Fortschritt wird nicht zurückgestuft", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; let p = N.applyTestResult(N.freshProgress(), "n5", 12, 12); p = N.applyTestResult(p, "n5", 3, 12); return [p.best.n5, p.unlocked, !!p.passed.n5]; });
    eq(r, [100, 2, true]);
  });
  await test("N1 bestanden läuft nicht über die letzte Stufe hinaus", async () => {
    eq(await ev(() => { const N = window.NihongoStufen; return N.applyTestResult(N.freshProgress(), "n1", 12, 12).unlocked; }), 5);
  });
  await test("applyTestResult verändert das Eingabeobjekt nicht", async () => {
    eq(await ev(() => { const N = window.NihongoStufen; const p = N.freshProgress(); N.applyTestResult(p, "n2", 12, 12); return p; }), await ev(() => window.NihongoStufen.freshProgress()));
  });


  results.push("Unit: Wörter lernen (Lernkartei)");
  await test("Kana-Stufe hat eigene Wörter, nur in Kana geschrieben, ohne Doppelte", async () => {
    const r = await ev(() => { const ws = window.NihongoStufen.LEVELS[0].words; return [ws.length >= 8, ws.every(w => w.kanji === w.kana && /^[\u3041-\u3096\u30A1-\u30F6ー]+$/.test(w.kana) && /^[a-zāīūēō]+$/.test(w.romaji) && w.de), new Set(ws.map(w => w.de)).size === ws.length]; });
    eq(r, [true, true, true]);
  });
  await test("Jede Stufe hat Wörter für eine volle Runde", async () => {
    eq(await ev(() => window.NihongoStufen.LEVELS.filter(l => l.words.length < window.NihongoStufen.WORDS_PER_ROUND).map(l => l.id)), []);
  });
  await test("Runde nimmt zuerst die am wenigsten gekonnten Wörter", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, ws = N.LEVELS[1].words, b = {}; ws.forEach(w => b[w.id] = 4); const weak = [ws[2].id, ws[5].id, ws[9].id]; weak.forEach(id => b[id] = 0);
      const q = N.startWordRound("n5", b, 8, N.makeRng(1)).queue; return [q.length, weak.every(id => q.slice(0, 3).includes(id))]; });
    eq(r, [8, true]);
  });
  await test("Neuer Lerner: Runde besteht aus neuen Wörtern", async () => {
    eq(await ev(() => { const N = window.NihongoStufen; const q = N.startWordRound("n3", {}, 8, N.makeRng(9)).queue; return [q.length, new Set(q).size]; }), [8, 8]);
  });
  await test("Nicht gewusste Wörter kommen in der nächsten Runde zuerst – plus mindestens 2 neue", async () => {
    const r = await ev(() => {
      const N = window.NihongoStufen; let rd = N.startWordRound("n1", {}, 8, N.makeRng(1)), b = {};
      const first = rd.queue.slice();
      // alle 8 einmal nicht gewusst, dann gewusst → Fach 1 (noch nicht sicher)
      for (let i = 0; i < 8; i++) { const x = N.answerWord(rd, b, false); rd = x.round; b = x.boxes; }
      while (!rd.done) { const x = N.answerWord(rd, b, true); rd = x.round; b = x.boxes; }
      const next = N.startWordRound("n1", b, 8, N.makeRng(2)).queue;
      return [next.slice(0, 6).every(id => first.includes(id)), next.slice(6).every(id => !first.includes(id))];
    });
    eq(r, [true, true]);
  });
  await test("Sichere Wörter (Fach ≥ 3) kommen erst, wenn nichts Neues mehr übrig ist", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, ws = N.LEVELS[0].words, b = {}; ws.slice(0, 20).forEach(w => b[w.id] = 4);
      const q = N.startWordRound("kana", b, 8, N.makeRng(3)).queue; return q.filter(id => b[id] === 4).length; });
    eq(r, 0);
  });
  await test("Gewusst: ein Fach höher (max. 4), zählt als erster Versuch", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; let rd = N.startWordRound("n5", {}, 8, N.makeRng(2)); const id = rd.queue[0];
      let x = N.answerWord(rd, { [id]: 4 }, true); return [x.boxes[id], x.round.firstTry, x.round.queue.length]; });
    eq(r, [4, 1, 7]);
  });
  await test("Nicht gewusst: zurück in Fach 0 und 2 Karten später nochmal", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const rd = N.startWordRound("n5", {}, 8, N.makeRng(3)); const id = rd.queue[0];
      const x = N.answerWord(rd, { [id]: 3 }, false); return [x.boxes[id], x.round.queue.indexOf(id), x.round.queue.length, x.round.missed[id]]; });
    eq(r, [0, 2, 8, true]);
  });
  await test("Runde endet erst, wenn jedes Wort einmal gewusst wurde; Wiederholungen zählen nicht als erster Versuch", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; let rd = N.startWordRound("n4", {}, 8, N.makeRng(4)), b = {}, steps = 0;
      let x = N.answerWord(rd, b, false); rd = x.round; b = x.boxes;
      while (!rd.done && steps < 50) { x = N.answerWord(rd, b, true); rd = x.round; b = x.boxes; steps++; }
      return [rd.done, steps, rd.firstTry]; });
    eq(r, [true, 8, 7]);
  });
  await test("Letzte Karte nicht gewusst → kommt sofort wieder, Runde endet nicht", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const rd = { level: "n5", queue: ["n5-0"], total: 1, firstTry: 0, missed: {}, revealed: true, done: false };
      const x = N.answerWord(rd, {}, false); return [x.round.queue, x.round.done]; });
    eq(r, [["n5-0"], false]);
  });
  await test("answerWord verändert Runde und Fächer nicht direkt (keine Seiteneffekte)", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const rd = N.startWordRound("n5", {}, 8, N.makeRng(5)); const before = JSON.stringify(rd), b = {}; N.answerWord(rd, b, false); return [JSON.stringify(rd) === before, Object.keys(b).length]; });
    eq(r, [true, 0]);
  });
  await test("„Sicher“ zählt Wörter ab Fach 3", async () => {
    eq(await ev(() => { const N = window.NihongoStufen, w = N.LEVELS[1].words, b = {}; b[w[0].id] = 3; b[w[1].id] = 4; b[w[2].id] = 2; b["kw-0"] = 4; return N.knownCount("n5", b); }), 2);
  });

  // ---------- E2E ----------
  results.push("Unit: Lernpfad");
  await test("Pfad: jedes Objekt genau einmal, Lektionen à 8 (letzte einer Einheit kürzer), Einheiten à 4 Lektionen", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; return N.LEVELS.map(l => {
      const us = N.pathUnits(l.id), ls = us.flatMap(u => u.lessons), ids = ls.flat().map(x => x.id);
      return [l.id, ids.length === l.items.length && new Set(ids).size === l.items.length, us.every(u => u.lessons.slice(0, -1).every(x => x.length === 8) && u.lessons[u.lessons.length - 1].length <= 8), us.every((u, i) => u.lessons.length > 0 && (u.lessons.length === 4 || i === us.length - 1))]; }).filter(x => !(x[1] && x[2] && x[3])); });
    eq(r, []);
  });
  await test("Pfad: Reihenfolge stabil, Kana in Originalreihenfolge, Wörter nicht alphabetisch", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; const a = N.pathItems("n5").map(x => x.id), b = N.pathItems("n5").map(x => x.id);
      return [JSON.stringify(a) === JSON.stringify(b), N.pathUnits("kana")[0].lessons[0].map(x => x.kana).join(""), a.slice(0, 8).join() !== N.LEVELS[1].items.slice(0, 8).map(x => x.id).join()]; });
    eq(r, [true, "あいうえおかきく", true]);
  });
  await test("Pfad: Freischalten von Lektionen und Einheiten-Test", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, p = N.freshProgress(), s = (pr) => [N.lessonStatus(pr, "n5", 0, 0), N.lessonStatus(pr, "n5", 0, 1), N.unitTestStatus(pr, "n5", 0), N.lessonStatus(pr, "n5", 1, 0)];
      const a = s(p); p.path.n5 = { l: 4, u: 0 }; const b = s(p); p.path.n5 = { l: 4, u: 1 }; const c = s(p); return [a, b, c]; });
    eq(r, [["open", "locked", "locked", "locked"], ["done", "done", "open", "locked"], ["done", "done", "passed", "open"]]);
  });
  await test("Pfad: finishLesson zählt nur vorwärts", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; let p = N.finishLesson(N.freshProgress(), "n5", 0, 0); const a = p.path.n5.l; p = N.finishLesson(p, "n5", 0, 2); const b = p.path.n5.l; p = N.finishLesson(p, "n5", 0, 0); return [a, b, p.path.n5.l]; });
    eq(r, [1, 3, 3]);
  });
  await test("Fälligkeit: richtig → Fach+1 und Intervall, falsch → Fach 0 und morgen, Fach 4 bleibt", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, t = "2026-12-15"; let p = N.freshProgress();
      p = N.scheduleWord(p, "a", true, t); p.words.b = 3; p = N.scheduleWord(p, "b", false, t); p.words.c = 4; p = N.scheduleWord(p, "c", true, t);
      return [p.words.a, p.due.a, p.words.b, p.due.b, p.words.c, p.due.c, N.addDays("2026-12-31", 1)]; });
    eq(r, [1, "2026-12-18", 0, "2026-12-16", 4, "2027-01-14", "2027-01-01"]);
  });
  await test("Wiederholung: nur fällige der Stufe, ohne Datum und am ältesten zuerst, nie Ungesehene", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, w = N.LEVELS[1].items, k = N.LEVELS[0].items, p = N.freshProgress();
      [w[0], w[1], w[2], w[3], k[0]].forEach(x => p.words[x.id] = 1);
      p.due[w[0].id] = "2026-12-15"; p.due[w[1].id] = "2026-12-01"; p.due[w[3].id] = "2026-12-20"; p.due[k[0].id] = "2026-12-01";
      return N.dueItems(p, "n5", "2026-12-15").map(x => x.id).join() === [w[2].id, w[1].id, w[0].id].join(); });
    eq(r, true);
  });
  await test("Einheiten-Test: 9/12 nicht, 10/12 bestanden; letzte Einheit besteht die Stufe", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, p = N.freshProgress(); p.path.kana = { l: 4, u: 0 };
      const a = N.applyUnitTest(p, "kana", 0, 9, 12).path.kana.u, b = N.applyUnitTest(p, "kana", 0, 10, 12).path.kana.u;
      const n = N.pathUnits("kana").length, q = N.freshProgress(); q.path.kana = { l: 999, u: n - 1 };
      const c = N.applyUnitTest(q, "kana", n - 1, 12, 12); return [a, b, c.path.kana.u === n, !!c.passed.kana, c.unlocked, "kana" in c.best]; });
    eq(r, [0, 1, true, true, 1, false]);
  });
  await test("XP: gleicher Tag summiert, neuer Tag beginnt bei 0, Gesamt wächst", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; let p = N.freshProgress(); p = N.addXp(p, 10, "2026-12-15"); p = N.addXp(p, 5, "2026-12-15"); const a = p.xp.today; p = N.addXp(p, 10, "2026-12-16"); return [a, p.xp.today, p.xp.total, p.xp.day, N.freshProgress().goal]; });
    eq(r, [15, 10, 25, "2026-12-16", 30]);
  });
  await test("Alter Spielstand ohne Pfad-Felder: Felder ergänzt, Wörter-Fächer bleiben", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, p = N.normalizeProgress({ unlocked: 1, passed: {}, best: {}, words: { x: 3 } }); return [p.words, p.path, p.due, p.xp, p.goal]; });
    eq(r, [{ x: 3 }, {}, {}, { total: 0, day: "", today: 0 }, 30]);
  });
  await test("Kaputte Pfad-Felder werden repariert", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, p = N.normalizeProgress({ unlocked: 0, path: { n5: { l: -3, u: "x" }, n4: 7 }, due: { a: 5, b: "2026-01-02", c: "morgen" }, xp: null, goal: 999 }); return [p.path, p.due, p.xp, p.goal]; });
    eq(r, [{ n5: { l: 0, u: 0 } }, { b: "2026-01-02" }, { total: 0, day: "", today: 0 }, 30]);
  });

  await test("Alter Spielstand: Wörter ohne Datum zählen höchstens mit einer Wiederholung (10) als fällig", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, p = N.freshProgress(); N.LEVELS[1].items.slice(0, 30).forEach(x => p.words[x.id] = 1);
      const d = N.LEVELS[1].items[40].id; p.words[d] = 1; p.due[d] = "2026-12-01";
      const r = N.dueItems(p, "n5", "2026-12-15"); return [r.length, r.filter(x => x.id === d).length]; });
    eq(r, [11, 1]);
  });

  results.push("Unit: Geschichte");
  await test("romajiToKana: Silben, っ, ん, ー", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; return ["konnichiha","kyou","gakkou","kon'ya","konnbanha","nihon","ra-men","shashin","chotto","tsukue","fujisan","jya"].map(s => N.romajiToKana(s, true)); });
    eq(r, ["こんにちは","きょう","がっこう","こんや","こんばんは","にほん","らーめん","しゃしん","ちょっと","つくえ","ふじさん","じゃ"]);
  });
  await test("romajiToKana live: Rest bleibt, n am Ende wartet", async () => {
    eq(await ev(() => { const N = window.NihongoStufen; return ["ky","nihon","k"].map(s => N.romajiToKana(s, false)); }), ["ky","にほn","k"]);
  });
  await test("kanaToRomaji trifft die Rōmaji der N5-Wortdaten (≥ 95 %)", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, w = N.LEVELS[1].items; const bad = w.filter(x => N.kanaToRomaji(x.kana) !== x.romaji); return { rate: 1 - bad.length / w.length, ex: bad.slice(0, 12).map(x => x.kana + "→" + N.kanaToRomaji(x.kana) + "≠" + x.romaji) }; });
    if (r.rate < 0.95) throw new Error(r.rate.toFixed(3) + " " + r.ex.join(", "));
  });
  await test("kanaToRomaji: Einzelfälle", async () => {
    eq(await ev(() => { const N = window.NihongoStufen; return ["きょう","こんや","きって","ラーメン","おかあさん","せんせい"].map(k => N.kanaToRomaji(k)); }), ["kyō","kon'ya","kitte","rāmen","okaasan","sensei"]);
  });
  await test("jaRomaji: Partikel は/へ, Satzzeichen", async () => {
    eq(await ev(() => { const N = window.NihongoStufen; return ["こんにちは！", "ようこそ、 にほんへ！", "わたしは がくせい です。"].map(N.jaRomaji); }),
      ["konnichiwa!", "yōkoso, nihon e!", "watashiwa gakusei desu."]);
  });
  await test("jaParse: Kanji, Kana, Ruby", async () => {
    eq(await ev(() => window.NihongoStufen.jaParse("{今日|きょう}は<{雨|あめ}>です。")),
      { kanji: "今日は<雨>です。", kana: "きょうは<あめ>です。", ruby: "<ruby>今日<rt>きょう</rt></ruby>は&lt;<ruby>雨<rt>あめ</rt></ruby>&gt;です。" });
  });
  await test("Tippen Buchstabe für Buchstabe: sannin → さんにん, konnichiha → こんにちは", async () => {
    eq(await ev(() => { const N = window.NihongoStufen; return ["sannin", "konnichiha"].map(w => { let v = ""; for (const ch of w) v = N.romajiToKana(v + ch, false); return N.normAnswer(v); }); }), ["さんにん", "こんにちは"]);
  });
  await test("normAnswer: koohii, ko-hi- und コーヒー gelten gleich", async () => {
    eq(await ev(() => { const N = window.NihongoStufen; return new Set(["koohii", "ko-hi-", "コーヒー", "こーひー"].map(N.normAnswer)).size; }), 1);
  });
  await test("normAnswer: Katakana, Leerzeichen, Satzzeichen, Großbuchstaben", async () => {
    eq(await ev(() => { const N = window.NihongoStufen; return ["ニヒャク","に ひゃく。","NIHYAKU","はい、おねがいします！"].map(N.normAnswer); }), ["にひゃく","にひゃく","にひゃく","はいおねがいします"]);
  });
  await test("N5_THEMES: 22 Themen, jedes Wort existiert eindeutig, keins doppelt, 12–32 je Thema", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, w = N.LEVELS[1].items, seen = {}, bad = [];
      N.N5_THEMES.forEach((t, i) => { if (t.words.length < 12 || t.words.length > 32) bad.push(i + ":Anzahl " + t.words.length);
        t.words.forEach(s => { const x = s.split("|"); const m = w.filter(y => y.kanji === x[0] && (!x[1] || y.kana === x[1])); if (m.length !== 1) bad.push(s + ":" + m.length + " Treffer"); if (seen[s]) bad.push(s + ":doppelt"); seen[s] = 1; }); });
      return [N.N5_THEMES.length, bad]; });
    eq(r, [22, []]);
  });
  await test("pathItems(n5): jede Einheit beginnt mit ihren Themenwörtern, jedes Wort genau einmal, 22 Einheiten", async () => {
    const r = await ev(() => { const N = window.NihongoStufen, it = N.pathItems("n5"), all = N.LEVELS[1].items, U = N.pathUnits("n5");
      const bad = N.N5_THEMES.map((t, u) => { const unit = [].concat.apply([], U[u].lessons); return t.words.every((s, k) => unit[k] === N.themeItem(all, s)) ? null : u; }).filter(x => x !== null);
      return [it.length === all.length, new Set(it.map(x => x.id)).size === all.length, U.length, bad]; });
    eq(r, [true, true, 22, []]);
  });
  await test("Szenen-Daten sind gültig", async () => { eq(await ev(() => window.NihongoStufen.sceneProblems()), []); });
  await test("Erste Szene (Kana 1) vorhanden", async () => { eq(await ev(() => !!window.NihongoStufen.SCENES["kana-0"]), true); });
  await test("26 Szenen, jedes Team-Mitglied in ≥4 Szenen, ≥10 Tipp-Fragen", async () => {
    const r = await ev(() => { const S = window.NihongoStufen.SCENES, keys = Object.keys(S), seen = {}; let typed = 0;
      keys.forEach(k => { const who = {}; S[k].steps.forEach(st => { if (st.who) who[st.who] = 1; if (st.type) typed++; }); Object.keys(who).forEach(w => seen[w] = (seen[w] || 0) + 1); });
      return [keys.length, ["kuro", "tetsu", "neji", "mochi", "hana", "oto"].filter(w => (seen[w] || 0) < 4), typed >= 10]; });
    eq(r, [26, [], true]);
  });
  await test("sceneProblems findet kaputte Szenen", async () => {
    const r = await ev(() => { const N = window.NihongoStufen; N.SCENES["n5-99"] = { title: "x", cast: [], steps: [{ who: "nobody", ja: "{a|b", de: "" }, { ask: "?", choices: ["あ", "あ"], right: 2 }] };
      const p = N.sceneProblems(); delete N.SCENES["n5-99"]; return p.length; });
    if (r < 3) throw new Error("nur " + r + " Probleme erkannt");
  });

  results.push("E2E: Oberfläche");
  await ev(() => localStorage.clear()); await page.reload();
  const stateOf = id => page.getAttribute("#step-" + id, "data-state");
  async function answerTest(correct) {
    for (let i = 0; i < 12; i++) {
      const k = await ev(c => { const q = window.NihongoStufen._state().quiz; return q.qs[q.i].choices.findIndex(x => x.correct === c); }, correct);
      await page.click("#choice-" + k);
    }
  }

  await test("Startzustand: Kana offen, N5–N1 gesperrt", async () => {
    eq([await stateOf("kana"), await stateOf("n5"), await stateOf("n1")], ["open", "locked", "locked"]);
  });
  await test("Wörter lernen: Runde komplett gewusst → 8/8, Fächer gespeichert", async () => {
    await page.click("#step-kana"); await page.click("#tab-words");
    assert((await page.textContent("#wordsKnown")).startsWith("0 von"), "Startwert");
    await page.click("#startWords");
    for (let i = 0; i < 8; i++) { await page.click("#wordReveal"); await page.click("#wordYes"); }
    assert((await page.textContent("#wordResult")).includes("8 / 8"));
    const b = await ev(() => Object.values(window.NihongoStufen._state().progress.words));
    eq([b.length, b.every(x => x === 1)], [8, true]);
  });
  await test("Wörter lernen: „Nicht gewusst“ bringt das Wort in derselben Runde zurück", async () => {
    await page.click("#startWords");
    const first = await page.textContent("#wordFace");
    await page.click("#wordReveal"); await page.click("#wordNo");
    await page.click("#wordReveal"); await page.click("#wordYes");
    await page.click("#wordReveal"); await page.click("#wordYes");
    eq(await page.textContent("#wordFace"), first);
    assert((await page.textContent("#wordCard")).includes("Kommt nochmal"));
    await page.click("#wordReveal"); assert((await page.textContent("#wordCard")).includes("Deutsch"), "Rückseite zeigt alle Formen");
    await page.click("#wordYes");
  });
  await test("Wörter lernen: Richtung Deutsch → Japanisch zeigt die deutsche Bedeutung", async () => {
    await page.click("#tab-learn"); await page.click("#step-n5"); await page.click("#tab-words");
    await page.click("#dir-de"); await page.click("#startWords");
    const face = await page.textContent("#wordFace");
    const des = await ev(() => window.NihongoStufen.LEVELS[1].words.map(w => w.de));
    assert(des.includes(face), "kein deutsches Wort: " + face);
    await page.click("#endWords"); assert(await page.$("#wordlist"), "Runde beenden führt zur Wortliste");
    await page.click("#dir-jp");
  });
  await test("Lösch-Bestätigung ist anfangs unsichtbar (Regression)", async () => {
    eq(await page.isVisible("#confirmBox"), false);
  });
  await test("Schreibweise wechseln ändert die Lernkarte (N5: Furigana → Kanji → Rōmaji → Katakana)", async () => {
    await page.click("#step-n5"); await page.click("#tab-learn"); await page.click("#nextCard"); // Karte 2: 会う
    await page.click("#script-furigana"); assert(await page.$("#cardFace ruby"), "Furigana-Ruby fehlt");
    await page.click("#script-kanji"); eq(await page.textContent("#cardFace"), "会う");
    await page.click("#script-romaji"); eq(await page.textContent("#cardFace"), "au");
    await page.click("#script-katakana"); eq(await page.textContent("#cardFace"), "アウ");
  });
  await test("Kana-Gruppenfilter: Kombinationen zeigt 33 Karten, beginnend mit きゃ", async () => {
    await page.click("#step-kana"); await page.click("#tab-learn"); await page.click("#script-hiragana");
    await page.click("#kg-yoon");
    const txt = await page.textContent("#panel"); const face = await page.textContent("#cardFace");
    await page.click("#prevCard"); const last = await page.textContent("#cardFace");
    await page.click("#kg-all"); const all = await page.textContent("#panel");
    eq([face, last, /1 \/ 33/.test(txt), /1 \/ 104/.test(all)], ["きゃ", "ぴょ", true, true]);
    await page.click("#step-n5"); await page.click("#tab-learn"); await page.click("#script-katakana");
  });
  await test("Karte umdrehen zeigt alle Schreibweisen und Deutsch", async () => {
    await page.click("#nextCard"); await page.click("#card"); const t = await page.textContent("#card");
    for (const s of ["会う", "あう", "アウ", "au", "treffen"]) assert(t.includes(s), "fehlt: " + s);
  });
  await test("Gesperrte Stufe öffnet direkt den Einstufungstest", async () => {
    eq(await page.textContent("#tab-test .tl-long"), "Einstufungstest");
    await page.click("#step-n2"); eq(await page.getAttribute("#tab-test", "aria-selected"), "true");
  });
  await test("Kana-Test nicht bestanden → Stempel 不合格, N5 bleibt gesperrt", async () => {
    await page.click("#step-kana"); await page.click("#tab-test"); await page.click("#startQuiz");
    await answerTest(false);
    assert((await page.textContent("#result")).includes("不合格")); eq(await stateOf("n5"), "locked");
  });
  await test("Kana-Test bestanden → 合格, N5 offen, Kana mit Stempel", async () => {
    await page.click("#restartQuiz"); await answerTest(true);
    assert((await page.textContent("#score")).includes("12 / 12"));
    eq([await stateOf("kana"), await stateOf("n5")], ["passed", "open"]);
  });
  await test("Im Test gibt es keine Sofort-Rückmeldung, beim Üben schon", async () => {
    await page.click("#goNext"); await page.click("#tab-test"); await page.click("#startQuiz");
    await page.click("#choice-0"); assert(!(await page.$(".feedback")), "Test zeigt Feedback");
    await page.click("#tab-practice"); await page.click("#startQuiz"); await page.click("#choice-0");
    assert(await page.$(".feedback"), "Üben zeigt kein Feedback");
  });
  await test("Fortschritt bleibt nach Neuladen erhalten", async () => {
    await page.reload(); eq([await stateOf("kana"), await stateOf("n5")], ["passed", "open"]);
  });
  await test("Zurücksetzen fragt nach und sperrt danach wieder", async () => {
    await page.click("#resetBtn"); await page.click("#confirmNo"); eq(await stateOf("kana"), "passed");
    await page.click("#resetBtn"); await page.click("#confirmYes"); eq([await stateOf("kana"), await stateOf("n5")], ["open", "locked"]);
  });
  await test("Keine JavaScript-Fehler in der Konsole", async () => { eq(errors, []); });

  results.push("E2E: Aussprache");
  // Sprachausgabe wird durch einen Stub ersetzt, der mitschreibt, was gesprochen würde.
  async function audioPage(mode) {
    const c = await browser.newContext(); const p = await c.newPage(); const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(mode => {
      window.__spoken = [];
      if (mode === "none") { Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true }); return; }
      const voices = mode === "novoice" ? [{ name: "English", lang: "en-US" }] : [{ name: "English", lang: "en-US" }, { name: "Google 日本語", lang: "ja-JP" }];
      Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { getVoices: () => voices, cancel() {}, speaking: false, pending: false, resume() {}, speak(u) { window.__spoken.push({ text: u.text, lang: u.lang, rate: u.rate, voice: u.voice && u.voice.name }); if (mode !== "silent") setTimeout(() => u.onstart && u.onstart({}), 10); }, onvoiceschanged: null } });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    }, mode);
    await p.goto(URL);
    return { p, c, errs, spoken: () => p.evaluate(() => window.__spoken) };
  }
  await test("Einzelnes Zeichen: Lautsprecher spricht das Kana auf Japanisch mit japanischer Stimme", async () => {
    const a = await audioPage("ok");
    await a.p.click("#script-katakana"); await a.p.click("#sayCard");
    const r = await a.spoken(); await a.c.close();
    eq(r, [{ text: "あ", lang: "ja-JP", rate: 0.95, voice: "Google 日本語" }]);
  });
  await test("Wort: spricht die Kana-Lesung (nicht das Kanji), auch in Kanji- und Rōmaji-Ansicht", async () => {
    const a = await audioPage("ok");
    await a.p.click("#step-n5"); await a.p.click("#tab-learn"); await a.p.click("#nextCard");
    await a.p.click("#script-kanji"); await a.p.click("#sayCard");
    await a.p.click("#script-romaji"); await a.p.click("#sayCard");
    const r = (await a.spoken()).map(x => x.text); await a.c.close();
    eq(r, ["あう", "あう"]);
  });
  await test("Tempo „Langsam“ spricht langsamer und wird gespeichert", async () => {
    const a = await audioPage("ok");
    await a.p.click("#rate-slow"); await a.p.click("#sayCard"); const r = await a.spoken();
    await a.p.reload(); const pressed = await a.p.getAttribute("#rate-slow", "aria-pressed");
    await a.c.close();
    eq([r[0].rate, pressed], [0.6, "true"]);
  });
  await test("Wortliste: jedes angezeigte Wort hat einen Lautsprecher (60 pro Seite)", async () => {
    const a = await audioPage("ok");
    await a.p.click("#step-n5"); await a.p.click("#tab-words");
    const n = await a.p.$$eval("#wordlist .say", b => b.length);
    await a.p.click("#wordlist .say >> nth=1");
    const r = await a.spoken(); await a.c.close();
    eq([n, r[r.length - 1].text], [60, "あう"]);
  });
  await test("Wortliste: Suche nach Rōmaji ohne Längenstrich, Deutsch und Kana; „Weitere anzeigen“", async () => {
    const a = await audioPage("ok");
    await a.p.click("#step-n5"); await a.p.click("#tab-words");
    const before = await a.p.textContent("#wlCount");
    await a.p.click("#moreWords"); const after = await a.p.textContent("#wlCount");
    await a.p.fill("#wlSearch", "gakko"); const t1 = await a.p.textContent("#wordlist");
    const focused = await a.p.evaluate(() => document.activeElement && document.activeElement.id);
    await a.p.fill("#wlSearch", "Wörterbuch"); const t2 = await a.p.textContent("#wordlist");
    await a.p.fill("#wlSearch", "しんぶん"); const t3 = await a.p.textContent("#wordlist");
    await a.p.fill("#wlSearch", "xyzxyz"); const t4 = await a.p.textContent("#wordlist");
    await a.c.close();
    eq([before, after, t1.includes("学校"), focused, t2.includes("辞書"), t3.includes("新聞"), /Kein Wort gefunden/.test(t4)], ["60 von 675 Wörtern", "120 von 675 Wörtern", true, "wlSearch", true, true, true]);
  });
  await test("Wörter lernen Deutsch → Japanisch: Ton erst nach dem Aufdecken (verrät sonst die Lösung)", async () => {
    const a = await audioPage("ok");
    await a.p.click("#tab-words"); await a.p.click("#dir-de"); await a.p.click("#startWords");
    const before = !!(await a.p.$("#sayWord"));
    await a.p.click("#wordReveal"); const after = !!(await a.p.$("#sayWord"));
    await a.c.close(); eq([before, after], [false, true]);
  });
  await test("Prüfung: kein Lautsprecher während des Tests; beim Üben nach der Antwort", async () => {
    const a = await audioPage("ok");
    await a.p.click("#tab-test"); await a.p.click("#startQuiz");
    const inTest = await a.p.$$eval("#panel .say", b => b.length);
    await a.p.click("#tab-practice"); await a.p.click("#startQuiz");
    const beforeAnswer = await a.p.$$eval("#panel .say", b => b.length);
    await a.p.click("#choice-0"); const afterAnswer = !!(await a.p.$("#sayFeedback"));
    await a.c.close(); eq([inTest, beforeAnswer, afterAnswer], [0, 0, true]);
  });
  await test("Keine japanische Stimme installiert → verständlicher Hinweis, kein Absturz", async () => {
    const a = await audioPage("novoice");
    await a.p.click("#sayCard");
    const msg = await a.p.textContent("#audioMsg"); const vis = await a.p.isVisible("#audioMsg");
    await a.p.click("#audioMsgClose"); const hidden = !(await a.p.isVisible("#audioMsg"));
    await a.c.close(); assert(vis && /keine japanische Stimme/.test(msg) && hidden, msg); eq(a.errs, []);
  });
  await test("Ton testen: spricht こんにちは und zeigt die verwendete Stimme an", async () => {
    const a = await audioPage("ok");
    const label = await a.p.textContent("#voiceName"); await a.p.click("#audioTest");
    await a.p.waitForTimeout(3000); const vis = await a.p.isVisible("#audioMsg");
    const r = (await a.spoken()).map(x => x.text); await a.c.close();
    eq([label, r, vis, a.errs], ["Stimme: Google 日本語", ["こんにちは"], false, []]);
  });
  await test("Ansage startet nicht (stummes Gerät / Desktop-App) → Hinweis mit Lösungen nach 2,5 s", async () => {
    const a = await audioPage("silent");
    await a.p.click("#sayCard"); const early = await a.p.isVisible("#audioMsg");
    await a.p.waitForTimeout(3000); const msg = await a.p.textContent("#audioMsg");
    await a.c.close(); eq(early, false); assert(/startet nicht/.test(msg) && /Chrome oder Edge/.test(msg), msg);
  });
  await test("Browser ohne Sprachausgabe → Hinweis, App läuft weiter", async () => {
    const a = await audioPage("none");
    await a.p.click("#sayCard"); const msg = await a.p.textContent("#audioMsg");
    await a.p.click("#card"); const flipped = (await a.p.textContent("#card")).includes("Katakana");
    await a.c.close(); assert(/keine Sprachausgabe/.test(msg), msg); eq([flipped, a.errs], [true, []]);
  });

  results.push("E2E: Kanji-Bausteine");
  async function kanjiPage() {
    const c = await browser.newContext({ viewport: { width: 390, height: 800 } }); const p = await c.newPage(); const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => localStorage.setItem("nihongo-stufen-v1", JSON.stringify({ progress: { unlocked: 5, passed: {}, best: {}, words: {} }, script: "kanji", level: "n5" })));
    await p.goto(URL); return { c, p, errs };
  }
  await test("Kanji-Tab: Gitter der Stufe, Antippen öffnet Zerlegung mit Bausteinen", async () => {
    const k = await kanjiPage(); const p = k.p;
    const kanaTabs = await p.evaluate(() => { document.querySelector("#step-kana").click(); return !!document.querySelector("#tab-kanji"); });
    await p.click("#step-n5"); await p.click("#tab-kanji");
    const n = await p.$$eval("#kgrid .kcell", e => e.length);
    await p.click('#kgrid [data-kanji="休"]');
    const title = await p.textContent("#kTitle"), parts = await p.$$eval("#kParts .kpart .kel", e => e.map(x => x.textContent));
    await k.c.close(); eq([kanaTabs, n > 50, title, parts], [false, true, "休", ["亻", "木"]]); eq(k.errs, []);
  });
  await test("Baustein antippen: Striche hervorgehoben, andere abgeblendet, „kommt auch vor in“, erneut tippen hebt auf", async () => {
    const k = await kanjiPage(); const p = k.p;
    await p.evaluate(() => window.NihongoStufen._open && 0); await p.click("#tab-kanji"); await p.click('#kgrid [data-kanji="休"]');
    const total = await p.$$eval(".ksvg path", e => e.length);
    await p.click("#kpart-0");
    const r1 = [await p.$$eval(".ksvg path.on", e => e.length), await p.$$eval(".ksvg path.dim", e => e.length), await p.getAttribute("#kpart-0", "aria-pressed"), !!(await p.$("#kAlso")), /Mensch/.test(await p.textContent("#kInfo"))];
    await p.click("#kpart-0");
    const r2 = [await p.$$eval(".ksvg path.dim", e => e.length), !!(await p.$("#kInfo"))];
    await k.c.close(); eq(r1.slice(2), ["true", true, true]); eq(r1[0] + r1[1], total); assert(r1[0] === 2, "亻 hat 2 Striche: " + r1[0]); eq(r2, [0, false]); eq(k.errs, []);
  });
  await test("Weiterklicken zu einem anderen Kanji und „←“ zurück; Esc und Hintergrund schließen", async () => {
    const k = await kanjiPage(); const p = k.p;
    await p.click("#tab-kanji"); await p.click('#kgrid [data-kanji="休"]'); await p.click("#kpart-1"); await p.click("#kSelf");
    const t2 = await p.textContent("#kTitle"); await p.click("#kanjiBack"); const t3 = await p.textContent("#kTitle");
    await p.keyboard.press("Escape"); const hidden1 = await p.$eval("#kanjiSheet", e => e.hidden);
    await p.click('#kgrid [data-kanji="休"]'); await p.mouse.click(195, 5); const hidden2 = await p.$eval("#kanjiSheet", e => e.hidden);
    await k.c.close(); eq([t2, t3, hidden1, hidden2], ["木", "休", true, true]); eq(k.errs, []);
  });
  await test("Kanji-Chips: Karten-Rückseite, aufgedeckte Wörter-Karte und Üben-Rückmeldung", async () => {
    const k = await kanjiPage(); const p = k.p; const found = [];
    for (let i = 0; i < 30 && found.length === 0; i++) { await p.click("#card"); if (await p.$("#cardKanji")) found.push("card"); else { await p.click("#card"); await p.click("#nextCard"); } }
    await p.click("#cardKanji .kchip"); const opened = !(await p.$eval("#kanjiSheet", e => e.hidden)); await p.click("#kanjiClose");
    await p.click("#tab-words"); await p.click("#startWords");
    for (let i = 0; i < 8; i++) { await p.click("#wordReveal"); if (await p.$("#wordKanji")) { found.push("word"); break; } await p.click("#wordYes"); if (!(await p.$("#wordReveal"))) break; }
    await p.click("#tab-practice"); await p.click("#startQuiz");
    for (let i = 0; i < 12; i++) { await p.click("#choice-0"); if (await p.$("#fbKanji")) { found.push("practice"); break; } if (!(await p.$("#nextQ"))) break; await p.click("#nextQ"); }
    await k.c.close(); eq([found, opened], [["card", "word", "practice"], true]); eq(k.errs, []);
  });
  await test("Unterbausteine: 語 → 吾 antippen zeigt 五 und 口; 五 hebt 4 Striche hervor; erneut tippen geht eine Ebene zurück", async () => {
    const k = await kanjiPage(); const p = k.p;
    await p.evaluate(() => { const b = document.createElement("button"); b.dataset.kanji = "語"; document.body.appendChild(b); b.click(); b.remove(); });
    await p.click("#kpart-1"); const subs = await p.$$eval("#kSub .kel", e => e.map(x => x.textContent));
    await p.click("#kpart-1-0");
    const r = [await p.$$eval(".ksvg path.on", e => e.length), await p.getAttribute("#kpart-1", "aria-pressed"), (await p.textContent("#kCrumbs")).replace(/\s/g, "")];
    await p.click("#kpart-1-0"); const back = [await p.getAttribute("#kpart-1", "aria-pressed"), !!(await p.$("#kSub"))];
    await k.c.close(); eq([subs, r, back], [["五", "口"], [4, "true", "語›吾›五"], ["true", true]]); eq(k.errs, []);
  });
  await test("Einzelstriche (z. B. 鳥) sind beschriftet und als eigener Teil wählbar; Strichfolge spielt alle Striche nacheinander ab", async () => {
    const k = await kanjiPage(); const p = k.p;
    await p.evaluate(() => { const b = document.createElement("button"); b.dataset.kanji = "鳥"; document.body.appendChild(b); b.click(); b.remove(); });
    const name = await p.textContent("#kpart-x .kpn"), note = await p.textContent("#kpart-0 .knote");
    await p.click("#kpart-x"); const on = await p.$$eval(".ksvg path.on", e => e.length), info = await p.textContent("#kInfo");
    await p.click("#kPlay"); const play = await p.$eval(".ksvg", s => [s.classList.contains("play"), s.querySelectorAll("path[pathLength]").length, s.querySelectorAll("path").length]);
    await k.c.close(); eq([on, play[0], play[1] === play[2]], [7, true, true]); assert(/Kopf/.test(name) && /Kopf/.test(info) && /kein Feuer/.test(note), name + " | " + note); eq(k.errs, []);
  });
  await test("N1-Kanji-Tab zeigt zusätzlich die 314 weiteren Jōyō-Kanji; ihr Fenster nennt „in keinem Wort der Liste“", async () => {
    const k = await kanjiPage(); const p = k.p;
    await p.click("#step-n1"); await p.click("#tab-kanji");
    const n = await p.$$eval("#kgridX .kcell", e => e.length), n5 = await p.evaluate(() => { document.querySelector("#step-n5").click(); document.querySelector("#tab-kanji").click(); return !!document.querySelector("#kgridX"); });
    await p.click("#step-n1"); await p.click("#tab-kanji"); await p.click('#kgridX [data-kanji="亀"]');
    const t = await p.textContent("#kStrokes"), words = !!(await p.$(".kwords"));
    await k.c.close(); eq([n, n5, /keinem Wort/.test(t), words], [314, false, true, false]); eq(k.errs, []);
  });
  await test("Lesungen stehen in voller Breite unter dem Bild, jede mit eigenem Lautsprecher", async () => {
    const k = await kanjiPage(); const p = k.p;
    await p.evaluate(() => { const b = document.createElement("button"); b.dataset.kanji = "新"; document.body.appendChild(b); b.click(); b.remove(); });
    const r = await p.evaluate(() => { const on = document.getElementById("kOn"), kun = document.getElementById("kKun"), sheet = document.querySelector(".ksheet");
      return [!!document.getElementById("sayOn"), !!document.getElementById("sayKun"), kun.getBoundingClientRect().width > sheet.clientWidth * 0.7, document.querySelector(".kmeta").contains(on), kun.textContent.includes("-")]; });
    await k.c.close(); eq(r, [true, true, true, false, false]); eq(k.errs, []);
  });
  await test("Auswahl eines Bausteins weiter unten springt nicht nach oben (Scroll-Position bleibt)", async () => {
    const k = await kanjiPage(); const p = k.p;
    await p.evaluate(() => { const b = document.createElement("button"); b.dataset.kanji = "器"; document.body.appendChild(b); b.click(); b.remove(); });
    await p.$eval(".ksheet", s => { s.scrollTop = 260; }); const before = await p.$eval(".ksheet", s => s.scrollTop);
    await p.click("#kpart-3"); const after = await p.$eval(".ksheet", s => s.scrollTop);
    await k.c.close(); assert(before > 100, "vorher " + before); eq(after, before); eq(k.errs, []);
  });
  await test("Tastatur: Kanji-Fenster fängt den Fokus, Esc gibt ihn an den Auslöser zurück", async () => {
    const k = await kanjiPage(); const p = k.p;
    await p.click("#tab-kanji"); await p.focus('#kgrid [data-kanji="休"]'); await p.keyboard.press("Enter");
    const f1 = await p.evaluate(() => document.activeElement.id);
    await p.keyboard.press("Shift+Tab"); const inSheet = await p.evaluate(() => document.getElementById("kanjiSheet").contains(document.activeElement));
    await p.keyboard.press("Escape"); const f2 = await p.evaluate(() => document.activeElement.dataset.kanji);
    await k.c.close(); eq([f1, inSheet, f2], ["kanjiClose", true, "休"]); eq(k.errs, []);
  });
  await test("Kanji-Fenster auf 390 px mit breiter Schrift: lange deutsche Wörter (z. B. „zusammenarbeiten“) brechen um statt überzustehen", async () => {
    const k = await kanjiPage(); const p = k.p; const over = [];
    await p.addStyleTag({ content: "body * { letter-spacing: .15em !important; }" }); // breitere Laufweite – wie eine breitere Schrift auf anderen Geräten
    const longest = await p.evaluate(() => { const K = window.NihongoStufen.KDATA.K; // Kanji mit den längsten Einzelwörtern in der Bedeutung
      return Object.keys(K).map(c => [c, Math.max(...K[c][0].split(/[\s,()]+/).map(w => w.length))]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]).concat(["協"]); });
    for (const ch of longest) {
      await p.evaluate(c => { const b = document.createElement("button"); b.dataset.kanji = c; document.body.appendChild(b); b.click(); b.remove(); }, ch);
      for (const id of [null, "kpart-0"]) { if (id && await p.$("#" + id)) await p.click("#" + id);
        if (await p.$eval(".ksheet", e => e.scrollWidth > e.clientWidth + 1)) over.push(ch + (id ? "+Teil" : "")); }
      await p.click("#kanjiClose");
    }
    await k.c.close(); eq(over, []); eq(k.errs, []);
  });
  await test("Kanji-Ansicht auf 390 px: kein horizontales Scrollen (Grundzeichen und Zeichen mit vielen Teilen)", async () => {
    const k = await kanjiPage(); const p = k.p; const over = [];
    await p.click("#tab-kanji"); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) over.push("grid");
    for (const ch of ["人", "酒", "語", "鬱", "満", "響", "鳥", "金", "璽", "鶴"]) {
      await p.evaluate(c => { const b = document.createElement("button"); b.dataset.kanji = c; b.id = "tmpK"; document.body.appendChild(b); b.click(); b.remove(); }, ch);
      const parts = await p.$$("#kParts .kpart"); if (parts.length) await parts[0].click();
      if (await p.$eval(".ksheet", e => e.scrollWidth > e.clientWidth + 1)) over.push(ch);
      await p.click("#kanjiClose");
    }
    await k.c.close(); eq(over, []); eq(k.errs, []);
  });

  results.push("E2E: Korrekturen aus dem Audit");
  await test("Lädt nichts von fremden Servern (keine Google-Schriften) – alle Anfragen bleiben lokal", async () => {
    const c = await browser.newContext(); const p = await c.newPage(); const ext = [];
    const own = /^https?:/.test(URL) ? new globalThis.URL(URL).origin : null; // die eigene Adresse zählt als lokal
    p.on("request", r => { if (!/^(file|data|blob):/.test(r.url()) && !(own && r.url().startsWith(own))) ext.push(r.url()); });
    await p.goto(URL); await p.waitForLoadState("networkidle");
    await c.close(); eq(ext, []);
  });
  await test("Speichern vom Browser blockiert: ein Hinweis erscheint (einmal), statt dass der Fortschritt still verloren geht", async () => {
    const c = await browser.newContext(); const p = await c.newPage(); const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { Storage.prototype.setItem = function () { throw new DOMException("blockiert", "SecurityError"); }; });
    await p.goto(URL); await p.click("#step-n5");
    const shown = [await p.isVisible("#storeMsg"), await p.textContent("#storeMsg")];
    await p.click("#storeMsgClose"); await p.click("#step-kana");
    const again = await p.isVisible("#storeMsg");
    await c.close(); eq([shown[0], /nicht gespeichert/.test(shown[1]), again, errs], [true, true, false, []]);
  });
  const SAVED = { progress: { unlocked: 3, passed: { kana: true, n5: true, n4: true }, best: { n4: 92 }, words: { "n5-30194407": 3, "n5-893eb5d3": 1 } }, script: "romaji", level: "n4" };
  await test("Fortschritt als Datei sichern und in einem frischen Browser laden: Stufen, Bestwerte und Lernkartei sind wieder da", async () => {
    const ca = await browser.newContext({ acceptDownloads: true }); const pa = await ca.newPage();
    await pa.addInitScript(d => localStorage.setItem("nihongo-stufen-v1", JSON.stringify(d)), SAVED);
    await pa.goto(URL); await pa.click("#backupBtn");
    const [dl] = await Promise.all([pa.waitForEvent("download"), pa.click("#backupSave")]);
    const name = dl.suggestedFilename(), file = path.join(require("os").tmpdir(), "nihongo-test-" + Date.now() + ".json");
    await dl.saveAs(file); await ca.close();
    const cb = await browser.newContext(); const pb = await cb.newPage(); const errs = [];
    pb.on("pageerror", e => errs.push(e.message));
    await pb.goto(URL); await pb.click("#backupBtn"); await pb.setInputFiles("#backupFile", file);
    await pb.waitForSelector("#backupMsg:has-text('geladen')");
    const r = [await pb.getAttribute("#step-n4", "data-state"), await pb.getAttribute("#step-n3", "data-state"), await pb.getAttribute("#step-n2", "data-state"),
      (await pb.textContent("#step-n4")).includes("92 %"), await pb.evaluate(() => window.NihongoStufen._state().progress.words)];
    const reload = await (async () => { await pb.reload(); return pb.getAttribute("#step-n3", "data-state"); })();
    await cb.close();
    eq([/\.json$/.test(name), r, reload, errs], [true, ["passed", "open", "locked", true, { "n5-30194407": 3, "n5-893eb5d3": 1 }], "open", []]);
  });
  await test("Im Claude-Fenster (dort sind normale Downloads gesperrt) speichert „Als Datei speichern“ über die Download-Fähigkeit des Fensters", async () => {
    const c = await browser.newContext(); const p = await c.newPage();
    await p.addInitScript(d => { // Stellvertreter für das Claude-Fenster: nur die Speicher-Fähigkeit, wie die Plattform sie anbietet
      localStorage.setItem("nihongo-stufen-v1", JSON.stringify(d));
      window.claude = { use: name => Promise.resolve(name === "downloads" ? { save: req => { window.__saved = req; return Promise.resolve({ status: "saved" }); } } : null) };
    }, SAVED);
    await p.goto(URL); await p.click("#backupBtn"); await p.click("#backupSave");
    await p.waitForFunction(() => window.__saved);
    const r = await p.evaluate(() => [window.__saved.filename, JSON.parse(window.__saved.data).progress.unlocked, document.getElementById("backupMsg").textContent]);
    await c.close(); eq([/^nihongo-fortschritt-.*\.json$/.test(r[0]), r[1], /gespeichert/.test(r[2])], [true, 3, true]);
  });
  await test("„Code kopieren“ und sofort „Schließen“: die späte Rückmeldung führt zu keinem Fehler", async () => {
    const c = await browser.newContext(); const p = await c.newPage(); const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { try { Object.defineProperty(navigator, "clipboard", { value: { writeText: () => new Promise(r => setTimeout(r, 100)) } }); } catch (e) {} });
    await p.goto(URL); await p.click("#backupBtn"); await p.click("#backupCopy"); await p.click("#backupClose");
    await p.waitForTimeout(300);
    await c.close(); eq(errs, []);
  });
  await test("Fortschritt per Code: kaputter Code ändert nichts und sagt es; gültiger Code wird übernommen", async () => {
    const c = await browser.newContext(); const p = await c.newPage();
    await p.goto(URL); await p.click("#backupBtn");
    await p.fill("#backupCode", "kaputt{"); await p.click("#backupApply");
    const bad = [await p.textContent("#backupMsg"), await p.getAttribute("#step-n5", "data-state")];
    await p.fill("#backupCode", JSON.stringify({ app: "nihongo-stufen", v: 1, progress: SAVED.progress })); await p.click("#backupApply");
    const good = [await p.textContent("#backupMsg"), await p.getAttribute("#step-n3", "data-state")];
    await c.close(); assert(/nicht lesen/.test(bad[0]), bad[0]); eq([bad[1], /geladen/.test(good[0]), good[1]], ["locked", true, "open"]);
  });
  await test("Bestes Testergebnis von 0 % wird angezeigt (nicht verschluckt)", async () => {
    const c = await browser.newContext(); const p = await c.newPage();
    await p.addInitScript(() => localStorage.setItem("nihongo-stufen-v1", JSON.stringify({ progress: { unlocked: 1, passed: {}, best: { n5: 0 }, words: {} }, script: "kanji", level: "n5" })));
    await p.goto(URL); await p.click("#tab-test"); const t = await p.textContent("#panel");
    await c.close(); assert(/Bestes Testergebnis: 0 %/.test(t), t.slice(0, 300));
  });

  results.push("E2E: Laden-Team (Motivator)");
  async function teamPage(init, clockTime) {
    const c = await browser.newContext({ viewport: { width: 390, height: 800 } }); const p = await c.newPage(); const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    if (clockTime) await p.clock.setFixedTime(new Date(clockTime));
    await p.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = u => setTimeout(() => u.onstart && u.onstart(), 0); }); // Ton „startet“ sofort
    if (init) await p.addInitScript(d => { if (!sessionStorage.getItem("i")) { sessionStorage.setItem("i", 1); localStorage.setItem("nihongo-stufen-v1", JSON.stringify(d)); } }, init);
    await p.goto(URL); return { c, p, errs };
  }
  const team = p => p.evaluate(() => { const t = document.getElementById("team"); return { who: t.dataset.who, mood: t.dataset.mood, text: (document.getElementById("teamText") || {}).textContent || "", label: (t.querySelector("svg") || { getAttribute: () => "" }).getAttribute("aria-label") }; });
  await test("Sechs Figuren reihum: „Nächster Tipp“ zeigt Hana, Neji, Mochi, Tetsu, Oto und Kuro je einmal, jede mit eigenem Tipp und eigenem Bild", async () => {
    const k = await teamPage(); const seen = [];
    for (let i = 0; i < 6; i++) { await k.p.click("#teamNext"); seen.push(await team(k.p)); }
    const over = await k.p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    await k.c.close();
    eq(seen.map(x => x.who).sort(), ["hana", "kuro", "mochi", "neji", "oto", "tetsu"]); eq(seen.map(x => x.label), seen.map(x => x.who.charAt(0).toUpperCase() + x.who.slice(1)));
    eq(new Set(seen.map(x => x.text)).size, 6); assert(seen.every(x => x.text.length > 20), JSON.stringify(seen)); eq([over, k.errs], [false, []]);
  });
  await test("Lerntage: gestern geübt, 4 Tage in Folge → Mochi nennt die Serie; eine Antwort heute macht Tag 5 daraus", async () => {
    const k = await teamPage({ progress: { unlocked: 1, passed: { kana: true }, best: {}, words: {}, days: { last: "2026-11-28", streak: 4 } }, script: "kanji", level: "n5" }, "2026-11-29T10:00:00");
    const start = await team(k.p);
    await k.p.click("#tab-words"); await k.p.click("#startWords"); await k.p.click("#wordReveal"); await k.p.click("#wordYes");
    const days = await k.p.evaluate(() => window.NihongoStufen._state().progress.days);
    await k.c.close(); eq([start.who, /4 Tage in Folge/.test(start.text), days], ["mochi", true, { last: "2026-11-29", streak: 5 }]);
  });
  await test("Lücke in der Serie (zuletzt vor 3 Tagen): kein „in Folge“, die Serie beginnt mit der nächsten Antwort wieder bei 1", async () => {
    const k = await teamPage({ progress: { unlocked: 1, passed: { kana: true }, best: {}, words: {}, days: { last: "2026-11-26", streak: 9 } }, script: "kanji", level: "n5" }, "2026-11-29T10:00:00");
    const start = await team(k.p);
    await k.p.click("#tab-practice"); await k.p.click("#startQuiz"); await k.p.click("#choice-0");
    const days = await k.p.evaluate(() => window.NihongoStufen._state().progress.days);
    await k.c.close(); eq([/in Folge/.test(start.text), days], [false, { last: "2026-11-29", streak: 1 }]);
  });
  await test("Test bestanden → Mochi jubelt mit Prozentzahl; nicht bestanden → Mochi tröstet und zeigt auf „Zum Wiederholen“", async () => {
    const k = await teamPage(); const p = k.p;
    const run = async (right) => { for (let i = 0; i < 12; i++) { const ix = await p.evaluate(r => { const q = window.NihongoStufen._state().quiz, c = q.qs[q.i].choices; return c.findIndex(x => x.correct === r); }, right); await p.click("#choice-" + ix); } return team(p); };
    await p.click("#tab-test"); await p.click("#startQuiz"); const win = await run(true);
    await p.click("#step-kana"); await p.click("#tab-test"); await p.click("#startQuiz"); const lose = await run(false);
    await k.c.close();
    eq([win.who, win.mood, /100 %/.test(win.text)], ["mochi", "cheer", true]); eq([lose.who, lose.mood, /Zum Wiederholen/.test(lose.text)], ["mochi", "soft", true]); eq(k.errs, []);
  });
  await test("Wörter-Runde geschafft → Hana meldet sich mit einem Wiederhol-Tipp", async () => {
    const k = await teamPage({ progress: { unlocked: 1, passed: { kana: true }, best: {}, words: {} }, script: "kanji", level: "n5" }); const p = k.p;
    await p.click("#tab-words"); await p.click("#startWords");
    for (let i = 0; i < 8; i++) { await p.click("#wordReveal"); await p.click("#wordYes"); }
    const t = await team(p); const done = !!(await p.$("#wordResult"));
    await k.c.close(); eq([done, t.who], [true, "hana"]); assert(/morgen/.test(t.text), t.text);
  });
  await test("Gesperrte Stufe angetippt → Neji erklärt den Einstufungstest; erstes Kanji-Fenster → Hana gibt einen Baustein-Tipp", async () => {
    const k = await teamPage(); const p = k.p;
    await p.click("#step-n3"); const locked = await team(p);
    await p.click("#tab-kanji"); await p.click("#kgrid .kcell"); await p.click("#kanjiClose"); const kan = await team(p);
    await k.c.close(); eq([locked.who, /Einstufungstest/.test(locked.text), kan.who, /Baustein/.test(kan.text)], ["neji", true, "hana", true]); eq(k.errs, []);
  });
  await test("Kuro bringt beim Öffnen einer Stufe das Wort des Tages aus genau dieser Stufe – am selben Tag immer dasselbe, mit Lautsprecher", async () => {
    const init = { progress: { unlocked: 2, passed: { kana: true, n5: true }, best: {}, words: {} }, script: "kanji", level: "kana" };
    const k = await teamPage(init, "2026-11-29T10:00:00"); const p = k.p;
    await p.click("#step-n4"); const t1 = await team(p);
    const inLevel = await p.evaluate(txt => window.NihongoStufen.LEVELS[2].words.some(w => txt.includes(w.kanji) && txt.includes(w.de)), t1.text);
    const say = await p.getAttribute("#teamSay", "data-say");
    await p.click("#teamSay"); const afterSay = await team(p); // eigener Lautsprecher: Kuro bleibt stehen
    await p.reload(); await p.click("#step-n4"); const t2 = await team(p);
    await k.c.close();
    eq([t1.who, /Wort des Tages/.test(t1.text), inLevel, !!say, afterSay.who, t2.text === t1.text], ["kuro", true, true, true, "kuro", true]); eq(k.errs, []);
  });
  await test("Erster Lautsprecher-Tipp → Oto gibt einen Aussprache-Tipp; danach übernimmt Oto nicht bei jedem Antippen", async () => {
    const k = await teamPage(); const p = k.p;
    await p.click("#sayCard"); const first = await team(p);
    await p.click("#teamNext"); const next = await team(p); await p.click("#sayCard"); const again = await team(p);
    await k.c.close(); eq([first.who, next.who, again.who], ["oto", "kuro", "kuro"]); assert(first.text.length > 30, first.text); eq(k.errs, []);
  });
  await test("Ausblenden bleibt nach dem Neuladen; „Laden-Team aufwecken“ holt es zurück", async () => {
    const k = await teamPage(); const p = k.p;
    await p.click("#teamHide"); await p.reload();
    const hidden = [!!(await p.$("#teamText")), await p.isVisible("#teamWake")];
    await p.click("#teamWake"); const back = await p.isVisible("#teamText");
    await k.c.close(); eq([hidden, back], [[false, true], true]);
  });

  results.push("E2E: Nachzeichnen");
  async function tracePage(init) {
    const c = await browser.newContext({ viewport: { width: 390, height: 800 } }); const p = await c.newPage(); const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(d => { if (!sessionStorage.getItem("i")) { sessionStorage.setItem("i", 1); localStorage.setItem("nihongo-stufen-v1", JSON.stringify(d)); } },
      init || { progress: { unlocked: 1, passed: { kana: true }, best: {}, words: {} }, script: "kanji", level: "n5" });
    await p.goto(URL); return { c, p, errs };
  }
  const openKanjiTrace = async (p, ch) => { await p.evaluate(c => { const b = document.createElement("button"); b.dataset.kanji = c; document.body.appendChild(b); b.click(); b.remove(); }, ch); await p.click("#kTrace"); };
  // fährt einen Strich mit der Maus nach: Punkte aus dem Pfad, in Bildschirmkoordinaten der Zeichenfläche
  async function drawPath(p, d, o = {}) {
    const pts = await p.evaluate(([d, n]) => window.NihongoStufen.samplePath(d, n).map(q => [q[0], q[1]]), [d, 14]);
    if (o.reverse) pts.reverse();
    const box = await p.$eval("#traceArea", e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const at = q => [box.x + (q[0] + (o.dx || 0)) / 109 * box.w, box.y + (q[1] + (o.dy || 0)) / 109 * box.h];
    await p.mouse.move(...at(pts[0])); await p.mouse.down();
    for (const q of pts.slice(1)) await p.mouse.move(...at(q), { steps: 2 });
    await p.mouse.up();
  }
  const strokesOf = (p, ch) => p.evaluate(c => window.NihongoStufen.KDATA.K[c] ? window.NihongoStufen.KDATA.K[c][4] : window.NihongoStufen.KANA_PATHS[c], ch);
  const traceState = p => p.evaluate(() => { const t = window.NihongoStufen._state().trace; return t && { ci: t.ci, si: t.si, miss: t.miss, done: t.done, guide: t.guide }; });
  await test("休 Strich für Strich nachgefahren: jeder Strich wird erkannt, am Ende „Geschafft“ ohne Fehler, und Hana lobt", async () => {
    const k = await tracePage(); const p = k.p; await openKanjiTrace(p, "休");
    const st = await strokesOf(p, "休"); const prog = [];
    for (const d of st) { await drawPath(p, d); prog.push((await traceState(p)).si); }
    const done = [await p.isVisible("#traceDone"), await p.textContent("#traceDone"), await p.$$eval("#traceArea .tdone", e => e.length)];
    const who = await p.$eval("#team", e => e.dataset.who);
    await k.c.close();
    eq(prog, [1, 2, 3, 4, 5, 6]); eq([done[0], /Geschafft/.test(done[1]), /ohne Fehler/.test(done[1]), done[2], who], [true, true, true, 6, "hana"]); eq(k.errs, []);
  });
  await test("Fehler werden erklärt: falsche Richtung, falsche Stelle (Startpunkt wird gezeigt) und falsche Reihenfolge – der Strich zählt dann nicht", async () => {
    const k = await tracePage(); const p = k.p; await openKanjiTrace(p, "休"); const st = await strokesOf(p, "休");
    await drawPath(p, st[0], { reverse: true }); const m1 = await p.textContent("#traceMsg");
    await drawPath(p, st[0], { dx: 35 }); const m2 = await p.textContent("#traceMsg"); const hint = await p.isVisible("#traceHint");
    await drawPath(p, st[1]); const m3 = await p.textContent("#traceMsg"); const s = await traceState(p);
    await k.c.close();
    assert(/Richtung/.test(m1), m1); assert(/beginnt/.test(m2), m2); assert(/zuerst/.test(m3) && /Strich 1/.test(m3), m3); eq([hint, s.si, s.miss], [true, 0, 3]); eq(k.errs, []);
  });
  await test("Aus dem Gedächtnis: keine graue Vorlage; nach zwei Fehlversuchen wird der Strich vorgezeichnet", async () => {
    const k = await tracePage(); const p = k.p; await openKanjiTrace(p, "休"); const st = await strokesOf(p, "休");
    await p.click("#traceGuide"); const guides = await p.$$eval("#traceArea .tguide", e => e.length); const s = await traceState(p);
    await drawPath(p, st[0], { dx: 40 }); const demo1 = !!(await p.$("#traceDemo"));
    await drawPath(p, st[0], { dx: 40 }); const demo2 = !!(await p.$("#traceDemo"));
    await k.c.close(); eq([s.guide, guides, demo1, demo2], [false, 0, false, true]); eq(k.errs, []);
  });
  await test("„Nächstes Kanji“ führt zum nächsten Kanji derselben Stufe; „Zurück“ öffnet wieder das Kanji-Fenster", async () => {
    const k = await tracePage(); const p = k.p; await openKanjiTrace(p, "休");
    for (const d of await strokesOf(p, "休")) await drawPath(p, d);
    const want = await p.evaluate(() => { const K = window.NihongoStufen.KDATA.K, l = Object.keys(K).filter(c => K[c][3] === 0); return l[l.indexOf("休") + 1]; });
    await p.click("#traceNext"); const now = await p.textContent("#traceChar");
    await p.click("#traceBack"); const title = await p.textContent("#kTitle");
    await k.c.close(); eq([now, title], [want, want]); eq(k.errs, []);
  });
  await test("Kana von der Zeichen-Karte nachzeichnen: あ mit 3 Strichen; きゃ erst き, dann ゃ", async () => {
    const k = await tracePage({ progress: { unlocked: 0, passed: {}, best: {}, words: {} }, script: "furigana", level: "kana" }); const p = k.p;
    await p.click("#cardTrace"); const c1 = await p.textContent("#traceChar");
    for (const d of await strokesOf(p, "あ")) await drawPath(p, d);
    const done1 = await p.isVisible("#traceDone"); await p.click("#traceBack");
    await p.click("#kg-yoon"); await p.click("#cardTrace"); const c2 = await p.textContent("#traceChar");
    for (const d of await strokesOf(p, "き")) await drawPath(p, d);
    const c3 = await p.textContent("#traceChar");
    for (const d of await strokesOf(p, "ゃ")) await drawPath(p, d);
    const done2 = await p.isVisible("#traceDone");
    await k.c.close(); eq([c1, done1, c2, c3, done2], ["あ", true, "き", "ゃ", true]); eq(k.errs, []);
  });
  await test("Zeichenfläche auf dem Handy: Wischen scrollt nicht (touch-action), kein horizontales Scrollen; „Strich zeigen“ zeichnet vor", async () => {
    const k = await tracePage(); const p = k.p; await openKanjiTrace(p, "語");
    const r = await p.evaluate(() => [getComputedStyle(document.getElementById("traceArea")).touchAction, document.querySelector(".ksheet").scrollWidth > document.querySelector(".ksheet").clientWidth + 1]);
    await p.click("#traceShow"); const demo = !!(await p.$("#traceDemo"));
    await k.c.close(); eq([r[0], r[1], demo], ["none", false, true]); eq(k.errs, []);
  });

  results.push("E2E: Lernpfad");
  const today = (() => { const d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); })();
  async function freshPage(progress, opts) {
    const c = await browser.newContext(opts || {}); const p = await c.newPage(); const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    if (progress) await p.addInitScript(pr => { if (!sessionStorage.getItem("lp")) { sessionStorage.setItem("lp", 1); localStorage.setItem("nihongo-stufen-v1", JSON.stringify({ progress: pr, script: "furigana", level: "kana" })); } }, progress);
    await p.goto(URL); return { c, p, errs };
  }
  await test("Wörter-Runde setzt Fälligkeitsdatum (gewusst → in 3 Tagen, nicht gewusst → morgen)", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-words"); await p.click("#startWords");
    await p.click("#wordReveal"); await p.click("#wordYes"); await p.click("#wordReveal"); await p.click("#wordNo");
    const r = await p.evaluate(() => { const S = window.NihongoStufen._state(); return Object.keys(S.progress.words).map(id => [S.progress.words[id], S.progress.due[id]]).sort(); });
    const N = await p.evaluate(t => [window.NihongoStufen.addDays(t, 1), window.NihongoStufen.addDays(t, 3)], today);
    await c.close(); eq(r, [[0, N[0]], [1, N[1]]].sort()); eq(errs, []);
  });

  async function playLesson(p, wrongFirst) { // Vorstellen durchklicken, dann Fragen beantworten (optional die erste falsch)
    while (await p.$("#lessonNext")) await p.click("#lessonNext");
    let first = true, guard = 0;
    while (!(await p.$("#lessonDone")) && guard++ < 60) {
      const ok = !(first && wrongFirst); first = false;
      const k = await p.evaluate(c => window.NihongoStufen._state().lesson.queue[0].choices.findIndex(x => x.correct === c), ok);
      await p.click("#lchoice-" + k); if (await p.$("#lessonCont")) await p.click("#lessonCont");
    }
  }
  await test("Pfad-Reiter: Lektion 1 offen, Lektion 2 gesperrt, Tagesziel 0 / 30 XP", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path");
    const r = [await p.isEnabled("#lesson-0-0"), await p.isDisabled("#lesson-0-1"), (await p.textContent("#pathXp")).includes("0 / 30")];
    await c.close(); eq(r, [true, true, true]); eq(errs, []);
  });
  await test("Lektion: Vorstellen, falsche Antwort kommt wieder, 7 von 8, Lektion 2 frei, XP und Stand bleiben nach Neuladen", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#lesson-0-0");
    const introFirst = await p.textContent("#lessonIntro");
    await playLesson(p, true);
    const res = await p.textContent("#lessonResult");
    const asked = await p.evaluate(() => window.NihongoStufen._state().lesson.asked);
    await p.click("#lessonDone");
    const a = [await p.isEnabled("#lesson-0-1"), (await p.textContent("#pathXp")).includes("10 / 30")];
    await p.reload(); await p.click("#tab-path");
    const b = [await p.isEnabled("#lesson-0-1"), (await p.textContent("#pathXp")).includes("10 / 30")];
    const boxes = await p.evaluate(() => Object.values(window.NihongoStufen._state().progress.words).sort());
    await c.close();
    eq([introFirst.includes("あ"), res.includes("7 von 8"), asked, a, b, boxes], [true, true, 9, [true, true], [true, true], [0, 1, 1, 1, 1, 1, 1, 1]]); eq(errs, []);
  });
  await test("Lektion in N5 stellt Wörter mit deutscher Bedeutung vor", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#step-n5"); await p.click("#tab-path"); await p.click("#lesson-0-0");
    const de = await p.evaluate(() => window.NihongoStufen._state().lesson.items[0].de);
    const r = (await p.textContent("#lessonIntro")).includes(de);
    await playLesson(p, false); const done = !!(await p.$("#lessonDone"));
    await c.close(); eq([r, done], [true, true]); eq(errs, []);
  });
  await test("Wiederholung: fälliges Wort erscheint, nach richtiger Antwort in 7 Tagen fällig, +5 XP", async () => {
    const yest = await page.evaluate(t => window.NihongoStufen.addDays(t, -1), today);
    const { c, p, errs } = await freshPage({ unlocked: 0, passed: {}, best: {}, words: { "k-0": 1 }, due: { "k-0": yest } });
    await p.click("#tab-path");
    const label = await p.textContent("#pathDue");
    await p.click("#pathReview"); await playLesson(p, false); await p.click("#lessonDone");
    const r = await p.evaluate(() => { const S = window.NihongoStufen._state(); return [S.progress.words["k-0"], S.progress.due["k-0"], S.progress.xp.today]; });
    const in7 = await p.evaluate(t => window.NihongoStufen.addDays(t, 7), today);
    const after = await p.$("#pathReview");
    await c.close(); eq([label.includes("1 Wort fällig"), r, after], [true, [2, in7, 5], null]); eq(errs, []);
  });
  await test("Tagesziel wählen wird gespeichert", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#pathGoal-10"); await p.reload(); await p.click("#tab-path");
    const r = [(await p.textContent("#pathXp")).includes("0 / 10"), await p.getAttribute("#pathGoal-10", "aria-pressed")];
    await c.close(); eq(r, [true, "true"]); eq(errs, []);
  });
  await test("Reiter- oder Stufenwechsel während der Lektion verwirft sie", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#lesson-0-0"); await p.click("#tab-words"); await p.click("#tab-path");
    const a = await p.evaluate(() => window.NihongoStufen._state().lesson);
    await p.click("#lesson-0-0"); await p.click("#step-n5"); await p.click("#step-kana"); await p.click("#tab-path");
    const b = await p.evaluate(() => window.NihongoStufen._state().lesson);
    await p.click("#lesson-0-0"); await p.click("#lessonQuit");
    const d = [await p.evaluate(() => window.NihongoStufen._state().lesson), await p.evaluate(() => window.NihongoStufen._state().progress.path)];
    await c.close(); eq([a, b, d], [null, null, [null, {}]]); eq(errs, []);
  });
  await test("Ab 20 fälligen Wörtern fragt Hana vor einer neuen Lektion – beides geht", async () => {
    const yest = await page.evaluate(t => window.NihongoStufen.addDays(t, -1), today);
    const words = {}, due = {}; for (let i = 0; i < 20; i++) { words["k-" + (i + 40)] = 1; due["k-" + (i + 40)] = yest; }
    const { c, p, errs } = await freshPage({ unlocked: 0, passed: {}, best: {}, words, due });
    await p.click("#tab-path"); await p.click("#lesson-0-0");
    const a = [!!(await p.$("#nagReview")), !!(await p.$("#nagGo"))];
    await p.click("#nagGo"); const b = !!(await p.$("#lessonNext"));
    await p.click("#lessonQuit"); await p.click("#lesson-0-0"); await p.click("#nagReview");
    const k = await p.evaluate(() => window.NihongoStufen._state().lesson.kind);
    await c.close(); eq([a, b, k], [[true, true], true, "review"]); eq(errs, []);
  });
  await test("Handy-Breite (390 px): Pfad und Lektion ohne horizontales Scrollen", async () => {
    const { c, p, errs } = await freshPage(null, { viewport: { width: 390, height: 800 } });
    const over = [];
    for (const lv of ["kana", "n1"]) {
      await p.click("#step-" + lv); await p.click("#tab-path");
      if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) over.push(lv + "/pfad");
      if (await p.$eval(".tabs", e => e.scrollWidth > e.clientWidth)) over.push(lv + " Reiterleiste");
      await p.click("#lesson-0-0"); if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) over.push(lv + "/vorstellen");
      while (await p.$("#lessonNext")) await p.click("#lessonNext");
      if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) over.push(lv + "/frage");
      await p.click("#lessonQuit");
    }
    await c.close(); eq(over, []); eq(errs, []);
  });

  await test("Kleines Handy (360 px): alle Reiter passen in die Leiste", async () => {
    const { c, p, errs } = await freshPage(null, { viewport: { width: 360, height: 740 } });
    await p.click("#step-n1"); const r = await p.$eval(".tabs", e => e.scrollWidth <= e.clientWidth);
    await c.close(); eq(r, true); eq(errs, []);
  });

  await test("Zahlen-Text (Fragezähler, XP) ist lesbar groß, nicht in Strichnummer-Größe", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); const a = await p.$eval("#pathXp", e => parseFloat(getComputedStyle(e).fontSize));
    await p.click("#tab-practice"); await p.click("#startQuiz"); const b = await p.$eval(".q .muted.tnum", e => parseFloat(getComputedStyle(e).fontSize));
    await c.close(); eq([a >= 12, b >= 12], [true, true]); eq(errs, []);
  });

  async function answerAll(p, ok) { let g = 0; while (!(await p.$("#lessonDone")) && g++ < 20) { const k = await p.evaluate(c => window.NihongoStufen._state().lesson.queue[0].choices.findIndex(x => x.correct === c), ok); await p.click("#lchoice-" + k); } }
  await test("Einheiten-Test bestanden: Stempel 合格, +20 XP, nächste Einheit offen", async () => {
    const { c, p, errs } = await freshPage({ unlocked: 0, passed: {}, best: {}, words: {}, path: { kana: { l: 4, u: 0 } } });
    await p.click("#tab-path"); await p.click("#unitTest-0");
    const fb = await p.evaluate(() => !!document.querySelector(".feedback")); await p.click("#lchoice-0"); const fb2 = await p.evaluate(() => !!document.querySelector(".feedback"));
    await answerAll(p, true);
    const res = await p.textContent("#lessonResult"); await p.click("#lessonDone");
    const r = [fb, fb2, res.includes("合格") && !res.includes("不合格"), await p.isEnabled("#lesson-1-0"), (await p.textContent("#pathXp")).includes("20 / 30")];
    await c.close(); eq(r, [false, false, true, true, true]); eq(errs, []);
  });
  await test("Einheiten-Test nicht bestanden: 不合格, nächste Einheit bleibt gesperrt", async () => {
    const { c, p, errs } = await freshPage({ unlocked: 0, passed: {}, best: {}, words: {}, path: { kana: { l: 4, u: 0 } } });
    await p.click("#tab-path"); await p.click("#unitTest-0"); await answerAll(p, false);
    const res = await p.textContent("#lessonResult"); await p.click("#lessonDone");
    const r = [res.includes("不合格"), await p.$("#lesson-1-0"), await p.evaluate(() => window.NihongoStufen._state().progress.path.kana)];
    await c.close(); eq(r, [true, null, { l: 4, u: 0 }]); eq(errs, []);
  });
  await test("Letzter Einheiten-Test bestanden: ganze Stufe bestanden, nächste Stufe offen", async () => {
    const n = await page.evaluate(() => window.NihongoStufen.pathUnits("kana").length), ls = await page.evaluate(() => window.NihongoStufen.pathUnits("kana").flatMap(u => u.lessons).length);
    const { c, p, errs } = await freshPage({ unlocked: 0, passed: {}, best: {}, words: {}, path: { kana: { l: ls, u: n - 1 } } });
    await p.click("#tab-path"); await p.click("#unitTest-" + (n - 1)); await answerAll(p, true);
    const res = await p.textContent("#lessonResult"); await p.click("#lessonDone");
    const r = [res.includes("ganze Stufe"), await p.getAttribute("#step-kana", "data-state"), await p.getAttribute("#step-n5", "data-state")];
    await c.close(); eq(r, [true, "passed", "open"]); eq(errs, []);
  });

  await test("Abbrechen verwirft die Lektion: keine Fächer, keine Termine, Vorstellen beginnt neu", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#lesson-0-0");
    while (await p.$("#lessonNext")) await p.click("#lessonNext");
    for (let i = 0; i < 3; i++) { await p.click("#lchoice-0"); if (await p.$("#lessonCont")) await p.click("#lessonCont"); }
    await p.click("#lessonQuit"); await p.reload(); await p.click("#tab-path");
    const r = await p.evaluate(() => { const S = window.NihongoStufen._state(); return [Object.keys(S.progress.words).length, Object.keys(S.progress.due).length]; });
    await p.click("#lesson-0-0"); let n = 0; while (await p.$("#lessonNext")) { n++; await p.click("#lessonNext"); }
    await c.close(); eq([r, n], [[0, 0], 8]); eq(errs, []);
  });
  await test("Kurze letzte Einheit: Einheiten-Test nennt die echte Fragenzahl", async () => {
    const n = await page.evaluate(() => { const u = window.NihongoStufen.pathUnits("n5"); return [u.length, u[u.length - 1].lessons.flat().length]; });
    const ls = await page.evaluate(() => window.NihongoStufen.pathUnits("n5").flatMap(u => u.lessons).length);
    const { c, p, errs } = await freshPage({ unlocked: 1, passed: { kana: true }, best: {}, words: {}, path: { n5: { l: ls, u: n[0] - 1 } } });
    await p.click("#step-n5"); await p.click("#tab-path");
    const row = await p.$eval("#unitTest-" + (n[0] - 1), b => b.closest("li").textContent);
    await c.close(); eq([row.includes(Math.min(12, n[1]) + " Fragen"), row.includes("12 Fragen") === (n[1] >= 12)], [true, true]); eq(errs, []);
  });
  await test("Nach der Lektion sagt Hana richtig, wann die Wörter wiederkommen", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#lesson-0-0"); await playLesson(p, true);
    const t = await p.textContent("#teamText");
    await c.close(); eq([t.includes("in 3 Tagen"), t.includes("morgen")], [true, true]); eq(errs, []);
  });

  results.push("E2E: Geschichte");
  async function playScene(p, wrongFirst) { // Szene durchklicken; Antworten aus den Szenen-Daten
    let wrongDone = !wrongFirst, guard = 0, sawWrong = false;
    while (!(await p.$("#sceneDone")) && guard++ < 80) {
      if (await p.$("#sceneNext")) { await p.click("#sceneNext"); continue; }
      const st = await p.evaluate(() => { const S = window.NihongoStufen._state(), sc = S.scene; return window.NihongoStufen.SCENES[sc.key].steps[sc.i]; });
      if (!wrongDone) { await p.click('[data-sc="' + (st.right === 0 ? 1 : 0) + '"]'); wrongDone = true; sawWrong = (await p.textContent("#sceneMsg")).length > 5; continue; }
      await p.click('[data-sc="' + st.right + '"]');
    }
    return sawWrong;
  }
  await test("Alter N5-Spielstand: Einheiten 1–5 bleiben 合格, Lektionen erledigt, Einheit 6 offen", async () => {
    const { c, p, errs } = await freshPage({ unlocked: 1, passed: { kana: true }, best: {}, words: {}, path: { n5: { l: 20, u: 5 } } });
    await p.click("#step-n5"); await p.click("#tab-path"); await p.click("#pathMoreBefore");
    const r = await p.evaluate(() => [[...document.querySelectorAll(".unit")].slice(0, 6).map(u => u.dataset.ustate), document.getElementById("lesson-4-3").textContent, document.getElementById("lesson-5-0").textContent]);
    await c.close(); eq(r, [["passed", "passed", "passed", "passed", "passed", "current"], "Nochmal", "Start"]); eq(errs, []);
  });
  await test("Wer spricht, steht als Papierfigur in der Kulisse und wechselt mit dem Sprecher", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#scene-0");
    const who = () => p.evaluate(() => { const a = document.querySelector(".sart .sactor svg, .sart .sactor text"); return a ? a.outerHTML.length : 0; });
    const first = await who(); const seen = new Set([first]); let g = 0;
    while (!(await p.$("#sceneDone")) && g++ < 40) { if (await p.$("#sceneNext")) await p.click("#sceneNext"); else { const st = await p.evaluate(() => { const sc = window.NihongoStufen._state().scene; return window.NihongoStufen.SCENES[sc.key].steps[sc.i]; }); await p.click('[data-sc="' + st.right + '"]'); } if (!(await p.$("#sceneDone"))) seen.add(await who()); }
    await c.close(); eq([first > 0, seen.size > 1, seen.has(0)], [true, true, false]); eq(errs, []);
  });
  await test("Kulisse bleibt beim Weiterlesen oben im Bild (Handy)", async () => {
    const { c, p, errs } = await freshPage();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click("#tab-path"); await p.click("#scene-0");
    for (let k = 0; k < 8 && !(await p.$("#sceneDone")); k++) { if (await p.$("#sceneNext")) await p.click("#sceneNext"); else { const st = await p.evaluate(() => { const sc = window.NihongoStufen._state().scene; return window.NihongoStufen.SCENES[sc.key].steps[sc.i]; }); await p.click('[data-sc="' + st.right + '"]'); } }
    const r = await p.evaluate(() => [scrollY > 300, document.querySelector(".sart").getBoundingClientRect().top]);
    await c.close(); eq([r[0], r[1] >= 0 && r[1] < 20], [true, true]); eq(errs, []);
  });
  await test("Lese-Fragen in Kana-Szenen zeigen kein Rōmaji unter den Antworten", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#scene-0");
    while (!(await p.$("[data-sc]"))) await p.click("#sceneNext");
    const first = await p.$$eval(".schoices .sro", x => x.length); // Dank an Kuro: mit Rōmaji
    let g = 0; while (g++ < 30) { const st = await p.evaluate(() => { const sc = window.NihongoStufen._state().scene; return window.NihongoStufen.SCENES[sc.key].steps[sc.i]; });
      if (st.read) break; if (await p.$("#sceneNext")) await p.click("#sceneNext"); else await p.click('[data-sc="' + st.right + '"]'); }
    const read = await p.$$eval(".schoices .sro", x => x.length);
    await c.close(); eq([first > 0, read], [true, 0]); eq(errs, []);
  });
  await test("Szene steht vor Lektion 1 und sperrt nichts", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path");
    const r = [await p.isEnabled("#scene-0"), await p.isEnabled("#lesson-0-0"),
      await p.evaluate(() => { const a = document.getElementById("scene-0").closest("li"), b = document.getElementById("lesson-0-0").closest("li"); return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); })];
    await c.close(); eq(r, [true, true, true]); eq(errs, []);
  });
  await test("Szene durchspielen: falsch → Reaktion, Ende +10 XP, Haken bleibt nach Neuladen", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#scene-0");
    const sawWrong = await playScene(p, true);
    const xpEnd = await p.evaluate(() => window.NihongoStufen._state().progress.xp.total);
    await p.click("#sceneDone"); await p.reload(); await p.click("#tab-path");
    const r = [sawWrong, xpEnd, await p.getAttribute("#scene-0", "data-sstate"), await p.textContent("#scene-0"), await p.evaluate(() => window.NihongoStufen._state().progress.scenes)];
    await c.close(); eq(r, [true, 10, "done", "Nochmal", { "kana-0": true }]); eq(errs, []);
  });
  await test("Szene zeigt ihre Kulisse als beschriftetes Bild", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#scene-0");
    const r = await p.evaluate(() => { const s = document.querySelector(".sart svg"); return [!!s, s && s.getAttribute("role"), s && s.getAttribute("aria-label").length > 10, s && s.getBoundingClientRect().height > 50]; });
    await c.close(); eq(r, [true, "img", true, true]); eq(errs, []);
  });
  await test("Kulisse klappt als Pop-up auf und läuft nach Antworten weiter statt neu", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#scene-0"); await p.waitForTimeout(700);
    const cards = await p.$$eval(".sart .pcard", g => g.length);
    await p.click('[data-sc="1"]');
    const t = await p.$eval(".sart svg", s => parseFloat(s.style.getPropertyValue("--t")));
    await c.close(); eq([cards >= 6, t >= 0.6], [true, true]); eq(errs, []);
  });
  await test("Abbrechen speichert nichts", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#scene-0"); await p.click("#sceneQuit");
    const r = await p.evaluate(() => { const pr = window.NihongoStufen._state().progress; return [pr.scenes, pr.xp.total, !!document.getElementById("scene-0")]; });
    await c.close(); eq(r, [{}, 0, true]); eq(errs, []);
  });
  async function typedScenePage() { // Test-Szene mit Tippfrage in N5-Einheit 8 einschieben
    const pr = await (async () => { const { c, p } = await freshPage(); const f = await p.evaluate(() => window.NihongoStufen.freshProgress()); await c.close(); return f; })();
    const r = await freshPage(Object.assign(pr, { unlocked: 1, path: { n5: { l: 28, u: 7 } } }));
    await r.p.evaluate(() => { const L = { who: "mochi", ja: "はい。", de: "Ja." }; window.NihongoStufen.SCENES["n5-7"] = { title: "Test", cast: ["mochi"], steps: [L, { ask: "Tippe: 200", type: ["にひゃく", "にひゃくえん"] }, L, L, L, L, L] }; });
    await r.p.click("#step-n5"); await r.p.click("#tab-path"); await r.p.click("#scene-7");
    return r;
  }
  await test("Tippen in Rōmaji wird Hiragana und gilt", async () => {
    const { c, p, errs } = await typedScenePage();
    await p.type("#sceneInput", "nihyaku");
    const v = await p.inputValue("#sceneInput"); await p.click("#sceneSend");
    const r = [v, !!(await p.$("#sceneNext")), await p.evaluate(() => window.NihongoStufen._state().scene.i)];
    await c.close(); eq(r, ["にひゃく", true, 2]); eq(errs, []);
  });
  await test("Zweiter Fehlversuch zeigt die Lösung und Weiter", async () => {
    const { c, p, errs } = await typedScenePage();
    await p.fill("#sceneInput", "sanbyaku"); await p.click("#sceneSend");
    const once = !!(await p.$("#sceneNext"));
    await p.fill("#sceneInput", "sen"); await p.press("#sceneInput", "Enter");
    const r = [once, (await p.textContent("#sceneMsg")).includes("にひゃく"), !!(await p.$("#sceneNext"))];
    await c.close(); eq(r, [false, true, true]); eq(errs, []);
  });
  await test("Rōmaji-Schreibweise zeigt die Szene in Rōmaji", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#script-romaji"); await p.click("#tab-path"); await p.click("#scene-0");
    const t = await p.textContent(".sline .sja");
    await c.close(); eq([/[ぁ-ん]/.test(t), t.includes("konnichiwa")], [false, true]); eq(errs, []);
  });
  await test("Tabwechsel beendet die Szene ohne Speichern", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-path"); await p.click("#scene-0"); await p.click("#tab-learn"); await p.click("#tab-path");
    const r = [!!(await p.$("#scene-0")), await p.evaluate(() => window.NihongoStufen._state().progress.scenes)];
    await c.close(); eq(r, [true, {}]); eq(errs, []);
  });
  await test("Alter Spielstand mit kaputtem scenes-Feld lädt", async () => {
    const { c, p, errs } = await freshPage({ unlocked: 0, passed: {}, best: {}, words: {}, scenes: 5 });
    await p.click("#tab-path");
    const r = await p.evaluate(() => window.NihongoStufen._state().progress.scenes);
    await c.close(); eq(r, {}); eq(errs, []);
  });
  await test("Szene passt auf 360 px", async () => {
    const { c, p, errs } = await freshPage(null, { viewport: { width: 360, height: 740 } });
    await p.click("#tab-path"); await p.click("#scene-0");
    for (let i = 0; i < 3; i++) if (await p.$("#sceneNext")) await p.click("#sceneNext");
    const w = await p.evaluate(() => document.scrollingElement.scrollWidth);
    await c.close(); eq(w <= 360, true); eq(errs, []);
  });

  results.push("E2E: Logo");
  await test("Logo: Tab-Symbol (SVG) und Home-Bildschirm-Symbol (PNG 180 px) sind eingebunden und laden", async () => {
    const r = await ev(async () => {
      const ic = document.querySelector('link[rel="icon"]'), ap = document.querySelector('link[rel="apple-touch-icon"]');
      const load = src => new Promise(res => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res(null); i.src = src; });
      return [ic && ic.type, ic && /^data:image\/svg\+xml/.test(ic.href), !!(ic && await load(ic.href)), ap && await load(ap.href), document.querySelector('meta[name="theme-color"]') !== null];
    });
    eq(r, ["image/svg+xml", true, true, [180, 180], true]);
  });
  await test("Logo im Kopf: dekorativ, Titel bleibt Text, passt auf 360 px", async () => {
    const { c, p, errs } = await freshPage(null, { viewport: { width: 360, height: 740 } });
    const r = await p.evaluate(() => { const l = document.querySelector("header.top .logo"); const h = document.querySelector("header.top h1");
      return [!!l, l && l.getAttribute("aria-hidden"), h.textContent.startsWith("日本語ステップ"), document.documentElement.scrollWidth <= innerWidth, l && l.getBoundingClientRect().width >= 40]; });
    await c.close(); eq(r, [true, "true", true, true, true]); eq(errs, []);
  });

  results.push("E2E: Gestaltung (unslop)");
  await test("Gestaltung: Beschriftungen ohne Großbuchstaben-Sperrung, Schriftstärke höchstens 700", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#card"); await p.click("#tab-path"); await p.click("#lesson-0-0");
    const r = await p.evaluate(() => { const all = [...document.querySelectorAll("body *")];
      return [all.filter(e => getComputedStyle(e).textTransform === "uppercase" && e.textContent.trim()).map(e => e.className || e.tagName).slice(0, 5),
              Math.max(...all.map(e => +getComputedStyle(e).fontWeight))]; });
    await c.close(); eq(r, [[], 700]); eq(errs, []);
  });
  await test("Gestaltung: japanischer Text ist als Japanisch ausgezeichnet (lang=ja)", async () => {
    const { c, p, errs } = await freshPage();
    const chk = () => p.evaluate(() => { const bad = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) { if (!/[\u3040-\u30ff\u4e00-\u9fff]/.test(n.data) || n.parentElement.closest("svg,script,style")) continue;
        const l = n.parentElement.closest("[lang]"); if (!l || !l.lang.startsWith("ja")) bad.push(n.data.trim().slice(0, 12)); } return bad.slice(0, 6); });
    const a = await chk(); await p.click("#step-n5"); await p.click("#tab-words"); const b = await chk();
    await p.click("#tab-practice"); await p.click("#startQuiz"); await p.click("#choice-0"); const d = await chk();
    await c.close(); eq([a, b, d], [[], [], []]); eq(errs, []);
  });
  await test("Gestaltung: keine Textzeichen als Symbole im Pfad und beim Nachzeichnen", async () => {
    const { c, p, errs } = await freshPage({ unlocked: 0, passed: {}, best: {}, words: { "k-0": 1 }, due: { "k-0": "2020-01-01" }, path: { kana: { l: 5, u: 1 } } });
    await p.click("#tab-path"); const a = await p.textContent("#panel"); await p.click("#tab-learn"); const b = await p.textContent("#panel");
    await c.close(); eq([...(a + b)].filter(ch => "✎⟳★●○✓".includes(ch)), []); eq(errs, []);
  });
  await test("Gestaltung: Rückmeldungen der Oberfläche ohne Ausrufezeichen", async () => {
    const { c, p, errs } = await freshPage();
    await p.click("#tab-practice"); await p.click("#startQuiz");
    const k = await p.evaluate(() => { const q = window.NihongoStufen._state().quiz; return q.qs[q.i].choices.findIndex(x => x.correct); });
    await p.click("#choice-" + k); const fb = await p.textContent(".feedback");
    await p.click("#tab-test"); await p.click("#startQuiz"); for (let i = 0; i < 12; i++) { const j = await p.evaluate(() => { const q = window.NihongoStufen._state().quiz; return q.qs[q.i].choices.findIndex(x => x.correct); }); await p.click("#choice-" + j); } const res = await p.textContent("#resultMsg").catch(() => "");
    await c.close(); eq([fb.startsWith("Richtig"), fb.includes("!"), res.includes("!")], [true, false, false]); eq(errs, []);
  });
  await test("Gestaltung: Bedienelemente mit 8-px-Ecken, Schreibweise am Desktop in einer Reihe, Knöpfe neben dem Titel", async () => {
    const { c, p, errs } = await freshPage(null, { viewport: { width: 1280, height: 900 } });
    const r = await p.evaluate(() => { const tops = [...document.querySelectorAll(".scripts button")].map(b => b.offsetTop);
      const h = document.querySelector(".brand").getBoundingClientRect(), a = document.querySelector(".top-actions").getBoundingClientRect();
      return [getComputedStyle(document.querySelector(".scripts button")).borderRadius, getComputedStyle(document.querySelector("#backupBtn")).borderRadius, new Set(tops).size, a.top < h.bottom]; });
    await c.close(); eq(r, ["8px", "8px", 1, true]); eq(errs, []);
  });

  results.push("E2E: Robustheit");
  await test("Unvollständiger Spielstand (ohne passed/best, unlocked außerhalb) führt nicht zum Absturz", async () => {
    const c5 = await browser.newContext(); const p5 = await c5.newPage(); const errs = [];
    p5.on("pageerror", e => errs.push(e.message));
    await p5.addInitScript(() => { if (!sessionStorage.getItem("y")) { sessionStorage.setItem("y", 1); localStorage.setItem("nihongo-stufen-v1", JSON.stringify({ progress: { unlocked: 99 }, script: "kanji", level: "n2" })); } });
    await p5.goto(URL); const st = [await p5.getAttribute("#step-n1", "data-state"), await p5.getAttribute("#step-kana", "data-state")];
    await p5.click("#tab-test"); await p5.click("#startQuiz");
    await c5.close(); eq([st, errs], [["open", "open"], []]);
  });
  await test("Reiterwechsel während des Aufstiegstests bricht den Test ab (kein Nachschlagen)", async () => {
    const k = await kanjiPage(); const p = k.p;
    await p.click("#tab-test"); await p.click("#startQuiz"); await p.click("#choice-0");
    await p.click("#tab-words"); await p.click("#tab-test");
    const r = [!!(await p.$("#startQuiz")), await p.evaluate(() => window.NihongoStufen._state().quiz)];
    await k.c.close(); eq(r, [true, null]); eq(k.errs, []);
  });
  await test("Tastatur: nach „Weiter →“ bleibt der Fokus auf dem Knopf", async () => {
    const k = await kanjiPage(); const p = k.p;
    await p.focus("#nextCard"); await p.keyboard.press("Enter"); await p.keyboard.press("Enter");
    const r = [await p.evaluate(() => document.activeElement.id), await p.evaluate(() => window.NihongoStufen._state().card)];
    await k.c.close(); eq(r, ["nextCard", 2]); eq(k.errs, []);
  });
  await test("Gespeicherte unbekannte Stufe/Schrift → sauberer Start statt Absturz", async () => {
    const c5 = await browser.newContext(); const p5 = await c5.newPage(); const errs = []; p5.on("pageerror", e => errs.push(e.message));
    await p5.addInitScript(() => localStorage.setItem("nihongo-stufen-v1", JSON.stringify({ progress: { unlocked: 0, passed: {}, best: {} }, script: "klingonisch", level: "n9" })));
    await p5.goto(URL); const r = [await p5.getAttribute("#step-kana", "aria-current"), await p5.getAttribute("#script-furigana", "aria-pressed")];
    await c5.close(); eq([r, errs], [["true", "true"], []]);
  });
  await test("Handy-Breite (390 px): kein horizontales Scrollen, in allen Ansichten", async () => {
    const m = await browser.newPage({ viewport: { width: 390, height: 800 } }); await m.goto(URL);
    const over = [];
    for (const lv of ["kana", "n1"]) for (const tab of ["learn", "words", "path", "kanji", "practice", "test"]) {
      await m.click("#step-" + lv); if (!(await m.$("#tab-" + tab))) continue; await m.click("#tab-" + tab); if (await m.$("#startQuiz")) await m.click("#startQuiz"); if (await m.$("#startWords")) { await m.click("#startWords"); await m.click("#wordReveal"); }
      if (await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) over.push(lv + "/" + tab);
      if (await m.$eval(".tabs", e => e.scrollWidth > e.clientWidth)) over.push(lv + "/" + tab + " (Reiterleiste abgeschnitten)");
    }
    await m.close(); eq(over, []);
  });
  await test("Blockierter Speicher (privates Fenster): App läuft trotzdem", async () => {
    const c2 = await browser.newContext(); const p2 = await c2.newPage(); const errs = [];
    p2.on("pageerror", e => errs.push(e.message));
    await p2.addInitScript(() => { Storage.prototype.getItem = () => { throw new Error("blocked"); }; Storage.prototype.setItem = () => { throw new Error("blocked"); }; });
    await p2.goto(URL); await p2.click("#step-kana"); await p2.click("#tab-practice"); await p2.click("#startQuiz"); await p2.click("#choice-0");
    await c2.close(); eq(errs, []);
  });
  await test("Alter Spielstand (ohne Wörter-Fortschritt) wird übernommen", async () => {
    const c4 = await browser.newContext(); const p4 = await c4.newPage();
    await p4.addInitScript(() => { if (!sessionStorage.getItem("x")) { sessionStorage.setItem("x", 1); localStorage.setItem("nihongo-stufen-v1", JSON.stringify({ progress: { unlocked: 1, passed: { kana: true }, best: { kana: 100 } }, script: "kanji", level: "kana" })); } });
    await p4.goto(URL); await p4.click("#tab-words"); await p4.click("#startWords"); await p4.click("#wordReveal"); await p4.click("#wordYes");
    const r = [await p4.getAttribute("#step-n5", "data-state"), await p4.evaluate(() => Object.keys(window.NihongoStufen._state().progress.words).length)];
    await c4.close(); eq(r, ["open", 1]);
  });
  await test("Kaputte gespeicherte Daten führen zu einem sauberen Neustart", async () => {
    const c3 = await browser.newContext(); const p3 = await c3.newPage();
    await p3.addInitScript(() => localStorage.setItem("nihongo-stufen-v1", "{kaputt"));
    await p3.goto(URL); const st = await p3.getAttribute("#step-kana", "data-state"); await c3.close(); eq(st, "open");
  });

  await browser.close();

  console.log(results.join("\n"));
  console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
  process.exit(fail ? 1 : 0);
})();
