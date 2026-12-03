# Textauszüge

Ohne Optionen, statt eines normalen Codeblocks:

```auszug
Bitte die geänderten Öffnungszeiten ab Januar im Aushang ergänzen.
Die alte Fassung bleibt bis Ende Dezember gültig.
```

## E-Mail mit Auslassung und Markierung

```auszug
art: mail
titel: AW: Raumplanung Januar
autor: M. Beispiel
datum: 2026-12-02 09:41
---
Hallo zusammen,

der Besprechungsraum 2 ist ab dem 12.01. ==nur noch vormittags== frei.
Für die Teamrunde am Donnerstag weichen wir in Raum 4 aus.
[…]
Viele Grüße
M. Beispiel
```

## Zitat mit Quelle

```auszug
art: zitat
quelle: [[Leitfaden Dokumentation]], Abschnitt 3
---
Was nicht dokumentiert ist, gilt als nicht geschehen.
```

## Protokoll als Markdown

```auszug
art: dokument
titel: Auszug Protokoll Teamsitzung
format: markdown
quelle: Protokoll vom 26.11.
---
**Beschlüsse**

- Urlaubsplanung bis *15.12.* abgeben
- Neue Vorlage für Übergaben ab Januar
```

## Log, eingeklappt

```auszug
art: log
titel: Fehlermeldung Druckdienst
zeilen: 5
---
2026-12-03 08:14:02 INFO  spooler started (queue: etage-2)
2026-12-03 08:14:05 INFO  job 4711 received from WS-0213
2026-12-03 08:14:06 WARN  printer etage-2-farbe: toner low (8 %)
2026-12-03 08:14:09 ERROR job 4711 failed: paper jam in tray 2
2026-12-03 08:14:09 INFO  job 4711 moved to hold queue
2026-12-03 08:15:30 INFO  job 4712 received from WS-0188
2026-12-03 08:15:31 INFO  job 4712 printed (3 pages)
2026-12-03 08:16:02 ERROR job 4713 failed: paper jam in tray 2
```

## Webseite mit Link

```auszug
art: web
quelle: Beispiel-Wiki
link: https://example.org/wiki/besprechungen
farbe: grün
---
Eine Besprechung ohne Tagesordnung ist ein Gespräch.
```

## Tippfehler in den Optionen

```auszug
---
titel: Chatverlauf
art: chat
farbee: blau
---
[09:12] Anna: Ist der Beamer in Raum 4 schon da?
[09:14] Ben: Ja, seit gestern.
```
