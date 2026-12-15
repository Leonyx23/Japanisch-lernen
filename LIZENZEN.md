# Herkunft und Lizenzen der Daten

Die App enthält Daten aus offenen Quellen. Wer die Daten weiterverwendet, muss die jeweilige Lizenz einhalten.

## Wortschatz (`var JLPT` in `index.html`)

- Quelle: [open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks) von Jamie Sinclair
- Lizenz: MIT
- Geändert: deutsche Bedeutungen ergänzt, Rōmaji aus der Lesung erzeugt.
  Die Einteilung in JLPT-Stufen ist eine Schätzung dieses Projekts – es gibt keine offizielle JLPT-Wortliste.

## Kanji-Zerlegung und Strichdaten (`var KDATA` in `index.html`)

- Quelle: [KanjiVG](https://kanjivg.tagaini.net/) von Ulrich Apel und Mitwirkenden
- Lizenz: [Creative Commons BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- Geändert: Strichpfade übernommen, Bausteine zusammengefasst, Bruchstücke entfernt und einzelne Bausteine von Hand ergänzt.

Dasselbe gilt für die Strichpfade der Kana zum Nachzeichnen (`var KANA_PATHS` in `index.html`), ebenfalls aus KanjiVG.

Auch das **Logo** (eine rote Robbe – englisch „seal“, wie der Stempel – mit 歩 „Schritt“ auf dem Bauch, auf dem Siegertreppchen – im Kopf von `index.html`, als Tab- und Home-Bildschirm-Symbol und als `docs/logo.svg`) zeichnet das Zeichen 歩 mit den Strichpfaden aus KanjiVG und steht deshalb ebenfalls unter **CC BY-SA 3.0**.

**Weil KanjiVG „Share-Alike“ verlangt, steht der Datenblock `KDATA` (Strichpfade, Zerlegung, Erklärungen,
deutsche Bedeutungen der Kanji) ebenfalls unter CC BY-SA 3.0.**

## Kanji-Lesungen und Jōyō-Liste

- Quelle: KANJIDIC der [Electronic Dictionary Research and Development Group (EDRDG)](https://www.edrdg.org/edrdg/licence.html),
  über [kanji-data](https://github.com/davidluzgouveia/kanji-data) (MIT)
- Lizenz: Creative Commons BY-SA (EDRDG-Lizenz)

## Sprachausgabe

Die Aussprache kommt von der Sprachausgabe des Geräts (Web Speech API). Es werden keine Tonaufnahmen mitgeliefert.
