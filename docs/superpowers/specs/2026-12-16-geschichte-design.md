# Geschichte im Lernpfad – Design

Stand: 2026-12-16 · Status: Ansatz B freigegeben

## Absicht

Der Lernpfad soll sich anfühlen, als lebe man eine Weile in Japan: eine fortlaufende, freundliche Geschichte aus dem
Alltag in Tokio, in der das Laden-Team (Hana, Neji, Mochi, Tetsu, Oto, Kuro) vorkommt, mit dir spricht und dich
Dinge fragt, die du **auf Japanisch** beantwortest. Ziel: Sätze lernen, die man wirklich braucht, und täglich
wiederkommen, weil man wissen will, wie es weitergeht.

## Ziele

- Jede Einheit von **Kana und N5** (4 + 22 = 26 Einheiten) beginnt mit einer **Szene**: ein kurzer Comic-Dialog
  an einem Alltagsort mit Team-Figuren, 6–12 Zeilen, dazwischen 3–5 Fragen an dich.
- **Antworten auf Japanisch:** Antwort auswählen (immer möglich); ab N5-Einheit 8 zusätzlich kurze Antworten
  **tippen** (Kana direkt oder Rōmaji, das live zu Hiragana wird).
- Die Wörter einer N5-Einheit passen zum Thema ihrer Szene (Einheit „Konbini“ übt Zahlen, Preise, Essen …).
- Szenen folgen der gewählten Schreibweise (Furigana, nur Kanji, Hiragana, Katakana, Rōmaji), mit Lautsprecher
  und deutscher Übersetzung auf Antippen.
- N4–N1 bleiben unverändert (Szenen dort später möglich, das Datenformat ist dafür offen).

## Nicht-Ziele

- Keine Spracheingabe (Mikrofon).
- Keine Verzweigungen mit Folgen: die Geschichte ist linear; falsche Antworten bekommen eine freundliche Reaktion
  und man versucht es nochmal.
- Keine neuen Figuren-Zeichnungen außer einfachen Nebenfiguren (Verkäuferin, Schaffner …), keine Bilder/Videos.
- Keine Szenen für N4–N1 in diesem Schritt.

## Anti-Ziele

- Fehlerhaftes oder unnatürliches Japanisch, das als „richtig“ gelernt wird.
- Gespeicherter Fortschritt geht verloren oder Lektionen werden für bestehende Nutzer wieder gesperrt.
- Szenen blockieren den Pfad (wer die Szene nicht spielen will, kommt trotzdem weiter).
- Kopie einer bestehenden App/eines Spiels; eigener Stil (Papier, Tinte, Stempel, Laden-Team).

## Rahmen

- Alles in `index.html`, offline, ES5-Stil, ohne Bibliotheken; Tests in `tests/run-tests.js`.
- Szenen als **Daten** (Array von Schritten), ein kleiner Abspieler im Code – nach dem Muster „engine-neutraler
  Dialoggraph + Validierung“ (gamedev-Skill *dialogue-systems*), aber linear, ohne Bedingungen.
- Japanische Texte stammen von Claude und sind **nicht muttersprachlich gegengelesen** – im TESTPLAN als offener
  Prüfpunkt vermerkt. Sätze kurz, Standard-Höflichkeitsform (です/ます), Vokabular aus der Stufe.

## Ansätze

- **A. Geschichte umrahmt die Lektionen** – Szene vor/nach jeder Einheit, Wortlektionen bleiben gemischt. Billig,
  alle Stufen, aber Szene und Wörter passen nicht zusammen.
- **B. Geschichte ist die Lektion, klein anfangen** – Kana + N5 bekommen Szenen, N5-Wörter werden nach Szenen-
  Themen gruppiert. **Gewählt.**
- **C. Eigene Kapitel-Spur neben dem Pfad** – leicht, aber zwei Lernorte.

## Entwurf

### Datenformat einer Szene

```
SCENES["n5-0"] = { title: "Im Konbini", place: "Konbini", cast: ["mochi", "tenin"], steps: [
  { who: "mochi", ja: "{今日|きょう}はおにぎりを{買|か}います。", de: "Heute kaufe ich Onigiri." },
  { ask: "Die Verkäuferin fragt, ob du eine Tüte willst. Antworte: „Ja, bitte.“",
    choices: ["はい、お{願|ねが}いします。", "いいえ、{結構|けっこう}です。", "いただきます。"], right: 0,
    wrong: "Fast – „いただきます“ sagt man vor dem Essen." },
  { ask: "Wie viel kostet es? Tippe die Zahl auf Japanisch: 200", type: ["にひゃく", "にひゃくえん"] }
] };
```

