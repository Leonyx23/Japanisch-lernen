# Geschichte im Lernpfad – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jede Kana- und N5-Einheit im Lernpfad beginnt mit einer kurzen Alltagsszene in Tokio, in der das Laden-Team spricht und du auf Japanisch antwortest (auswählen oder tippen).

**Architecture:** Szenen sind Daten (`SCENES`, linear, ein Schritt = Zeile oder Frage) mit einem kleinen Abspieler (`S.scene`) im Stil von `S.lesson`. Japanisch steht einmal als `{Kanji|Lesung}`-Markup; reine Funktionen leiten Kanji-, Kana-, Ruby- und Rōmaji-Form ab. N5-Wörter werden über `N5_THEMES` den Szenen-Themen zugeordnet.

**Tech Stack:** Eine Datei `index.html` (ES5, ohne Bibliotheken, offline), Tests `tests/run-tests.js` (Playwright, Chromium vorinstalliert).

**Spec:** `docs/superpowers/specs/2026-12-16-geschichte-design.md`

## Global Constraints

- Alles in `index.html`; ES5 (`var`, `function`, kein Arrow/let/const/Template-Strings) wie der Rest der Datei.
- Szenen nur für Kana (4) und N5 (22) = 26; Schlüssel `"<level>-<unitIdx>"`, z. B. `"kana-0"`, `"n5-21"`.
- Szene sperrt nichts; offen, sobald Lektion 1 der Einheit nicht `locked` ist.
- Fortschritt `progress.scenes = { "n5-0": true }`; Haken und +10 XP (`addXp`) erst am Ende; „Abbrechen“ speichert nichts.
- Szenen-Fragen ändern `progress.words` und `progress.due` nicht.
- Kana-Szenen: kein Kanji, nur Auswahlfragen, Rōmaji unter jeder Zeile und Antwort.
- Getippte Fragen nur in N5-Einheiten ≥ 8 (Index ≥ 7); Eingabe wird live Rōmaji → Hiragana; nach dem 2. Fehlversuch Lösung + „Weiter“.
- Japanisch: kurze です/ます-Sätze, N5-Wortschatz, im Zweifel die gebräuchlichere Form. TESTPLAN vermerkt „nicht muttersprachlich geprüft“.
- Team-Figuren sprechen „!“ wie bisher; Systemschriften; vorhandene Icons (`ico`) und Klassen (`btn`, `info`, `lrow`, `muted`, `jp`).
- Commits enden mit den Co-Authored-By-/Claude-Session-Zeilen; Push nur auf `claude/beautiful-curie-kt9b87`.

## Review Focus

1. Alte Spielstände ohne `scenes` (und mit Müll darin, z. B. `scenes: 5`) laden ohne Fehler → `normalizeProgress` liefert `scenes: {}` (Test in Task 3).
2. Tippen mit Katakana, Leerzeichen, „。“ oder Großbuchstaben (`NIHYAKU`) gilt als richtig (Test in Task 1 + Task 3).
3. Rōmaji-Endung `n` beim Absenden (`nihon` → にほん, nicht にほn) → Absenden wandelt ein Rest-`n` in ん (Test in Task 1).
4. Wechsel zu anderem Tab/Stufe während einer Szene beendet sie ohne Speichern, Rückkehr zeigt den Pfad (Test in Task 3).
5. Neu gruppierter N5-Pfad: bestandene Einheiten (`path.n5 = {l:20,u:5}`) bleiben 合格 und alle Lektionen < 20 `done` (Test in Task 4).

---

### Task 1: Umwandler und Markup (reine Funktionen)

**Files:**
- Modify: `index.html` (neben `toKata`/`toHira`, Export in `window.NihongoStufen`)
- Test: `tests/run-tests.js` (neuer Block `results.push("Unit: Geschichte")` vor „E2E Lernpfad“)

