# Testplan – Nihongo Stufen (日本語ステップ)

## Was die App können muss (und was deshalb getestet wird)

| Bereich | Risiko, wenn es kaputt ist | Testart | Abdeckungsziel |
|---|---|---|---|
| Schriftumwandlung (Hiragana ↔ Katakana, Rōmaji, Kanji/Furigana) | Falsche Schreibweise wird als „richtig“ gelernt | Unit | 100 % der Funktionen, alle 104 Kana (Grundzeichen, が/ぱ-Reihen, Kombinationen) |
| Vokabeldaten (~7.700 Wörter) | Fehlende Felder, doppelte Wörter, Wort in zwei Stufen, falsche Rōmaji | Unit (Datenprüfung) | Jeder Eintrag jeder Stufe + Rōmaji-Stichproben |
| Fragen-Generator | Doppelte Antwortoptionen, keine/mehrere richtige Antworten, Synonyme als „falsche“ Antwort, zu langsam bei 2.600 Wörtern | Unit, eigenschaftsbasiert (200 Zufalls-Seeds × alle Stufen × alle Schriften) | Alle Kombinationen |
| Bestehen & Freischalten | Stufen werden fälschlich frei oder gesperrt; Fortschritt geht verloren | Unit | Alle Grenzfälle (79 %/80 %, letzte Stufe, Einstufung, Rückstufung) |
| Lernpfad (Einheiten, Lektionen, Wiederholung, XP) | Wort fehlt im Pfad oder steht doppelt, Lektion bleibt hängen, falsche Antwort kommt nicht wieder, Wiederholung kommt zu früh/nie, Einheit wird fälschlich frei, alter Spielstand verliert Fortschritt, Reiterleiste passt am Handy nicht | Unit + E2E | Jede Stufe vollständig aufgeteilt; Freischalt-Regeln; Intervalle 1/3/7/14/30 Tage; fällige Auswahl; XP-Tageswechsel; alte und kaputte Spielstände; Lektion, Wiederholung, Einheiten-Test (bestanden/nicht bestanden/letzte Einheit), Abbrechen, 360 und 390 px |
| Wörter lernen (Lernkartei) | Gekonnte Wörter fallen zurück, nicht gewusste gehen zwischen tausenden neuen Wörtern unter, Runde endet nie | Unit + E2E | Fach hoch/runter, Wiederholung in der Runde, nächste Runde: schwache zuerst + mind. 2 neue |
| Wortliste (Suche, Seiten) | Liste mit 2.600 Einträgen zu langsam, Suche findet „gakko“ nicht für gakkō, Fokus springt aus dem Suchfeld | E2E | Rōmaji ohne Längenstrich, Deutsch, Kana, leeres Ergebnis, „Weitere anzeigen“ |
| Aussprache (Lautsprecher-Knopf) | Falsche Lesung wird vorgelesen (Kanji statt Kana), Ton verrät im Test die Lösung, Absturz ohne Sprachausgabe | E2E mit Sprachausgabe-Stub | Zeichen + Wörter, Tempo, alle Stellen mit Knopf, Geräte ohne japanische Stimme / ohne Sprachausgabe |
| Kanji-Bausteine (alle 2.136 Jōyō-Kanji + weitere aus den Wörtern = 2.284, verschachtelt) | Kanji ohne Eintrag, kaputte Strichpfade, Baustein hebt falsche Striche hervor, Unterteil liegt nicht in seinem Baustein, Bruchstücke als Unterteile, Erklärung nennt ein Zeichen, das nicht antippbar ist, Baustein ohne Namen, Ansicht springt beim Antippen nach oben | Unit (Datenprüfung) + E2E | Jedes Kanji aller Wörter + 314 Jōyō-Kanji ohne Wort; jeder Strichpfad (Befehle, Zeichenfeld); Bausteine + Einzelstriche = alle Striche (gemeinsame Striche wie in 果 erlaubt); keine Bruchstücke; jedes Zeichen in Klammern der Erklärung ist ein Baustein; Unterbausteine bis in jede Tiefe; Öffnen, Hervorheben, Unterteile, Einzelstriche, Strichfolge, Weiterklicken, Zurück, Schließen, Tastatur |
| Lern-, Übungs- und Testablauf | Nutzer hängt fest, Test zeigt Lösungen vorab | E2E (Playwright) | Kritische Pfade: bestehen, durchfallen, Schrift wechseln |
| Speicherung | Fortschritt weg nach Neuladen; Absturz bei blockiertem/kaputtem Speicher | E2E | Neuladen, private Fenster, beschädigte Daten, alter Spielstand ohne Wörter-Fortschritt |
| Darstellung | Horizontales Scrollen am Handy, unsichtbare Elemente | E2E + 1 Screenshot pro Release | 390 px und Desktop, hell/dunkel |