- `ja` ist die **einzige Quelle**: `{Kanji|Lesung}` markiert Furigana. Daraus ergeben sich Kanji-Form (nur Basis),
  Kana-Form (nur Lesung) und Rōmaji (Kana → Rōmaji).
- `who`: Team-ID (hana, neji, mochi, tetsu, oto, kuro), `du` oder eine Nebenfigur aus `EXTRAS`
  (`tenin` Verkäufer·in, `ekiin` Bahnhofspersonal, `isha` Ärztin, `sensei` Lehrerin, `tomodachi` Freundin Yui …).
- Frage: `choices` + `right` (Auswahl) **oder** `type` (Liste akzeptierter Kana-Antworten). `wrong` optional.

### Darstellung

```
┌ Einheit 3 · Szene: Im Ramenladen ─────────── Abbrechen ┐
│ [Tetsu] ラーメンを ふたつ ください。   🔊  ⓘ           │
│ [Ramen-Koch] はい、しょうしょう おまちください。 🔊 ⓘ   │
│ ── Du bist dran ──                                    │
│ Der Koch fragt, was du trinken möchtest. „Wasser, bitte.“ │
│ [ おみずを ください ] [ おちゃを ください ] [ …… ]      │
└───────────────────────────── [Weiter] ───────────────┘
```

- Zeilen erscheinen nacheinander („Weiter“), Sprechblasen mit Figur (Team: vorhandenes `teamSVG`, Nebenfiguren:
  runde Plakette mit einem Kanji, z. B. 店 für den Verkäufer). „Du“-Zeilen rechts.
- ⓘ blendet die deutsche Übersetzung ein; Lautsprecher spricht die Kana-Form.
- Tippen: Eingabefeld, Rōmaji → Hiragana beim Tippen (`ka` → か, `nn`/`n'` → ん, Doppelkonsonant → っ, `-` → ー);
  Prüfung nach Normalisierung (Katakana → Hiragana, Leerzeichen und Satzzeichen 。、！？ weg).
  „Lösung zeigen“ nach dem zweiten Fehlversuch.
- Ende: kurzer Abschluss mit Figur, „+10 XP“, Knopf „Weiter im Pfad“.

### Einordnung im Pfad

- In jeder Einheit von Kana/N5 steht die Szene **vor** Lektion 1 als eigene Zeile („Szene: Im Konbini“).
- Die Szene ist **offen, sobald die Einheit offen ist**, und **sperrt nichts**: Lektionen bleiben wie bisher
  freigeschaltet. Nicht gespielte Szene = Hinweis-Markierung, gespielte = Haken.
- Fortschritt: `progress.scenes = { "n5-0": true }`, repariert in `normalizeProgress`. XP: Szene +10 (auch bei
  Wiederholung, wie Lektionen).
- Fragen einer Szene beeinflussen die Wiederholungs-Termine nicht (die Wörter übt die Lektion).

### Wörter nach Thema (nur N5)

- Neue Datenliste `N5_THEMES`: 22 Einträge `{ title, words: [Schreibungen] }` mit je ~20–32 passenden N5-Wörtern.
- `pathItems("n5")` = für jede Einheit erst die Themenwörter, dann aufgefüllt mit noch nicht vergebenen N5-Wörtern
  (in der bisherigen festen Mischung), bis 32. Jedes N5-Wort genau einmal (bestehender Test bleibt gültig).
- Folge für alte Spielstände: `path.n5.l` zählt weiter Lektionen; abgeschlossene Lektionen enthalten nun andere
  Wörter. Das ist in Ordnung: Wissen hängt am Wort (`progress.words`), nicht an der Lektion. Nichts wird gesperrt.
- Kana: Reihenfolge bleibt; Kana-Szenen nutzen nur Kana, die bis zu dieser Einheit dran waren (bzw. Lesen von Schildern).

### Geschichte (Bogen)

Du kommst nach Tokio und hilfst im kleinen Reparaturladen von Tetsu aus.