**Interfaces:**
- Produces:
  - `romajiToKana(s: string, final: boolean) -> string` – Hiragana; unverständliche Reste bleiben stehen. `final=true` wandelt ein abschließendes `n` in ん.
  - `kanaToRomaji(kana: string, plain?: boolean) -> string` – mit `plain` ohne Makron-Schritt (zum Prüfen der Tippbarkeit); sonst Hepburn wie die Wortdaten: `おう/おお→ō`, `うう→ū`, sonst buchstabengetreu (`おかあさん→okaasan`, `せんせい→sensei`), `ん` vor Vokal/`y` → `n'`, っ verdoppelt (`っち→tch`), Katakana wie Hiragana, `ー` verlängert den Vokal davor (Makron).
  - `jaParse(ja: string) -> { kanji: string, kana: string, ruby: string }` – `ruby` ist HTML mit `<ruby>Basis<rt>Lesung</rt></ruby>`, übriger Text `esc`-kodiert.
  - `jaShow(ja: string, script: string) -> string` (HTML) – furigana→ruby, kanji→kanji, hiragana→kana, katakana→`toKata(kana)`, romaji→`kanaToRomaji(kana)`; jeweils `esc`.
  - `normAnswer(s: string) -> string` – `toHira`, Kleinbuchstaben, `romajiToKana(…, true)`, entfernt Leerzeichen und `。、！？!?.,`.

- [ ] **Step 1: Failing tests schreiben**

```js
await test("romajiToKana: Silben, っ, ん, ー", async () => {
  const r = await ev(() => { const N = window.NihongoStufen; return ["konnichiha","kyou","gakkou","kon'ya","konnbanha","nihon","ra-men","shashin","chotto","tsukue","fujisan","jya"].map(s => N.romajiToKana(s, true)); });
  eq(r, ["こんにちは","きょう","がっこう","こんや","こんばんは","にほん","らーめん","しゃしん","ちょっと","つくえ","ふじさん","じゃ"]);
});
await test("romajiToKana live: Rest bleibt, n am Ende wartet", async () => {
  const r = await ev(() => { const N = window.NihongoStufen; return ["ky","nihon","k"].map(s => N.romajiToKana(s, false)); });
  eq(r, ["ky","にほn","k"]);
});
await test("kanaToRomaji trifft die Rōmaji der N5-Wortdaten (≥ 95 %)", async () => {
  const r = await ev(() => { const N = window.NihongoStufen, w = N.LEVELS[1].items; const bad = w.filter(x => N.kanaToRomaji(x.kana) !== x.romaji); return { rate: 1 - bad.length / w.length, ex: bad.slice(0, 10).map(x => x.kana + "→" + N.kanaToRomaji(x.kana) + "≠" + x.romaji) }; });
  if (r.rate < 0.95) throw new Error(r.rate + " " + r.ex.join(", "));
});
await test("kanaToRomaji: Einzelfälle", async () => {
  const r = await ev(() => { const N = window.NihongoStufen; return ["きょう","こんや","きって","ラーメン","おかあさん","せんせい"].map(N.kanaToRomaji); });
  eq(r, ["kyō","kon'ya","kitte","rāmen","okaasan","sensei"]);
});
await test("jaParse: Kanji, Kana, Ruby", async () => {
  const r = await ev(() => window.NihongoStufen.jaParse("{今日|きょう}は<{雨|あめ}>です。"));
  eq(r, { kanji: "今日は<雨>です。", kana: "きょうは<あめ>です。", ruby: "<ruby>今日<rt>きょう</rt></ruby>は&lt;<ruby>雨<rt>あめ</rt></ruby>&gt;です。" });
});
await test("normAnswer: Katakana, Leerzeichen, Satzzeichen, Großbuchstaben", async () => {
  const r = await ev(() => { const N = window.NihongoStufen; return ["ニヒャク","に ひゃく。","NIHYAKU","はい、おねがいします！"].map(N.normAnswer); });
  eq(r, ["にひゃく","にひゃく","にひゃく","はいおねがいします"]);
});
```

- [ ] **Step 2: Laufen lassen, muss scheitern**

Run: `node tests/run-tests.js 2>&1 | grep -A2 "Unit: Geschichte"`
Expected: FAIL „romajiToKana is not a function“.

- [ ] **Step 3: Implementieren**