Bewusst **nicht** automatisiert getestet: Schriftart-Laden von Google Fonts, reine Farb-/Abstandsdetails.

## Pyramide

- **68 Unit-Tests**: schnell, reine Funktionen (`toKata`, `displayText`, `buildQuiz`, `applyTestResult`, `answerWord`, `pathUnits`, `scheduleWord`, `dueItems` …)
- **92 E2E-Tests**: echter Browser, klicken wie ein Nutzer
- **Manuell (vor jeder Veröffentlichung, ~5 Min.)**: siehe Checkliste unten

## Ausführen

```bash
npm install
npx playwright install chromium
npm test               # tests/run-tests.js
npm run test:zufall    # tests/monkey.js
```

Beide beenden sich mit Code 1, wenn etwas fehlschlägt. Auf GitHub laufen sie bei jedem Push und Pull Request automatisch (`.github/workflows/tests.yml`).

## Beispiel-Testfälle (Auszug)

| # | Gegeben | Wenn | Dann |
|---|---|---|---|
| U1 | alle 46 Hiragana | → Katakana → Hiragana | identisch zum Ausgangszeichen |
| U2 | Wort 今日 | Anzeige in jeder Schrift | 今日 / 今日 / きょう / キョウ / kyō |
| U3 | jede Stufe, jede Schrift, 200 Seeds | Quiz erzeugen | je 4 verschiedene Antworten, genau 1 richtig |
| U3b | Frage „ji“ (richtige Antwort ぢ) | Quiz erzeugen, 400 Seeds | じ steht nie als falsche Antwort daneben (klingt gleich) |
| U4 | Test mit 12 Fragen | 9 richtig / 10 richtig | nicht bestanden / bestanden |
| U5 | neuer Nutzer | Einstufungstest N3 bestanden | Kana, N5, N4, N3 bestanden; N2 offen |
| U6 | N5 schon bestanden (100 %) | Wiederholung mit 25 % | Bestwert bleibt 100 %, nichts wird gesperrt |
| E1 | Kana-Test | alle Antworten falsch | Stempel 不合格, N5 bleibt gesperrt |
| E2 | Kana-Test | alle richtig | Stempel 合格, N5 offen, bleibt nach Neuladen offen |
| E3 | Prüfung läuft | Antwort anklicken | keine Rückmeldung bis zum Ende (beim Üben: sofort) |
| E4 | Speicher blockiert | App benutzen | keine Fehler, App funktioniert |
| W1 | Wort in Fach 3 | „Nicht gewusst“ | Fach 0, kommt in derselben Runde 2 Karten später wieder |
| W2 | Wort in Fach 4 | „Gewusst“ | bleibt in Fach 4 (Obergrenze) |
| W3 | 3 schwache Wörter, Rest sicher | neue Runde | die 3 schwachen kommen zuerst |
| W4 | 1 Wort verpasst, dann alles gewusst | Runde zu Ende | 7 von 8 „beim ersten Versuch“ |
| P1 | neue Kana-Lektion, erste Antwort falsch | Lektion zu Ende spielen | Frage kommt wieder (9 Fragen), „7 von 8 beim ersten Versuch“, Lektion 2 frei, +10 XP, bleibt nach Neuladen |
| P2 | Wort in Fach 1, gestern fällig | Wiederholung, richtig | Fach 2, fällig in 7 Tagen, +5 XP, nichts mehr fällig |
| P3 | 20 Wörter fällig | neue Lektion starten | Hana fragt: „Erst wiederholen“ oder „Trotzdem neue Lektion“ – beides geht |
| P4 | Einheiten-Test, 9 / 12 bzw. 10 / 12 | Auswertung | nicht bestanden / bestanden; letzte Einheit bestanden → ganze Stufe bestanden |
| A1 | Wort 水, Ansicht „nur Kanji“ | Lautsprecher | gesprochen wird „みず“ auf ja-JP |
| A2 | Tempo „Langsam“ | Lautsprecher | Sprechgeschwindigkeit 0,6, bleibt nach Neuladen |
| A3 | Prüfung läuft | – | kein Lautsprecher sichtbar |
| A4 | Gerät ohne japanische Stimme | Lautsprecher | Hinweis, wie man die Stimme installiert |
| A5 | Ansage startet nicht innerhalb 2,5 s (z. B. Desktop-App, stumm) | Lautsprecher | Hinweis mit Ursachen und Lösungen |
| K1 | Kanji 酒 | Daten lesen | Bausteine 氵 (links) + 酉 (rechts), Erklärung nennt Wasser |
| K2 | Kanji 休 geöffnet | Baustein 亻 antippen | 2 Striche hervorgehoben, Rest abgeblendet, Liste „kommt auch vor in“; erneut tippen hebt auf |
| K3 | 休 → Baustein 木 → „Kanji 木 ansehen“ | „← 休“ | wieder bei 休; Esc und Klick auf Hintergrund schließen |
| K4 | Kanji 語 | Baustein 吾 → Unterteil 五 | 4 Striche hervorgehoben, Pfad „語 › 吾 › 五“, Nachbarteil 口 direkt wählbar; erneut tippen → zurück zu 吾 |
| K5 | Kanji 器, Fenster nach unten gescrollt | Baustein antippen | Scroll-Position bleibt |
| K6 | alle Strichpfade | Befehle prüfen | jede Zahlengruppe passt zum Befehl, alle Punkte im Zeichenfeld (fing den Fehler mit zusammengeklebten Zahlen bei 満, 医 … ab) |
| E6 | Aufstiegstest läuft | anderen Reiter öffnen | Test wird abgebrochen (kein Nachschlagen) |
| K7 | Kanji 果 | Baustein 田 antippen | der Mittelstrich (gehört zu 田 und 木) leuchtet in der Farbe von 田; Hinweis „hier kein Feld, sondern die Frucht“ |
| K8 | Kanji 鳥 | Daten / Ansicht | 灬 trägt den Hinweis „kein Feuer, sondern die Füße“, die grauen Striche heißen „Kopf, Auge und Körper des Vogels“ |
| K9 | Stufe N1, Reiter Kanji | – | zweites Raster mit 314 weiteren Jōyō-Kanji; deren Fenster sagt „in keinem Wort der Liste“ statt einer Stufe |
| R1 | Spielstand `{progress:{unlocked:99}}` (ohne passed/best) | App laden, Test starten | kein Absturz, alle Stufen offen |
| T1 | Laden-Team | sechsmal „Nächster Tipp“ | Hana, Neji, Mochi, Tetsu, Oto und Kuro je einmal, sechs verschiedene Tipps, passendes Bild |
| T6 | Stufe N4 offen, fester Tag | N4 öffnen, neu laden, wieder öffnen | Kuro nennt ein Wort aus N4 mit Lesung und Bedeutung, am selben Tag dasselbe; sein Lautsprecher lässt ihn stehen |
| T7 | frische App | ersten Lautsprecher antippen, dann weiterblättern und erneut antippen | erst Oto mit Aussprache-Tipp, danach übernimmt Oto nicht mehr |
| S5 | Sicherungsbox offen | „Code kopieren“, sofort „Schließen“ | keine Fehlermeldung durch die späte Rückmeldung (vom Zufalls-Klicktest gefunden) |
| T2 | gestern geübt, 4 Tage in Folge | App öffnen, ein Wort beantworten | Mochi nennt „4 Tage in Folge“; danach Serie 5 mit heutigem Datum |
| T3 | letzter Lerntag vor 3 Tagen | App öffnen, eine Frage beantworten | kein „in Folge“, Serie startet bei 1 |
| T4 | Aufstiegstest | alles richtig / alles falsch | Mochi jubelt mit „100 %“ / tröstet und verweist auf „Zum Wiederholen“ |
| T5 | Laden-Team ausgeblendet | Seite neu laden | bleibt schlafend; „Laden-Team aufwecken“ holt es zurück |
| S1 | Speichern vom Browser blockiert | Stufe wählen | ein Hinweis erscheint, nach „OK“ nicht erneut |
| S2 | Stand als Datei gesichert | in frischem Browser laden | Stufen, Bestwerte und Lernkartei identisch, auch nach Neuladen |
| S3 | kaputter Sicherungscode | „Code übernehmen“ | Meldung „lässt sich nicht lesen“, Fortschritt unverändert |
| S4 | App öffnen | alle Netzwerk-Anfragen mitschneiden | keine Anfrage an fremde Server (keine Google-Schriften) |
| N1 | Linie M10,50→90,50 | genau / zittrig / umgekehrt / 30 daneben nachfahren | richtig / richtig / „falsche Richtung“ / falsch |
| N2 | 休 im Übungsblatt | alle 6 Striche mit der Maus nachfahren | jeder Strich zählt, „Geschafft! Ganz ohne Fehler.“, Hana lobt |
| N3 | 休, Strich 1 | umgekehrt / 35 daneben / Strich 2 zuerst | „Richtung“ / „beginnt am Punkt“ mit Startpunkt / „zuerst kommt Strich 1“; der Strich zählt nicht |
| N4 | „Ohne Vorlage“ | zwei Fehlversuche | keine graue Vorlage; nach dem zweiten Fehlversuch wird der Strich vorgezeichnet |
| N5 | Kana-Karte | あ und きゃ nachzeichnen | あ mit 3 Strichen; bei きゃ erst き, dann ゃ |
| N6 | Toleranz (Handprüfung) | 82 Striche aus 10 Zeichen versetzt, zittrig, 15 % größer / 20 daneben | alle erkannt / alle abgelehnt |
| E5 | Handy 390 px | alle Stufen × alle Reiter (inkl. Wörter, Kanji) und die Kanji-Ansicht | kein horizontales Scrollen, Reiterleiste vollständig sichtbar |

