# Abläufe

```ablauf
titel: Rechnung mit Auftrag
typ: schritte
quelle: [[Kosten und Rechnungen#4.1 Ablauf]]
---
Ausschreibung: Leistungsverzeichnis des Büros, Zahlungsbedingungen in den Vorbemerkungen
Auftrag: Bauleistungsauftrag + Auftrags-LV; Auftragssumme = geprüftes Angebot nach Nachlass
Rechnungseingang: nächste laufende Nummer der Rechnungsliste (`R` + dreistellig)
Prüfung: Positionen abhaken, Abweichungen handschriftlich
  - Mengen gegen Aufmaß
  - Preise gegen Auftrags-LV
? Rechnung ohne Auftrag
  ja: Prüfstempel direkt auf der Rechnung, Freigabe brutto ohne Abzüge
  nein: weiter
Zahlungsfreigabe: Blatt je Freigabe in der Mappe des Gewerks
! Freigabe immer kumuliert rechnen
Prüfstempel: von Hand, freigegebener Betrag [zu bestätigen]
Scan und Ablage: ein PDF je Rechnung beim Gewerk
Kostenkontrolle: Zeile in Rechnungsliste und Gewerkeblatt
```

```ablauf
titel: Kurzfassung
richtung: waagerecht
---
Ausschreibung → Auftrag → Rechnung → Prüfung → Freigabe → Kostenkontrolle
```

## Rechenweg

```ablauf
titel: Rechenweg der Zahlungsfreigabe
typ: rechenweg
beispiel: ja
---
  Netto-Forderung (geprüft, kumuliert)      | 10.000,00
− Nachlass (lt. Auftrag)          = 1. Zwischensumme | 2 %
+ MwSt. 19 %                      = Brutto-Freigabesumme
− Gemeinkostenumlage 0,5 %        = 2. Zwischensumme
− Sicherheitseinbehalt            = 3. Zwischensumme | 5 %
− Skonto (falls vereinbart)       = Endsumme | 0 %
− bereits freigegebene Überweisungsbeträge = Zahlungsfreigabe / Überweisungsbetrag | 3.000,00
```

```ablauf
titel: Umlage brutto oder netto
typ: rechenweg
beispiel: ja
status: zu bestätigen
---
titel: Umlage brutto (Bestand)
---
  Netto-Forderung | 10.000,00
+ MwSt. 19 % = Brutto
− Umlage 0,5 % = Auszahlung | | 11.840,00
===
titel: Umlage netto (Empfehlung)
---
  Netto-Forderung | 10.000,00
− Umlage 0,5 % = Netto nach Umlage
+ MwSt. 19 % = Auszahlung
```

```ablauf
titel: Abschluss Berechnung
typ: rechenweg
---
  Brutto gesamt
− Abzug 3 % = Netto gesamt
```