`romajiToKana`: gierige Tabelle (längster Treffer 3→2→1 Zeichen: `kya…`, `sha/shi/chi/tsu/fu/ji/ja/jya`, Grundsilben, `-`→`ー`); Doppelkonsonant (gleicher Buchstabe ≠ n gefolgt von Konsonant) → っ; `n'` → ん; `n` vor Konsonant ≠ y → ん; `nn` vor Vokal/`y` → ん + n-Silbe (wie Tastatur-IMEs: `konnichiha` → こんにちは), sonst `nn` → ん; `n` am Ende nur bei `final`. `kanaToRomaji`: Rückrichtung aus derselben Tabelle (Yōon vor Einzelsilbe), danach `ou|oo→ō`, `uu→ū` (Wortdaten-Konvention; `おう` über Morphemgrenze wird bewusst ignoriert – deshalb ≥ 95 %, nicht 100 %).

- [ ] **Step 4: Tests laufen lassen**

Run: `node tests/run-tests.js 2>&1 | tail -3`
Expected: alle bisherigen 160 + 6 neue grün.

- [ ] **Step 5: Commit** `git commit -m "Geschichte: Rōmaji/Kana-Umwandler und Furigana-Markup"` (nur `index.html`, `tests/run-tests.js`).

---

### Task 2: Szenen-Daten, Nebenfiguren, Validierung, 4 Kana-Szenen

**Files:**
- Modify: `index.html` (nach `TEAM_ORDER`)
- Test: `tests/run-tests.js` (Block „Unit: Geschichte“)

**Interfaces:**
- Consumes: `jaParse`, `romajiToKana`, `normAnswer` (Task 1); `TEAM`.
- Produces:
  - `EXTRAS = { tenin: {name:"Verkäuferin", mark:"店"}, ekiin: {name:"Bahnhofspersonal", mark:"駅"}, isha: {name:"Ärztin", mark:"医"}, sensei: {name:"Lehrerin", mark:"先"}, tomodachi: {name:"Yui", mark:"友"}, … }` – weitere nach Bedarf (Koch `cook`/料, Postbeamter `yuubin`/〒, Kellner `ten'in` ist `tenin`).
  - `SCENES: { [key]: { title, place, cast: [who], steps: [Step] } }`, `Step = {who, ja, de} | {ask, choices:[ja], right:int, wrong?:string} | {ask, type:[hiragana]}`; `who ∈ TEAM ∪ EXTRAS ∪ {"du"}`.
  - `sceneKey(levelId, unitIdx) -> string`; `sceneProblems() -> [string]` – leere Liste = alles gültig. Prüft: Sprecher bekannt; `{…|…}` ausgeglichen (keine `{`/`}`/`|` mehr nach `jaParse`); Auswahl: `0 ≤ right < choices.length`, 2–4 verschiedene Antworten; `type`: jede Lösung passt auf `/^[ぁ-んー]+$/` und `romajiToKana(kanaToRomaji(x, true), true) === x`; Kana-Szenen ohne Kanji (`/[一-龯]/` in `jaParse(...).kanji`) und ohne `type`; `type` nur in `n5-7` bis `n5-21`; 3–5 Fragen und 6–12 Zeilen pro Szene; jede Team-Figur in ≥ 4 Szenen (erst ab Task 5 prüfen: Test mit `scenesExpected`).
  - Export: `SCENES, EXTRAS, sceneProblems, sceneKey`.

- [ ] **Step 1: Failing tests**

```js
await test("Szenen-Daten sind gültig", async () => { eq(await ev(() => window.NihongoStufen.sceneProblems()), []); });
await test("Kana-Szenen 1–4 vorhanden", async () => {
  eq(await ev(() => ["kana-0","kana-1","kana-2","kana-3"].filter(k => !window.NihongoStufen.SCENES[k])), []);
});
await test("sceneProblems findet kaputte Szenen", async () => {
  const r = await ev(() => { const N = window.NihongoStufen; N.SCENES["n5-99"] = { title: "x", cast: [], steps: [{ who: "nobody", ja: "{a|b", de: "" }, { ask: "?", choices: ["あ", "あ"], right: 2 }] };
    const p = N.sceneProblems(); delete N.SCENES["n5-99"]; return p.length; });
  if (r < 3) throw new Error("nur " + r + " Probleme erkannt");
});
```

- [ ] **Step 2: scheitern lassen** – Run wie oben, Expected FAIL „sceneProblems is not a function“.