- Kana 1 **Ankunft** – Kuro bringt dir am Flughafen einen Brief vom Laden; Schilder lesen, こんにちは.
- Kana 2 **Mit dem Zug** – Neji (im alten Pager) lotst dich; Bahnhofsnamen lesen.
- Kana 3 **Der Laden** – Tetsu und Mochi; はじめまして, よろしく.
- Kana 4 **Erster Abend** – Hana: Grüße des Tages, おやすみなさい.
- N5 1–22: Konbini (Zahlen, Preise) · Familienfotos · Ramenladen · Uhrzeit & Verabredung · Wochentage im Laden ·
  Regenwetter · Wegbeschreibung am Bahnhof · Kleidung & Farben · Reparatur im Laden (Gegenstände) · Beim Arzt ·
  Sprachkurs · Hobbys mit Oto · Post mit Kuro · Wohnung & Zimmer · Bestellen im Restaurant · Ausflug in den Park ·
  Telefonieren · Geburtstag & Geschenke · Reise planen · Sommerfest (Matsuri) · Arbeit & Berufe · Jahresende.
- Die genaue Zuteilung von Figuren und Sätzen je Szene bleibt dem Umsetzenden (jede Team-Figur mindestens 4×,
  Kuro vor allem bei Post/Briefen, Oto bei Musik/Hören).

### Prüfungen (Tests)

- Unit: Rōmaji → Kana (Grundsilben, Kombinationen, っ, ん-Fälle `kon'ya`/`konnya`, ー), Kana → Rōmaji (Hepburn wie
  in den Wortdaten, z. B. „kyō“), Furigana-Markup → Kanji/Kana/Ruby, Antwort-Normalisierung.
- Datenprüfung aller Szenen: bekannte Sprecher, Markup ausgeglichen, jede Auswahlfrage genau eine richtige und
  verschiedene Antworten, jede getippte Lösung ist Hiragana und über Rōmaji erreichbar, Kana-Szenen enthalten kein
  Kanji, 26 Szenen vorhanden, N5-Themenwörter existieren und sind eindeutig.
- E2E: Szene im Pfad sichtbar und nicht sperrend; Szene durchspielen (Auswahl falsch → Reaktion, richtig → weiter;
  Tippen in Rōmaji); Rōmaji-Schreibweise zeigt Rōmaji; XP +10 und Haken nach Neuladen; Abbrechen; 360 px.

## Dem Umsetzenden überlassen

Wortlaut der Dialoge (im Rahmen der Regeln oben), Gestaltung der Sprechblasen im vorhandenen Stil, Nebenfiguren-
Plaketten, interne Namen.

## Entscheidungen nach dem Builder-Check (Calls von Claude, zum Gegenlesen)

1. **Inhalt:** Claude schreibt alle 26 Szenen und die 22 Themenlisten in einem Rutsch; kein Review-Schritt im Build.
   TESTPLAN vermerkt „Japanisch nicht muttersprachlich geprüft“. Regeln: kurze です/ます-Sätze, Alltagsfloskeln,
   N5-Wortschatz; im Zweifel die einfachere, gebräuchlichere Formulierung.
2. **Themenwörter:** Eine Einheit ist so thematisch, wie die N5-Liste hergibt (Ziel ≥ 12 echte Themenwörter, Rest
   aufgefüllt). Szenen dürfen Wörter verwenden, die noch nicht gelernt sind – jede Zeile hat Furigana/Lesung,
   Lautsprecher und Übersetzung. Die **Schlüsselwörter jeder Szene** stehen in der Themenliste ihrer Einheit
   (Test: jedes Themenwort existiert in N5, keins doppelt).
3. **Alte Spielstände:** keine Migration. Bestandene Einheiten bleiben 合格, `path.n5.l/u` zählen weiter. Die Szenen-
   Zeile zählt nicht zu den Lektionen; der Einheiten-Test zieht aus den (neu gruppierten) Wörtern der Einheit.
4. **Getippte Antworten** nur bei Fragen mit praktisch einer Antwort: Zahlen, Preise, Uhrzeiten, feste Floskeln,
   einzelne Wörter. `type` listet alle üblichen Varianten. Nach dem 2. Fehlversuch: Lösung zeigen + „Weiter“
   (nie festhängen).
5. **Kana-Szenen:** jede Zeile und jede Antwort zeigt zusätzlich Rōmaji darunter (man kann die Zeichen noch nicht),
   nur Auswahlfragen, keine Kanji.
6. **Eingabefeld:** wandelt Rōmaji immer live in Hiragana; Katakana-Eingabe wird zu Hiragana normalisiert. Gilt
   in jeder Schreibweise; die Frage selbst ist Deutsch.
7. **Ton:** Sprachausgabe des Geräts wie überall in der App; Szenen funktionieren ohne Ton.
8. **Haken und XP** erst am Ende der Szene; „Abbrechen“ speichert nichts.
9. Keine Größengrenze für `index.html`; Szenen-Daten ~60–100 KB sind in Ordnung.
