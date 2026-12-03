# Ordnerstrukturen

```ordner
titel: Projektordner
wurzel: Z:\Projekte\<KÜRZEL> <Kurzbeschreibung>\
abschliessend: ja
quelle: [[Projektordnerstruktur#2.1 Erste Ebene]]
---
00 Projektorganisation/
01 Verträge/
02 Korrespondenz/
03 Planung/
04 Fachplanung/  -- Statik, TGA, Brandschutz
05 Behörden/
06 Ausschreibung/
07 Bauleitung/
08 Kosten/
09 Fotos/ [opt]
<KÜRZEL> Projektdaten.oap [pflicht]
```

```ordner
titel: Planung
wurzel: <KÜRZEL> <Kurzbeschreibung>\
einklappen: 3
---
Planung/
  01 Grundlagenermittlung/
    _archiv/
    Bestand/        -- Fremdunterlagen, Aufmaß, Kataster als Eingangsdaten
    pdf/
      _archiv/
  02 Entwurfsplanung/
    _archiv/
    pdf/
    <KÜRZEL> EP Entwurf.pln
  Berechnungen/
    _archiv/
    <KÜRZEL> GRZ GFZ.xlsm
    Wohnflächen.xlsx [alt]
  Verknüpfung Server.lnk
  …
```

## Gewerke in Spalten

```ordner
titel: Gewerke
spalten: 2
---
Gewerke/
  01 Baustelleneinrichtung/
  02 Erdarbeiten/
  03 Mauerarbeiten/
  04 Beton- und Stahlbetonarbeiten/
  05 Zimmerarbeiten/
  06 Dachdeckungsarbeiten/
  07 Klempnerarbeiten/
  08 Putz- und Stuckarbeiten/
  09 Fliesenarbeiten/
  10 Estricharbeiten/
```

## Richtig und falsch nebeneinander

```ordner
titel: Sammelprojekte eines Bauherrn
---
status: richtig
---
Z:\Projekte/
  JJ Joachim Jatzkowski/
    JJ H24 Höggenstraße MFH/
===
status: falsch
---
Z:\Projekte\JJ H24 Höggenstraße MFH/
Z:\Projekte\H24 Höggenstraße MFH Jatzkowski/
```

## Aus einem alten Baum

```ordner
titel: Ausschnittmappe
---
Ausschnitte/
├── 01 Details/
│   ├── Dach.pln
│   └── Sockel.pln
└── 02 Schnitte/
```