- [ ] **Step 3: Implementieren** – `EXTRAS`, `SCENES` mit den vier Kana-Szenen nach Spec-Bogen (Ankunft/Kuro, Zug/Neji, Laden/Tetsu+Mochi, Abend/Hana; jeweils nur Kana, die bis zur Einheit gelernt sind, außer Grußformeln, deren Rōmaji darunter steht), `sceneProblems`.

- [ ] **Step 4: Tests grün** – Run: `node tests/run-tests.js 2>&1 | tail -3`.

- [ ] **Step 5: Commit** `"Geschichte: Szenen-Daten, Prüfung, Kana-Szenen"`.

---

### Task 3: Szenen-Abspieler im Pfad

**Files:**
- Modify: `index.html` (`freshProgress`, `normalizeProgress`, `pathHTML`, neuer `sceneHTML`, Klick-/Input-Handler, `render`-Weiche Zeile ~1029, CSS)
- Test: `tests/run-tests.js` (Block „E2E Geschichte“ nach „E2E Lernpfad“, nutzt `freshPage`)

**Interfaces:**
- Consumes: Task 1–2, `teamSVG(who, mood)`, `sayBtn(text,id)`, `speak`, `addXp`, `touchDay`, `save`.
- Produces:
  - `S.scene = { level, unit, key, i: int, shown: [stepIdx], tries: int, solved: bool, wrongMsg: string|null, input: string, done: bool }`.
  - `startScene(levelId, unitIdx)`, `sceneNext()`, `sceneChoose(k)`, `sceneType(text)`, `finishScene()` (setzt `progress.scenes[key]=true`, `addXp(…,10,…)`, `save()`).
  - DOM-IDs (Tests nutzen sie): Pfad-Zeile `#scene-<u>` (Button, Text „Szene“/„Nochmal“), Zeilen-Haken via `data-sstate="new|done"`; im Abspieler `#sceneQuit`, `#sceneNext`, Auswahl-Buttons `[data-sc="<k>"]`, Eingabe `#sceneInput`, `#sceneSend`, `#sceneShow` (Lösung zeigen), `#sceneDone`; Übersetzung `[data-tr]`-Knopf ⓘ blendet `.trans` ein.
  - `progress.scenes` in `freshProgress` = `{}`; `normalizeProgress` ersetzt Nicht-Objekte durch `{}` und behält nur `true`-Werte.

- [ ] **Step 1: Failing E2E-Tests**

```js
results.push("E2E Geschichte");
await test("Szene steht vor Lektion 1 und sperrt nichts", async () => {
  const p = await freshPage();               // Kana, neuer Spielstand
  await p.click("#tab-path");
  eq(await p.isEnabled("#scene-0"), true); eq(await p.isEnabled("#lesson-0-0"), true);
});
await test("Szene durchspielen: falsch → Reaktion, richtig → weiter, Ende +10 XP, Haken nach Neuladen", async () => {
  const p = await freshPage(); await p.click("#tab-path"); await p.click("#scene-0");
  // bis zur ersten Frage weiterklicken; falsche Antwort wählen
  ... wrongMsg sichtbar ([role=status] enthält Text), dann richtige: Spiel geht weiter
  ... bis #sceneDone; klicken; Reload; #scene-0 hat data-sstate="done"; S.progress.xp.total === 10
});
await test("Abbrechen speichert nichts", async () => { ... #sceneQuit → progress.scenes leer, xp 0 });
await test("Tippen in Rōmaji wird Hiragana und gilt (N5-Szene mit type)", async () => {
  // freshPage mit path.n5 so, dass die erste Szene mit type offen ist; #sceneInput fill("nihyaku") → value "にひゃく"; #sceneSend → weiter
});
await test("Zweiter Fehlversuch zeigt Lösung und Weiter", async () => { ... zweimal "xx" senden → #sceneShow / Lösungstext sichtbar, #sceneNext aktiv });
await test("Rōmaji-Schreibweise zeigt Rōmaji in der Szene", async () => { /* script=romaji, Szene öffnen, Zeile enthält /[a-z]{3}/ und kein Kana */ });
await test("Tabwechsel beendet die Szene ohne Speichern", async () => { /* Szene starten, #tab-learn, #tab-path → Pfad sichtbar, scenes leer */ });
await test("Alter Spielstand ohne/mit kaputtem scenes lädt", async () => { /* freshPage({...freshProgress, scenes: 5}) → keine pageerror, _state().progress.scenes deep-equal {} */ });
await test("Szene passt auf 360 px", async () => { /* viewport 360, Szene öffnen, document.scrollingElement.scrollWidth <= 360 */ });
```
(`...` = Klickfolgen mit den IDs oben; die Richtig-Antwort holt der Test aus `SCENES[key].steps[i].right`.)

