# Lernpfad mit Wiederholungen – Design

Stand: 2026-12-15 · Status: freigegeben (Pfad als zusätzlicher Reiter)

## Absicht

Die App bekommt einen Lernpfad nach dem Vorbild von Lern-Apps mit kurzen Lektionen: kleine Schritte, die
nacheinander frei werden, und gelernte Wörter, die nach Plan als Wiederholung zurückkommen. Ziel ist tägliche
Motivation und dass Wörter wirklich hängen bleiben – nicht nur das Freischalten von Stufen.

Mechanik wie bei solchen Apps, aber eigenes Aussehen und eigene Namen: Papier-, Stempel- (Hanko-) und
Laden-Team-Stil der App. Alle Texte in der App auf Deutsch.

## Ziele

- Neuer Reiter **„Pfad“** in jeder Stufe (Kana bis N1), zusätzlich zu Karten, Wörter, Kanji, Üben, Test.
- Jede Stufe in **Einheiten** zu 4 **Lektionen**, jede Lektion 8 Wörter bzw. Zeichen.
- **Wiederholung nach Plan:** jedes gelernte Wort bekommt ein Fälligkeitsdatum; fällige Wörter kommen als
  Wiederholungs-Lektion zurück.
- **XP und Tagesziel** mit Anzeige im Pfad.
- Pfad ist mit dem Rest verbunden: dieselben Lernkartei-Fächer wie der Reiter „Wörter“; alle Einheiten-Tests
  einer Stufe bestanden = Stufe bestanden.

## Nicht-Ziele

- Bestehende Reiter, Aufstiegs-/Einstufungstest und Startreiter („Karten“) bleiben unverändert.
- Keine Herzen/Leben, keine Bestenlisten, kein Konto, kein Server.
- Keine thematische Sortierung der Wörter (die Daten haben keine Themen).

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- Alter Spielstand oder Sicherungscode lädt nicht mehr oder verliert Fortschritt.
- Bestehende 125 Tests oder der Zufalls-Klicktest werden rot.
- Pfad zeigt hunderte Lektionen untereinander und wird am Handy unbedienbar oder langsam.
- Man hängt in einer Lektion fest (kein Weiter/Abbrechen).
- Aussehen oder Namen kopieren eine bestehende App.

## Rahmen

- Alles bleibt in `index.html`, ohne Bibliotheken, offline, ES5-Stil wie der vorhandene Code.
- Speicherung im bestehenden `localStorage`-Schlüssel (`nihongo-stufen-v1`), Feld `progress`; der
  Sicherungscode enthält `progress` komplett und trägt die neuen Felder damit automatisch mit.
- Reine Logik testbar über `window.NihongoStufen`.
- 390 px Breite ohne horizontales Scrollen, hell/dunkel.

## Ansätze

1. **Pfad als Hauptweg (Standardreiter)** – stärkster Lern-App-Charakter, ändert aber den gewohnten Einstieg.
2. **Pfad als zusätzlicher Reiter** – nichts Bestehendes ändert sich, Pfad ist ein Angebot. **Gewählt** (Wunsch des Nutzers).

Für die Wiederholung erwogen:
- a) eigenes Fach-System nur für den Pfad – doppelte Buchführung, Reiter „Wörter“ und Pfad wüssten nichts voneinander.
- b) **vorhandene Fächer (`progress.words`) um Fälligkeitsdaten ergänzen** – ein gemeinsamer Wissensstand. **Gewählt.**

## Entwurf

### Aufteilung

- Reihenfolge der Lernobjekte je Stufe: `level.items` mit festem Startwert gemischt (`makeRng` mit Hash der
  Stufen-ID), damit Lektionen nicht alphabetisch (ああ, 会う, 青 …) sind und auf jedem Gerät gleich bleiben.
  Ausnahme Kana: in Original-Reihenfolge (Grundzeichen → が/ぱ → Kombinationen), weil die Reihen aufeinander aufbauen.
- Lektion = 8 aufeinanderfolgende Objekte, Einheit = 4 Lektionen. Letzte Lektion/Einheit darf kürzer sein.
- Einheiten heißen „Einheit 7“, Untertitel = die ersten drei Wörter der Einheit (z. B. „青 · 会う · 朝 …“).

### Fortschritt im Pfad

- `progress.path[levelId] = { l: Anzahl abgeschlossener Lektionen, u: Anzahl bestandener Einheiten-Tests }`.
- Lektion n ist offen, wenn alle Lektionen davor abgeschlossen sind und – falls sie die erste einer Einheit ist –
  der Test der vorigen Einheit bestanden ist. Abgeschlossene Lektionen kann man jederzeit wiederholen.
- Einheiten-Test offen, sobald die 4 Lektionen der Einheit abgeschlossen sind.
- Der Pfad funktioniert auch in gesperrten Stufen (wie „Ansehen und Üben geht trotzdem“).

### Lektion

1. **Vorstellen:** neue Objekte (noch nicht in `progress.words`) werden einzeln als Karte gezeigt
   (Schreibung in gewählter Schrift, Lesung, Rōmaji, Deutsch, Lautsprecher), „Weiter“. Bekannte werden übersprungen.
2. **Fragen:** je Objekt eine Frage aus `makeQuestion` (Typen wie beim Üben: Bedeutung / Schreibung, bei Kana
   Lesung / Zeichen), sofortige Rückmeldung wie im Reiter „Üben“. Falsch beantwortete kommen ans Ende der
   Schlange zurück, bis alle einmal richtig waren. Dann ist die Lektion abgeschlossen – kein Durchfallen.
