# Japanisch lernen – 日本語ステップ

Eine Lern-App für Japanisch in Stufen: von Hiragana und Katakana bis JLPT N1.
Alles steckt in **einer einzigen Datei** (`index.html`) – kein Server, keine Installation, kein Konto.
Der Fortschritt bleibt im Browser gespeichert.

**Direkt öffnen:** https://leonyx23.github.io/Japanisch-lernen/ (nach dem ersten Veröffentlichen, siehe unten)
oder `index.html` herunterladen und im Browser öffnen.

## Was die App kann

- **6 Stufen:** Kana, N5, N4, N3, N2, N1 – jede mit Aufstiegstest (12 Fragen, ab 80 % ist die nächste Stufe frei)
  und Einstufungstest, falls man eine Stufe schon kann.
- **5 Schreibweisen:** Kanji mit Furigana, nur Kanji, Hiragana, Katakana, Rōmaji.
- **Rund 7.700 Wörter** mit deutscher Bedeutung, Lernkartei (Leitner-Fächer) und durchsuchbarer Wortliste.
- **Aussprache** für jedes Zeichen und jedes Wort über die Sprachausgabe des Geräts.
- **Kanji-Bausteine:** alle 2.136 Jōyō-Kanji (plus weitere aus den Wörtern) – zerlegt in ihre Bausteine,
  mit Erklärung, warum sie so zusammengesetzt sind, Lesungen und Strichfolge-Animation.

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | die ganze App: Oberfläche, Logik und Daten |
| `tests/run-tests.js` | 99 automatische Tests (Logik und echter Browser) |
| `tests/monkey.js` | Zufalls-Klicktest: 24.000 zufällige Klicks auf Handy- und Desktop-Größe |
| `docs/TESTPLAN.md` | was getestet wird und warum |
| `LIZENZEN.md` | Herkunft und Lizenzen der Wort- und Kanji-Daten |

## Tests laufen lassen

```bash
npm install
npx playwright install chromium
npm test               # 99 Tests
npm run test:zufall    # Zufalls-Klicktest
```

Bei jedem Push laufen beide automatisch auf GitHub (Reiter „Actions“).

## Als Webseite veröffentlichen (einmalig)

Auf GitHub: **Settings → Pages → Source: „GitHub Actions“** auswählen.
Danach wird die App bei jedem Push auf `main` automatisch unter
https://leonyx23.github.io/Japanisch-lernen/ veröffentlicht.

Hinweis: Der Fortschritt wird pro Webseite gespeichert. Wer vorher eine andere Kopie der App benutzt hat
(z. B. einen Claude-Link), fängt auf der GitHub-Seite neu an.

## Datenquellen

Wortschatz aus [open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks) (MIT),
Kanji-Zerlegung und Strichdaten aus [KanjiVG](https://kanjivg.tagaini.net/) (CC BY-SA 3.0),
Lesungen aus KANJIDIC (EDRDG, CC BY-SA). Details in [LIZENZEN.md](LIZENZEN.md).