- [ ] **Step 2: scheitern lassen** – Expected FAIL „#scene-0 nicht gefunden“.

- [ ] **Step 3: Implementieren**
  - Pfad: in `pathHTML` vor der ersten Lektion jeder Einheit mit `SCENES[sceneKey(l.id,u)]` eine `lrow` „Szene: <title>“ mit Icon `play`/`check`, Button aktiv sobald `lessonStatus(...,u,0) !== "locked"`.
  - Weiche: `S.tab === "path"` → `S.scene && S.scene.level === l.id ? sceneHTML(l) : S.lesson … : pathHTML(l)`; Tab-/Stufenwechsel setzt `S.scene = null` dort, wo heute `S.lesson = null` steht.
  - `sceneHTML`: Kopf „Einheit n · Szene: title“ + `#sceneQuit`; bisherige Zeilen als Sprechblasen (Team: `teamSVG(who,"happy")` klein; Extras: runde Plakette mit `mark`; `du` rechtsbündig), `jaShow(ja, S.script)`, darunter bei `level==="kana"` Rōmaji in `.muted`, `sayBtn(jaParse(ja).kana)`, ⓘ mit `.trans` (de).
  - Frage: `ask` (deutsch) + Buttons oder Eingabe; Reaktion in `role="status"`; falsche Auswahl wird deaktiviert, man wählt erneut.
  - Eingabe: `input`-Handler setzt `value = romajiToKana(value, false)` (Cursor ans Ende), Enter = senden; Vergleich `normAnswer(value)` gegen `type.map(normAnswer)`.
  - Ende: Figur des ersten `cast`-Eintrags, „+10 XP“, `#sceneDone` → `finishScene()` vorher, zurück zum Pfad.
  - CSS: Blasen im vorhandenen Papier-/Tinte-Stil, `.trans{display:none}` / `.show .trans{display:block}`, Plakette 28 px rund.

- [ ] **Step 4: Tests grün** – `node tests/run-tests.js 2>&1 | tail -3`.

- [ ] **Step 5: Commit** `"Geschichte: Szenen-Abspieler im Lernpfad"`.

---

### Task 4: N5-Wörter nach Thema

**Files:**
- Modify: `index.html` (`N5_THEMES` neben `SCENES`, `pathItems`)
- Test: `tests/run-tests.js` („Unit Lernpfad“ / „Unit: Geschichte“)

**Interfaces:**
- Produces: `N5_THEMES: [{ title: string, words: [kanji-or-kana spelling] }]` (22, Reihenfolge = Einheiten), `pathItems("n5")` neu gruppiert; Export `N5_THEMES`.

- [ ] **Step 1: Failing tests**

```js
await test("N5_THEMES: 22 Themen, Wörter existieren, keins doppelt, ≥ 12 je Thema", async () => {
  const r = await ev(() => { const N = window.NihongoStufen, w = N.LEVELS[1].items, seen = {}, bad = [];
    N.N5_THEMES.forEach((t, i) => { if (t.words.length < 12) bad.push(i + ":zu wenig"); t.words.forEach(s => { if (!w.some(x => x.kanji === s || x.kana === s)) bad.push(s + ":fehlt"); if (seen[s]) bad.push(s + ":doppelt"); seen[s] = 1; }); });
    return [N.N5_THEMES.length, bad]; });
  eq(r, [22, []]);
});
await test("pathItems(n5): Einheit u beginnt mit ihren Themenwörtern, jedes Wort genau einmal", async () => {
  const r = await ev(() => { const N = window.NihongoStufen, it = N.pathItems("n5"), all = N.LEVELS[1].items;
    const ids = new Set(it.map(x => x.id)); const head = N.N5_THEMES[2].words[0]; const u2 = it.slice(64, 96);
    return [it.length === all.length, ids.size === all.length, u2.some(x => x.kanji === head || x.kana === head)]; });
  eq(r, [true, true, true]);
});
await test("Alter N5-Stand bleibt 合格 und erledigt", async () => {
  const p = await freshPage(Object.assign(freshProgressN5(), { path: { n5: { l: 20, u: 5 } } }), { level: "n5" });
  // Einheiten 1–5 data-ustate="passed", lesson-4-3 zeigt „Nochmal“
});
```
(`freshProgressN5()` = vorhandene freshProgress-Form mit `unlocked: 1`; falls der Helfer fehlt, inline.)

