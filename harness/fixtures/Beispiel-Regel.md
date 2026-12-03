# Regeln

```regel
titel: Alles Eingereichte bekommt BAUA
status: festgelegt
seit: 2026-12-03
quelle: [[Protokoll]] 2026-12-03 10:50
offen: Abstimmung mit den Kollegen
richtig: H14 BAUA 261103 Anlage Abweichungsantrag
falsch: H14 GP 261103 Anlage Abweichungsantrag
---
Alles, was eingereicht wird (Anlagen, Erläuterungen, Anschreiben, nachbarschaftliche Zustimmungen, Berechnungen), erhält im Dateinamen einheitlich `BAUA`, nicht `GP`.
```

```regel
titel: Schlusssatz in Anschreiben
status: festgelegt
format: text
richtig: Für Rückfragen stehen wir Ihnen gerne zur Verfügung.
falsch: Bei Rückfragen stehen wir Ihnen jederzeit gerne zur Verfügung und verbleiben mit freundlichen Grüßen.
bezug: [[Schreibstil und Dokumentformate#9 Schlusssatz]]
---
Der Schlusssatz steht allein in einer Zeile vor dem Gruß.
```

```regel
titel: Bisheriges Planschema
status: veraltet
seit: 2026-12-03
ersetzt: <KÜRZEL> <PHASE> <YYMMDD> <PHASE>-<NN> <Blattinhalt>
richtig: HSA BAUA GP-01 261203 Lageplan
falsch: H14 GP 261023 GP-01 Lageplan
---
Das Schema mit doppelter Phase wird nicht mehr verwendet.
```

## Kompakt als Liste

```regel
titel: Umlage netto statt brutto
status: empfehlung
ansicht: zeile
quelle: [[Kosten und Rechnungen#4.10 Umlage netto]]
---
Die Gemeinkostenumlage wird auf die Netto-Summe gerechnet.
```

```regel
titel: Ebenenkombination 02.2 Ansichten
status: zu prüfen
ansicht: zeile
---
Prüfen, ob die Kombination noch gebraucht wird.
```

```regel
titel: Bestand aller Projekte
status: erhoben
ansicht: zeile
offen: Projekte vor 2015 fehlen
---
Aus dem Bestand erhoben.
```

```regel
titel: Gewerke-Nummern zweistellig
status: offen
offen: Wer pflegt die Liste?
offen: Gilt das auch für Sammelprojekte?
---
Noch nicht entschieden.
```
