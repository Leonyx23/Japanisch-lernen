<img src="docs/logo.svg" alt="" width="72" height="72" align="right">

# Japanisch lernen – 日本語ステップ

Eine Lern-App für Japanisch in Stufen: von Hiragana und Katakana bis JLPT N1.
Alles steckt in **einer einzigen Datei** (`index.html`) – kein Server, keine Installation, kein Konto.
Der Fortschritt bleibt im Browser gespeichert.

**Direkt öffnen:** https://leonyx23.github.io/Japanisch-lernen/
oder `index.html` herunterladen und im Browser öffnen.

## Was die App kann

- **6 Stufen:** Kana, N5, N4, N3, N2, N1 – jede mit Aufstiegstest (12 Fragen, ab 80 % ist die nächste Stufe frei)
  und Einstufungstest, falls man eine Stufe schon kann.
- **5 Schreibweisen:** Kanji mit Furigana, nur Kanji, Hiragana, Katakana, Rōmaji.
- **Lernpfad:** jede Stufe in Einheiten aus kurzen Lektionen (8 Wörter bzw. Zeichen) – erst vorstellen, dann abfragen;
  falsche Antworten kommen gleich nochmal. Jede Einheit endet mit einem Einheiten-Test (ab 80 %, Stempel 合格),
  alle Einheiten geschafft = Stufe bestanden.
- **Geschichte:** vor jeder Einheit von Kana und N5 eine kurze Szene aus dem Alltag in Japan mit dem Laden-Team
  (Ankunft am Flughafen, Konbini, Ramen, Arzt, Karaoke, Neujahr am Schrein …) in einer animierten Papier-Kulisse.
  Die Figuren stellen Fragen, die du auf Japanisch beantwortest – erst per Auswahl, ab N5-Einheit 8 auch getippt
  (Rōmaji wird beim Tippen zu Kana). Szenen sperren nichts; jede einmal geschafft gibt +10 XP.
  Die N5-Einheiten sind dazu nach Themen geordnet (Einkaufen, Familie, Essen, Wetter …).
  Hinweis: die japanischen Szenentexte sind nicht von Muttersprachlern geprüft.
- **Wiederholung nach Plan:** gelernte Wörter kommen nach 1, 3, 7, 14 und 30 Tagen als Wiederholung zurück
  (nicht gewusst → schon morgen). Dazu XP und ein wählbares Tagesziel (10, 30 oder 50 XP).
- **Rund 7.700 Wörter** mit deutscher Bedeutung, Lernkartei (Leitner-Fächer) und durchsuchbarer Wortliste.
- **Aussprache** für jedes Zeichen und jedes Wort über die Sprachausgabe des Geräts.
- **Kanji-Bausteine:** alle 2.136 Jōyō-Kanji (plus weitere aus den Wörtern) – zerlegt in ihre Bausteine,
  mit Erklärung, warum sie so zusammengesetzt sind, Lesungen und Strichfolge-Animation.
- **Nachzeichnen:** jedes Kanji und jedes Kana Strich für Strich mit Finger oder Maus nachfahren – auf Übungspapier mit Vorlage
  oder aus dem Gedächtnis. Die App prüft Form, Startpunkt, Richtung und Reihenfolge und sagt bei Fehlern, woran es lag.
- **Fortschritt sichern:** als Datei oder Code mitnehmen – auf ein neues Gerät oder eine andere Adresse der App.

## Das Laden-Team

![Hana, Neji, Mochi, Tetsu, Oto und Kuro](docs/laden-team.png)

Sechs Figuren aus einem kleinen Reparaturladen in Tokio begleiten dich beim Lernen – eigene Figuren für diese App,
im ruhigen Stil gemütlicher Reparatur-Spiele:

- **Hana** gibt Lerntipps: wie man sich Wörter und Kanji wirklich merkt.
- **Neji**, ein Roboter aus einem alten Pager, kennt jede Funktion der App und hilft, wenn der Ton hakt.
- **Mochi**, die Ladenkatze, motiviert: zählt deine Lerntage in Folge, jubelt bei bestandenen Tests und tröstet, wenn es noch nicht klappt.
- **Tetsu**, der alte Ladenmeister, erzählt von Japan: Höflichkeit, Redewendungen, Alltag.
- **Oto**, eine Kassette mit Spulen-Augen, gibt Tipps zu Aussprache und Hören – zum ersten Mal, sobald du einen Lautsprecher antippst.
- **Kuro**, die Boten-Krähe, bringt beim Öffnen einer Stufe das Wort des Tages aus dieser Stufe (mit Lautsprecher).

„Nächster Tipp“ wechselt reihum zwischen allen sechs, „Ausblenden“ legt das Team schlafen.

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | die ganze App: Oberfläche, Logik und Daten |
| `tests/run-tests.js` | 190 automatische Tests (Logik und echter Browser) |
| `tests/monkey.js` | Zufalls-Klicktest: 24.000 zufällige Klicks auf Handy- und Desktop-Größe |
| `docs/TESTPLAN.md` | was getestet wird und warum |
| `docs/logo.svg` | das Logo: eine Robbe (englisch „seal“ – wie der Stempel) mit 歩 „Schritt“ auf dem Bauch (auch als Tab- und Home-Bildschirm-Symbol in `index.html`) |
| `LIZENZEN.md` | Herkunft und Lizenzen der Wort- und Kanji-Daten |

## Tests laufen lassen

```bash
npm install
npx playwright install chromium
npm test               # 190 Tests
npm run test:zufall    # Zufalls-Klicktest
npm run test:live      # dieselben Tests gegen die veröffentlichte Seite
```

Bei jedem Push laufen beide automatisch auf GitHub (Reiter „Actions“).

## Webseite

GitHub Pages veröffentlicht den Branch `main` automatisch unter https://leonyx23.github.io/Japanisch-lernen/
(die leere Datei `.nojekyll` sorgt dafür, dass die Dateien unverändert ausgeliefert werden).

Hinweis: Der Fortschritt wird pro Webseite gespeichert. Wer vorher eine andere Kopie der App benutzt hat
(z. B. einen Claude-Link), fängt auf der GitHub-Seite neu an.

## Datenquellen

Wortschatz aus [open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks) (MIT),
Kanji-Zerlegung und Strichdaten aus [KanjiVG](https://kanjivg.tagaini.net/) (CC BY-SA 3.0),
Lesungen aus KANJIDIC (EDRDG, CC BY-SA). Details in [LIZENZEN.md](LIZENZEN.md).