3. **Ergebnis:** „x von 8 beim ersten Versuch“, XP, Knopf „Weiter im Pfad“.
- „Abbrechen“ jederzeit, nichts wird gespeichert.

### Wiederholung (Kern: wiederkehrende Lektionen)

- Neues Feld `progress.due[wordId] = "YYYY-MM-DD"`.
- Nach jeder Antwort im Pfad **und** im Reiter „Wörter“: Fach wie bisher (richtig beim ersten Versuch → +1,
  sonst → 0), dann fällig in `INTERVALS[fach]` Tagen, `INTERVALS = [1, 3, 7, 14, 30]`.
  Im Pfad zählt pro Objekt nur der erste Versuch.
- „Fällig“ = Datum ≤ heute. Im Pfad oben: „⟳ 14 Wörter fällig · Wiederholen“ für diese Stufe.
- Wiederholungs-Lektion: bis 10 fällige Objekte der Stufe, am längsten überfällige zuerst; Ablauf wie Lektion
  ohne Vorstellen.
- Ab 20 fälligen Wörtern erscheint vor dem Start einer neuen Lektion ein Hinweis von Hana („Erst
  wiederholen?“) mit beiden Knöpfen – kein Zwang.
- Alte Spielstände: Wörter mit Fach, aber ohne Datum gelten als heute fällig – aber höchstens, was in eine
  Wiederholung passt, wird angezeigt; es wird kein Datum nachträglich geschrieben, bis das Wort beantwortet ist.

### Einheiten-Test

- 12 Fragen aus den 32 Objekten der Einheit (Testmodus wie beim Aufstiegstest: Rückmeldung erst am Ende),
  ab 80 % bestanden → Stempel 合格 an der Einheit, nächste Einheit frei.
- Sind alle Einheiten einer Stufe bestanden, wird die Stufe über `applyTestResult(…, 1, 1)`-Logik als bestanden
  gewertet (nächste Stufe frei), Mochi jubelt.

### XP, Tagesziel, Serie

- `progress.xp = { total, day: "YYYY-MM-DD", today }`; `today` setzt sich bei neuem Tag auf 0.
- Lektion abgeschlossen +10, Wiederholung +5, Einheiten-Test bestanden +20. Erneutes Durchlaufen einer
  abgeschlossenen Lektion gibt ebenfalls +10 (Üben lohnt sich).
- Tagesziel `progress.goal` ∈ {10, 30, 50}, Standard 30, wählbar im Pfad. Anzeige als Balken „Heute 20 / 30 XP“.
  Beim Erreichen: Mochi gratuliert (einmal pro Tag).
- **Abweichung vom ersten Vorschlag:** Die Lerntage-Serie bleibt wie bisher (jeder Tag mit mindestens einer
  Antwort zählt), damit Mochis vorhandene Texte und Tests gültig bleiben; das Tagesziel ist ein eigenes Ziel daneben.

### Ansicht (Skizze, 390 px)

```
Heute 20 / 30 XP  ▓▓▓▓▓▓░░░   Ziel: [10][30][50]
⟳ 14 Wörter fällig                 [Wiederholen]
─────────────────────────────────────────────
合格 Einheit 1 · 青 · 会う · 朝 …        ✓✓✓✓ ✓Test
●  Einheit 2 · 雨 · 犬 · 家 …           ✓✓○○
    Lektion 3 · 8 Wörter               [Start]
○  Einheit 3 …                          gesperrt
   [Frühere Einheiten zeigen] / [Weitere zeigen]
```

- Angezeigt werden die aktuelle Einheit, 2 davor, 3 danach; Knöpfe blenden weitere ein (Liste wächst in
  Schritten, nie alle hunderte Lektionen auf einmal).

### Speicherung und Robustheit

- `normalizeProgress` ergänzt fehlende `path`, `due`, `xp`, `goal` und repariert falsche Typen (Zahlen
  begrenzen, ungültige Datumsstrings entfernen). Alter Spielstand → Pfad startet bei Lektion 1, Wissen aus
  „Wörter“ bleibt.
- „Fortschritt löschen“ setzt auch die neuen Felder zurück (über `freshProgress`).

### Tests

- Unit: Aufteilung (Größen, stabile Reihenfolge, Kana-Reihenfolge, jede Vokabel genau einmal), Freischalt-Regeln,
  Fälligkeit/Intervalle, Auswahl der Wiederholung, XP-Tageswechsel, Tagesziel, alte/kaputte Spielstände,
  Einheiten-Test besteht/fällt bei 79/80 %, letzte Einheit schaltet Stufe frei.
- E2E: Pfad öffnen, Lektion komplett spielen (falsche Antwort kommt wieder), Ergebnis und XP, Neuladen behält
  Stand, Wiederholung erscheint bei fälligem Wort (Datum per Spielstand gesetzt), Einheiten-Test mit Stempel,
  390 px ohne horizontales Scrollen, Abbrechen.
- Zufalls-Klicktest muss weiter grün sein. README und TESTPLAN aktualisieren.

## Dem Umsetzenden überlassen

Genaue CSS-Gestaltung im vorhandenen Stil, Wortlaut der Team-Sätze, interne Funktionsnamen.
