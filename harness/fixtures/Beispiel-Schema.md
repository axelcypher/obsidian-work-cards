# Benennungsschemata

```schema
titel: Planblätter (PDF-Ausgabe)
muster: <PRJCODE> [BAUA] <PLANNR> <DATUM> <PLANNAME>
beispiel: HSA BAUA GP-01 261203 Lageplan
beispiel: HSA EP-03 261120 Grundriss EG
endung: .pdf
seit: 2026-12-03
quelle: [[Projektordnerstruktur#8.3 Planblätter (PDF-Ausgabe)]]
---
PRJCODE: Projektcode, 3–4 Zeichen | [A-Z0-9]{3,4} | HSA
BAUA: nur bei eingereichten Plänen
PLANNR: Phase und Blattnummer | (BP|EP|GP|AP)-\d{2} | GP-01
DATUM: Erstellungsdatum JJMMTT | \d{6} | 261203
PLANNAME: Layoutname, Klartext | .+ | Lageplan
```

## Datei allgemein, zwei optionale Bausteine

```schema
titel: Dateien allgemein
muster: <PROJEKT_CODE> [<PLANUNGS_PHASE>] [<ANTRAGSART>] <DATUM> <DOKUMENT_NAME>
beispiel: O12 GP BAUA 261120 in Bearbeitung
beispiel: O12 GP DENK 260526 Untersuchung
beispiel: H14 260512 Telefonnotiz
beispiel: H14 BAUA Telefonnotiz
hinweis: Phase und Antragsart nur angeben, wenn das Dokument dazugehört.
---
PROJEKT_CODE: Projektcode | [A-Z]{1,3}\d{0,2}
PLANUNGS_PHASE: Leistungsphase | BP|EP|GP|AP | GP
ANTRAGSART: Antragsart, **vor** dem Datum | BAUA|BVA|ENTW|DENK|FÖR|ABBR|ABG | BAUA
DATUM: JJMMTT | \d{6} | 261120
DOKUMENT_NAME: Klartext
```

## Mail, Rechnung, veraltet

```schema
titel: Mail eingehend
muster: <PROJEKT_CODE> von <ABSENDER> <DATUM> <KURZBESCHREIBUNG>
beispiel: WKH von Küpper 250912 Am Wiesenkirchhof 3
endung: .msg
---
ABSENDER: Nachname oder Firma
DATUM: Eingangsdatum JJMMTT | \d{6}
```

```schema
titel: Rechnung
muster: <PROJEKT_CODE> <RECHNUNGS_NUMMER> <DATUM> {R\|AB\|SR} <RECHNUNGS_NAME>
beispiel: WKH R014 261203 AB 2. Abschlag Rohbau
---
RECHNUNGS_NUMMER: laufende Nummer der Rechnungsliste | R\d{3} | R014
CODE: R = Rechnung; AB = Abschlagsrechnung; SR = Schlussrechnung
```

```schema
titel: Planblatt (bisher)
status: veraltet
muster: <KÜRZEL> <PHASE> <YYMMDD> <PHASE>-<NN> <Blattinhalt>
beispiel: H14 GP 261023 GP-01 Lageplan
---
PHASE: Leistungsphase | BP|EP|GP|AP
```

```schema
titel: Publisher (Archicad)
status: entwurf
muster: <PROJECT_CODE> <SUBSETID> <YEARSHORT><MONTHNUMBER><DAYOFMONTH> <SourceID> <SourceItemName>
beispiel: HSA 01 261203 A-01 Lageplan
trenner: aus
---
YEARSHORT: Jahr, zweistellig | \d{2}
MONTHNUMBER: Monat | \d{2}
DAYOFMONTH: Tag | \d{2}
```