## Manuelle Checkliste

- [ ] Auf einem echten Handy (iOS Safari + Android Chrome) öffnen: Furigana sind lesbar, Kanji werden nicht als Kästchen angezeigt
- [ ] Dunkelmodus: alle Texte lesbar
- [ ] Aussprache wirklich anhören (Windows/Edge, iPhone, Android): Stimme klingt japanisch, ein paar Zeichen und Wörter stichprobenartig prüfen. Die automatischen Tests prüfen nur, *was* an die Stimme geschickt wird, nicht wie es klingt.
- [ ] Nach dem Veröffentlichen: `npm run test:live` (alle Tests gegen https://leonyx23.github.io/Japanisch-lernen/)
- [ ] Zufalls-Klicktest (`tests/monkey.js`, läuft auch automatisch; 6 × 4.000 Klicks auf 390/800/1200 px, hell/dunkel): keine JS-Fehler, kein „undefined“/„NaN“, kein horizontales Scrollen
- [ ] Kanji-Erklärungen stichprobenartig gegen ein Kanji-Lexikon prüfen (sie sind als Merkhilfen formuliert und vereinfachen die Herkunft teils)
- [ ] Neue Vokabeln: Lesung und Bedeutung mit einem Wörterbuch (z. B. jisho.org) gegenprüfen

## Lücken / nächste Schritte

1. **Inhaltliche Richtigkeit**: Wörter, Lesungen und Stufen stammen aus „open-anki-jlpt-decks“ (MIT-Lizenz); die deutschen Bedeutungen sind aus dem Englischen übersetzt und nicht einzeln gegengeprüft. Der Code prüft nur Form, nicht Inhalt: Ob 懸念 wirklich „けねん“ heißt, kann nur ein Mensch oder ein Wörterbuchabgleich sicherstellen. Mit wachsender Wortliste empfiehlt sich ein Abgleich gegen eine offene Wörterbuch-Datei (JMdict).
2. **Barrierefreiheit**: noch kein automatischer Check (z. B. axe-core) – sinnvoll als nächster E2E-Test.
3. **Wortlisten** sind gewachsen (22–40 Wörter pro Stufe), bleiben aber eine Auswahl. Jedes neue Wort sollte einmal gegen ein Wörterbuch geprüft werden (siehe Checkliste).
4. **Klangqualität der Aussprache** hängt von der Stimme des Geräts ab und lässt sich nicht automatisch testen. Für garantiert gleiche Aussprache überall wären aufgenommene Audiodateien nötig.
5. **Zeitbasierte Wiederholung** ist da (Lernpfad): Die Logik bekommt das Datum als Parameter und ist damit ohne echte Uhr getestet (Intervalle, Monats-/Jahreswechsel, XP-Tageswechsel). Daten sind lokale Kalendertage. Noch nicht automatisch getestet: eine offene Seite, die über Mitternacht läuft, und Reisen über Zeitzonen (dann kann eine Wiederholung einen Tag früher oder später kommen).