- [ ] **Step 2: scheitern lassen.**
- [ ] **Step 3: Implementieren** – Themenlisten 22 × ≥ 12 echte N5-Wörter (eindeutige Schreibung: `kanji`, sonst `kana`; bei Mehrdeutigkeit das erste Wort). `pathItems("n5")`: bisherige Mischung `base`; je Einheit u: Themenwörter (in Listenreihenfolge, als Items), dann aus `base` noch nicht vergebene, bis 32 (letzte Einheit nimmt den Rest). 22 × 32 = 704 ≥ 675 – letzte Einheit kürzer, Anzahl Einheiten bleibt 22.
- [ ] **Step 4: Tests grün** (inkl. bestehendes „jedes Wort genau einmal“).
- [ ] **Step 5: Commit** `"Geschichte: N5-Wörter nach Szenen-Thema"`.

---

### Task 5: 22 N5-Szenen

**Files:** Modify `index.html` (`SCENES["n5-0"]` … `["n5-21"]`); Test `tests/run-tests.js`.

**Interfaces:** Consumes `N5_THEMES` (Schlüsselwörter jeder Szene stehen in `N5_THEMES[u].words`), `EXTRAS`, `sceneProblems`.

- [ ] **Step 1: Failing test**

```js
await test("26 Szenen, jede Team-Figur in ≥ 4 Szenen, Typ-Fragen ab N5-Einheit 8", async () => {
  const r = await ev(() => { const N = window.NihongoStufen, k = Object.keys(N.SCENES), c = {};
    k.forEach(x => { const who = {}; N.SCENES[x].steps.forEach(s => { if (s.who) who[s.who] = 1; }); Object.keys(who).forEach(w => c[w] = (c[w] || 0) + 1); });
    const typed = k.filter(x => N.SCENES[x].steps.some(s => s.type)).length;
    return [k.length, ["hana","neji","mochi","tetsu","oto","kuro"].filter(w => (c[w] || 0) < 4), typed >= 10, N.sceneProblems()]; });
  eq(r, [26, [], true, []]);
});
```

- [ ] **Step 2: scheitern lassen** (26 ≠ 4).
- [ ] **Step 3: Szenen schreiben** nach Spec-Bogen (Konbini … Jahresende); Kuro bei Post/Briefen, Oto bei Musik/Hören, Neji bei Wegen/Technik; `type` nur bei Zahlen/Preisen/Uhrzeiten/festen Floskeln/Einzelwörtern mit allen üblichen Varianten.
- [ ] **Step 4: Tests grün.**
- [ ] **Step 5: Commit** `"Geschichte: 22 N5-Szenen"`.

---

### Task 6: Abschluss

**Files:** `README.md`, `docs/TESTPLAN.md` (Zahlen, Abschnitt Geschichte, Vermerk „Japanisch nicht muttersprachlich geprüft“), ggf. `LIZENZEN.md` (nichts Neues erwartet).

- [ ] **Step 1:** Volle Suite: `node tests/run-tests.js 2>&1 | tail -3` → alle grün; Anzahl notieren und in README/TESTPLAN eintragen.
- [ ] **Step 2:** Zufallsklick-Test (bestehendes Skript, 6 × 4000 Klicks) → 0 Fehler.
- [ ] **Step 3:** Screenshots Szene (Furigana, Rōmaji, 360 px) ansehen; Blasen lesbar, nichts überläuft.
- [ ] **Step 4:** Ein frischer Reviewer prüft den ganzen Branch gegen Spec und Plan; Befunde abarbeiten.
- [ ] **Step 5:** Commit `"Geschichte: Doku und Testzahlen"`, Push auf `claude/beautiful-curie-kt9b87`. Merge nach `main` nur nach Ja.
