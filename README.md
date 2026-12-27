# Work Cards

> **Private plugin.** Maintained by [axelcypher](https://github.com/axelcypher) for my own use.
> It is not published in the Obsidian community plugin directory.

Cards for work notes, written as code blocks. The sister plugin of
[Homelab Views](https://github.com/axelcypher/obsidian-homelab-views), but for work, not the homelab.
All UI text is German.

| Card | Block | For |
|---|---|---|
| [Textauszug](#textauszug) | `auszug` / `excerpt` | quoted or cut-out text (e-mail, document passage, chat, log) with title, author, source, date |
| [Schema](#schema) | `schema` / `naming` | naming schemes such as `<PRJCODE> [BAUA] <PLANNR> <DATUM> <PLANNAME>`: fields, legend, coloured examples |
| [Regel](#regel) | `regel` / `rule` | one decision of a style guide with status, date, source, open points, right/wrong pair |
| [Farben](#farben) | `farben` / `colors` | colour swatches with name, hex/RGB value, usage, contrast |
| [Ordner](#ordner) | `ordner` / `tree` | folder trees with comments, required/optional entries, right/wrong trees side by side |
| [Vorlagen](#vorlagen) | `vorlagen` / `templates` | office templates as tiles or table: program, status light, app, storage place, successor |
| [Ablauf](#ablauf) | `ablauf` / `flow` | workflows as numbered steps with decisions and notes, or a calculation like a written sum |
| [Seite](#seite) | `seite` / `page` | a page drawn to scale: margins, texts on their baselines, logo, bars; two variants compared |
| [Schrift](#schrift) | `schrift` / `type` | type specimen: one row per type level in true proportion, mm and pt; two variants compared |

Existing code blocks are never changed automatically; commands turn one into a card on request.
All cards share the same rules for options (see [When are lines options?](#when-are-lines-options)).

![Text excerpts in light and dark](docs/preview.png)

## Textauszug

Simplest form – just the text:

````markdown
```auszug
Bitte die geänderten Öffnungszeiten ab Januar im Aushang ergänzen.
Die alte Fassung bleibt bis Ende Dezember gültig.
```
````

With options above a line `---`:

````markdown
```auszug
art: mail
titel: AW: Raumplanung Januar
autor: M. Beispiel
datum: 2026-12-02 09:41
---
Hallo zusammen,

der Besprechungsraum 2 ist ab dem 12.01. ==nur noch vormittags== frei.
[…]
Viele Grüße
```
````

`excerpt` works as block name, too. Every option has a German and an English spelling.

| Option | English | Value | Default |
|---|---|---|---|
| `titel` | `title` | text in the head | name of the kind |
| `art` | `kind` | see kinds below | `text` |
| `autor` | `author` | text, bold in the footer | – |
| `quelle` | `source` | Markdown, e.g. `[[Protokoll 26.11.]], S. 2` | – |
| `link` | `url` | `https://…`, shown as ↗ (or as host name without `quelle`) | – |
| `datum` | `date` | `2026-12-03` or `2026-12-03 14:30` is shown as `03.12.2026, 14:30`; anything else as written | – |
| `format` | `format` | `text` (keeps line breaks, wraps), `markdown` (rendered by Obsidian), `mono` (monospace) | by kind |
| `zeilen` | `lines` | collapse after this many lines, with a “Ganzen Text zeigen” button; `0` = never | setting |
| `farbe` | `color` | `akzent`, `grau`, `blau`, `grün`, `gelb`, `orange`, `rot`, `lila`, `pink`, `türkis` | by kind |
| `kopieren` | `copy` | `ja` / `nein`: copy button in the head | setting |
| `umbruch` | `wrap` | `ja` / `nein`: wrap long lines | `ja`, for `mono` `nein` |

Kinds (`art`) set icon, label, colour and format:

| `art` | Label | Colour | Format |
|---|---|---|---|
| `text` | Textauszug | accent | text |
| `zitat` (`quote`) | Zitat | lila, italic | text |
| `mail` (`e-mail`) | E-Mail | blau | text |
| `chat` (`nachricht`) | Chat | grün | text |
| `dokument` (`document`) | Dokument | orange | text |
| `web` (`webseite`) | Webseite | türkis | text |
| `notiz` (`note`) | Notiz | gelb | text |
| `code` | Code | grau | mono |
| `log` (`protokoll`) | Log | grau | mono |

In the `text` format:
- `==text==` is highlighted.
- A line that only contains `[…]`, `[...]`, `(…)`, `…` or `...` is drawn as an omission mark
  (also in `mono`).
- The copy button copies the text as shown (without `==`; omissions as `[…]`).

### When are lines options?

The text of an excerpt may itself contain `---` or lines like `Von: …`, so the split is strict:

- **Short form:** the lines above the first `---` are options only if *every* line is
  `option: value` with an option from the table. An e-mail header like `Von: …` / `An: …` above a
  `---` therefore stays text.
- **Explicit form:** if the block starts with `---`, everything up to the next `---` is options.
  Unknown options and invalid values are then listed in the card (orange) instead of silently
  turning into text.

Values run to the end of the line; `titel: AW: Termin` needs no quotes.

### Commands and context menu

- **Textauszug einfügen (Auswahl einpacken)** – wraps the selection in an excerpt block (with a
  longer fence if the selection contains ```` ``` ````), or inserts an empty block with `titel:` and
  `quelle:` and puts the cursor into the text. A selection within a line is moved to lines of its own.
- **Codeblock unter dem Cursor in Textauszug umwandeln** – renames the block under the cursor;
  blocks with a programming language get `art: code` so they stay monospace.

Both are in the editor's context menu, too (“Als Textauszug einpacken” with a selection,
“In Textauszug umwandeln” inside a code block).

### Settings

| Setting | Default | |
|---|---|---|
| Kopierknopf zeigen | on | per block: `kopieren` |
| Lange Auszüge kürzen ab | 0 (never) | per block: `zeilen` |
| Name beim Einfügen | `auszug` | block name the insert command writes; both names are always read |

## Schema

Draws a naming scheme as fields: placeholders in their own colour, fixed text neutral, optional
parts dashed. Examples are split against the pattern and every part is underlined in the colour of
its element; hovering a field, an example part or a legend row highlights the element everywhere.

````markdown
```schema
titel: Planblätter (PDF-Ausgabe)
muster: <PRJCODE> [BAUA] <PLANNR> <DATUM> <PLANNAME>
beispiel: MSA BAUA GP-01 261203 Lageplan
beispiel: MSA EP-03 261120 Grundriss EG
endung: .pdf
---
PRJCODE: Projektcode, 3–4 Zeichen | [A-Z0-9]{3,4} | MSA
BAUA: nur bei eingereichten Plänen
PLANNR: Phase und Blattnummer | (BP|EP|GP|AP)-\d{2} | GP-01
DATUM: Erstellungsdatum JJMMTT | \d{6} | 261203
PLANNAME: Layoutname, Klartext | .+ | Lageplan
```
````

Pattern (`muster`):

| Written | Meaning |
|---|---|
| `<NAME>` | placeholder, required |
| `[<NAME>]` | placeholder, optional |
| `TEXT` | fixed text, required (case matters) |
| `[TEXT]` | fixed text, optional, e.g. `[BAUA]` |
| `{A\|B\|C}` or `{NAME: A\|B\|C}` | choice of fixed values; an unnamed choice takes the name of the line that explains its values |
| space, `_`, `-`, `.` | separators; spaces are drawn as `␣` (`trenner: aus` hides them) |
| `<A><B>` | placeholders without separator form one connected group |

Lines under `---`, one per element: `NAME: Beschreibung | Prüfmuster | Beispielwert`. Only the
description is required; the check pattern is a regular expression (a `|` inside it needs no
escaping, the columns are separated by ` | ` with spaces). For a choice write the values instead:
`CODE: R = Rechnung; AB = Abschlagsrechnung; SR = Schlussrechnung`. Elements without a line are
drawn anyway (“keine Beschreibung”).

Splitting the examples: left to right, fixed text must match exactly, placeholders with a check
pattern are recognised by it (that also decides whether an optional one is there), the last
placeholder takes the rest including spaces. A value like `GP-01` is not split at `-` when the check
pattern covers it. An example that does not fit is shown with “passt nicht zum Muster ab ‚…‘”.

| Option | English | Value |
|---|---|---|
| `titel` | `title` | head |
| `muster` | `pattern` | the scheme (required) |
| `beispiel` | `example` | an example, may repeat |
| `endung` | `extension` | e.g. `.pdf`, grey after pattern and examples |
| `status` | `status` | `gültig` (default), `veraltet` (dimmed, struck through, “nicht mehr verwenden”), `entwurf` |
| `ersetzt` | `replaces` | previous pattern, shown as “statt bisher: …” |
| `seit` | `since` | `2026-12-03` → `03.12.2026` |
| `quelle` | `source` | Markdown |
| `hinweis` | `hint` | short note under the legend |
| `trenner` | `separators` | `zeigen` (default) / `aus` |
| `farbe` | `color` | as for excerpts |
| `kopieren` | `copy` | copy button for the pattern text |

Commands: **Schema-Karte einfügen** (a selected line with `<…>` becomes the pattern, further
selected lines examples) and **Codeblock unter dem Cursor in Schema-Karte umwandeln**.

## Regel

One rule with a status badge (colour, icon and text), date, source, open points and an optional
right/wrong pair.

````markdown
```regel
titel: Alles Eingereichte bekommt BAUA
status: festgelegt
seit: 2026-12-03
quelle: [[Protokoll]] 2026-12-03 10:50
offen: Abstimmung mit den Kollegen
richtig: M14 BAUA 261103 Anlage Abweichungsantrag
falsch: M14 GP 261103 Anlage Abweichungsantrag
---
Alles, was eingereicht wird, erhält im Dateinamen einheitlich `BAUA`, nicht `GP`.
```
````

| Option | English | Value |
|---|---|---|
| `titel` | `title` | head |
| `status` | `status` | `festgelegt` (green, default), `offen` (yellow, “Klärung nötig”), `zu prüfen` (orange), `erhoben` (blue, “aus dem Bestand erhoben, zu bestätigen”), `empfehlung` (purple), `veraltet` (grey, struck through) |
| `seit` | `since` | date |
| `quelle` | `source` | Markdown |
| `offen` | `open` | open point, may repeat |
| `richtig` / `falsch` | `right` / `wrong` | example pair, may repeat; two columns ✓ / ✗ |
| `format` | `format` | `mono` (default for the pair) or `text` (sentences) |
| `ersetzt` | `replaces` | previous rule |
| `bezug` | `refs` | further places (wikilinks), may repeat |
| `ansicht` | `view` | `karte` (default) or `zeile`: one line (badge, title, date), click opens it |
| `farbe` | `color` | default: colour of the status |
| `kopieren` | `copy` | copy button (title and text) |

The text under `---` is Markdown. Command: **Regel-Karte einfügen**.

## Farben

Colour swatches: a large colour area, name, hex and RGB value, usage. Clicking a value copies it
(Shift+click on the hex value copies RGB).

````markdown
```farben
titel: Graustufen Vorlagen
kontrast: ja
---
#767171 | Projektcode Word | Kopfzeile, 48 pt fett
A6A6A6 | Projektcode Excel | Kopfzeile der Excel-Vorlagen
#767171 ≈ A6A6A6 | Projektcode grau | two places, two values → “uneinheitlich”
```
````

One line per colour: `Wert | Name | Verwendung` (only the value is required). Values: `#RRGGBB`,
`RRGGBB` (as written in Excel), `#RGB`, `rgb(…)`. `A ≈ B` shows two values for the same purpose.

| Option | English | Value |
|---|---|---|
| `titel` | `title` | head |
| `spalten` | `columns` | `auto` (default) or a number |
| `ansicht` | `view` | `kacheln` (default) or `liste` |
| `kontrast` | `contrast` | `ja`: contrast ratio against white (W) and black (S) on the swatch |
| `status` | `status` | `gültig`, `entwurf`, `veraltet` |
| `quelle`, `hinweis`, `seit` | `source`, `hint`, `since` | footer |
| `kopieren` | `copy` | copy button for all values as text |

Command: **Farben-Karte einfügen**.

## Ordner

Draws a folder tree: folders open and close on click, files get a coloured type label, `_archiv`
folders a muted archive icon, `<placeholders>` the colours of the schema card.

````markdown
```ordner
titel: Planung
wurzel: <KÜRZEL> <Kurzbeschreibung>\
---
Planung/
  01 Grundlagenermittlung/
    _archiv/
    Bestand/        -- Fremdunterlagen, Aufmaß, Kataster als Eingangsdaten
    pdf/ [opt]
  <KÜRZEL> GRZ GFZ.xlsm [pflicht]
  Wohnflächen.xlsx [alt]
  …
```
````

One line per entry, indentation (tab or two spaces) = level. Trees drawn with `├──`/`└──` and
Markdown lists (also with 📁) are read as well.

| Written | Meaning |
|---|---|
| `Name/` | folder (also without `/` if the name has no extension) |
| `Name.ext` | file, label by extension (pdf, docx, xlsx, xlsm, pln, msg, dxf …) |
| `-- Text` | comment (Markdown), grey after the name, below it on phones |
| `[opt]` / `[pflicht]` / `[alt]` / `[link]` | only when needed (dashed) / always / old, do not use (struck through) / shortcut |
| `…` | omission |

Several trees side by side: separate them with a line `===`; each part may start with its own
options (`status: falsch` / `---`), see the fixture `harness/fixtures/Beispiel-Ordner.md`.

| Option | English | Value |
|---|---|---|
| `titel` | `title` | head; in a part: caption of that tree |
| `wurzel` | `root` | path the tree hangs from, small above it |
| `status` | `status` | `gültig`, `richtig` (green ✓), `falsch` (red ✗, “nicht zulässig”), `veraltet`, `entwurf` |
| `abschliessend` | `closed` | `ja`: “weitere Ordner auf dieser Ebene nicht zulässig” under the first level |
| `spalten` | `columns` | `2` or `3`: long lists of sibling folders break into columns |
| `einklappen` | `collapse` | collapse folders from this level on |
| `quelle`, `hinweis`, `seit` | `source`, `hint`, `since` | footer |
| `farbe`, `kopieren` | `color`, `copy` | `kopieren` copies all paths as text |

Commands: **Ordner-Karte einfügen**, **Codeblock bzw. Liste unter dem Cursor in Ordner-Karte
umwandeln** (renames a code block, wraps a list).

## Vorlagen

Office templates as tiles: program symbol (from the extension, “mit Makros” for `…m`), prefix
`VOR` / `TPL` or a lower-case abbreviation with a dot (`abc.`, shown as an old template) as badge, status light, app, storage place, predecessor/successor.
A `details` wikilink makes the whole tile clickable.

````markdown
```vorlagen
titel: Vorlagenbestand 26-11
---
VOR 26-11 Zeiterfassung.xltm
inhalt: Stundenliste, füllt Projektdaten aus `.json`
status: weit
details: [[Vorlagen/Vorlagenbestand 26-11#4.2 Zeiterfassung]]
ersetzt: abc. Zeiterfassung.xltx

TPL 26-11 GRZGFZGeschosse.xlsm
inhalt: Maß der baulichen Nutzung
app: Flächen
status: anfang
hinweis: Blätter GFZ und Vollgeschosse fehlen
```
````

One section per template, separated by a blank line; first line = file name, then `field: value`:
`inhalt`, `programm` (overrides the program from the extension), `app`, `status` (`fertig`,
`weit`, `teilweise`, `anfang`, `alt`), `ablage`, `ersetzt`, `ersetzt_durch`, `hinweis`, `details`.

| Option | English | Value |
|---|---|---|
| `titel` | `title` | head |
| `spalten` | `columns` | `auto` (default) or a number |
| `ansicht` | `view` | `kacheln` (default) or `tabelle` |
| `gruppieren` | `group` | `status`, `programm` or `app`: sub headings |
| `filter` | `filter` | filter bar for more than six templates (default `ja`) |
| `quelle`, `hinweis`, `seit` | `source`, `hint`, `since` | footer |
| `farbe` | `color` | as for excerpts |

Command: **Vorlagen-Karte einfügen**.

## Ablauf

Two kinds (`typ`): **schritte** (default) and **rechenweg**.

````markdown
```ablauf
titel: Rechnung mit Auftrag
---
Auftrag: Bauleistungsauftrag + Auftrags-LV
Prüfung: Positionen abhaken
  - Mengen gegen Aufmaß
  - Preise gegen Auftrags-LV
? Rechnung ohne Auftrag
  ja: Prüfstempel direkt auf der Rechnung
  nein: weiter
Zahlungsfreigabe: Blatt je Freigabe in der Mappe des Gewerks
! Freigabe immer kumuliert rechnen
Prüfstempel: von Hand [zu bestätigen]
```
````

Steps: `Title: text`, indented `- point`s, `? question` with indented `ja:` / `nein:` (`weiter`
continues with the next step), `! note` (warning below the step), `[offen]` / `[zu bestätigen]`
as badge. One line `A → B → C` is drawn as a chain; `richtung: waagerecht` draws the steps side by
side.

````markdown
```ablauf
typ: rechenweg
beispiel: ja
---
  Netto-Forderung | 10.000,00
− Nachlass = 1. Zwischensumme | 2 %
+ MwSt. 19 % = Brutto
− bereits freigegeben = Zahlung | 1.000,00
```
````

Calculation lines: `operator label [= result] | value | expected`. Operators `+ − × ÷`; a `%` in
the value column or in the label applies to the running total. Results are rounded per step
(`runden`, default 2); an expected value that differs is marked. Several calculations: parts
separated by `===`, each with its own `titel`.

| Option | English | Value |
|---|---|---|
| `titel` | `title` | head |
| `typ` | `type` | `schritte` or `rechenweg` |
| `richtung` | `direction` | `senkrecht` (default) or `waagerecht` |
| `beispiel` | `example` | `ja`: badge “Beispiel” |
| `runden` | `round` | decimals per step (rechenweg) |
| `status` | `status` | `gültig`, `entwurf`, `zu bestätigen` |
| `quelle`, `hinweis`, `seit` | `source`, `hint`, `since` | footer |
| `farbe`, `kopieren` | `color`, `copy` | as for excerpts |

Command: **Ablauf-Karte einfügen**.

## Seite

A page drawn to scale: paper, dashed type area with the margins measured at the edges, texts in
their real size on a visible baseline, boxes (logo, address field), bars and helper lines. Point at
an element (or tap it, or its row in the table) to see all its measures and measure lines to the
page edges.

````markdown
```seite
titel: Anlagenkopf Excel
format: A4 hoch
raender: 1,73 / 1,51 / 4,23 / 2,00
einheit: cm
ausschnitt: oben 0 bis 9
---
logo: Logo | rechts 1,50 | oben 1,10 | 7,79 × 1,32
text: <PROJEKTCODE> | links 1,81 | grundlinie 2,97 | 48 pt fett grau
text: <Bauvorhaben> | links 1,81 | grundlinie 4,75 | 12 pt fett
balken: Leistungsphase | von 6,83 bis 7,70 | grau
linie: oben 8,65 | erste Inhaltszeile
```
````

| Element | Written | Drawn |
|---|---|---|
| `text:` | `content \| links\|rechts\|mitte [distance] \| grundlinie <d> (or unten <d>) \| <size> [fett] [grau] [kursiv]` | text at its baseline; without a distance at the margin |
| `logo:` / `box:` | `name \| links\|rechts <d> \| oben\|unten <d> \| W × H` | labelled rectangle |
| `balken:` | `name \| von <d> bis <d> \| colour` | bar across the type area |
| `linie:` | `oben <d> [\| name]` | dashed helper line |

Distances in `einheit` (`cm` default, or `mm`) from the page edge named; sizes as `48 pt`, `3 mm`
or a bare number (pt).

**Comparison:** two parts separated by `===`, each with its own `titel` and `raender` (and
`format`). The second is drawn as an orange outline over the first; a table lists the difference
per element in mm (font sizes in pt), orange above `toleranz`. `vergleich: ja` may be written
above but is not needed.

| Option | English | Value |
|---|---|---|
| `titel` | `title` | head (also per part) |
| `format` | `format` | `A4 hoch` (default), `A3 quer`, `21 × 29,7` (also per part) |
| `raender` | `margins` | `left / right / top / bottom`, `sides / top-bottom` or one value (also per part) |
| `einheit` | `unit` | `cm` (default) or `mm` |
| `ausschnitt` | `crop` | `oben 0 bis 9`: only this height of the page, larger |
| `toleranz` | `tolerance` | comparison: differences above this are orange (default `1 mm`) |
| `schrift` | `font` | font family of the texts (default Arial, with a note if not installed) |
| `status` | `status` | `gültig` (default), `entwurf`, `gemessen` (“gemessen, nicht festgelegt”) |
| `quelle`, `hinweis`, `seit` | `source`, `hint`, `since` | footer |
| `farbe` | `color` | as for excerpts |

Command: **Seiten-Karte einfügen**.

## Schrift

Type specimen: one row per type level, the sample in the given font, all sizes in their true
proportion (or `anzeige: original` for real size on screen), with mm and pt.

````markdown
```schrift
titel: Schriftgrößen in Plänen
schrift: Arial
massstab: 1:100
---
Große Texte (z. B. Straßennamen im Lageplan) | 5 mm | | Musterplatz
Plantitel | 3 mm | fett | Grundriss EG
Standard | 2 mm | | Wohnen
Sehr kleine Texte (z. B. Hausnummern) | 1,3 mm | | 10
```
````

Line: `use | size | style | sample`. Size `5 mm`, `11 pt` or `11` (pt); style `fett`, `halbfett`,
`kursiv`, `grau` (combinable) or empty; an empty sample shows the use as sample. `massstab` adds the
height in the model (2 mm at 1:100 = 20 cm). If the font is not installed, a stand-in with the same
widths is used (Liberation Sans for Arial and so on) and the card says so.

**Comparison:** two parts separated by `===` (e.g. `titel: Word` and `titel: Excel`): both samples
per level side by side, levels with a different size or style marked orange with the difference
(`vergleich: ja` may be written above but is not needed).

| Option | English | Value |
|---|---|---|
| `titel` | `title` | head (also per part) |
| `schrift` | `font` | font family (default Arial; also per part) |
| `massstab` | `scale` | `1:100`: model height per level |
| `anzeige` | `view` | `proportional` (default) or `original` |
| `status` | `status` | `gültig` (default), `entwurf`, `gemessen` |
| `quelle`, `hinweis`, `seit` | `source`, `hint`, `since` | footer |
| `farbe` | `color` | as for excerpts |

Command: **Schrift-Karte einfügen**.

## Doku-Navigation

A side panel like the navigation of an online documentation, instead of the file explorer. Every
note named `_nav.md` in the vault is one **set**; the switcher at the top picks one. The folder that
holds a `_nav.md` is the set's folder, so the navigation lives next to its docs and moves with them
(for example `Gestaltungshandbuch/_nav.md`). Folders `_privat`/`_private` are never read.

```markdown
---
titel: Gestaltungshandbuch   # name in the switcher; else the first H1, else the folder name
symbol: book-open            # Lucide icon (optional)
reihenfolge: 1               # position in the switcher (lower first)
---
# Gestaltungshandbuch

Paragraphs are notes for whoever edits the file; the panel ignores them.

- [[README|Einstieg]]

## Büro und Organisation
- [[01 Büro und Organisation|Übersicht]]
  - [[Zentrale Ablageorte]]
  - [[E-Mail-Ablage]] – wohin welche Mail gehört
```

- Headings (from `##`) are sections, the first `#` heading names the file. A line `---` starts a
  section without a title. `title`, `icon`, `order`, `readonly` work as well.
- List items make the tree by indentation; an item with a wikilink or Markdown link opens it, text
  after ` – ` becomes the tooltip, items without a link are groups. `[[Note#Heading]]` opens the heading.
- Links resolve like any link from the `_nav.md`. Links without a note are marked (“Links ohne Notiz”
  with the line number; a click opens the `_nav.md`).
- Click opens (Ctrl/Cmd or middle click: new tab), hover previews, right click shows the file menu. The
  open note is highlighted and its branch opened; with “Set folgt der Notiz” a visible panel switches to
  the tab of the set of the note's folder. Filter field, open/close all, edit the `_nav.md`.
- One tab per set: every `_nav.md` gets its own panel in the left sidebar, with its `title` and `icon`.
  A tab you close stays closed; ribbon icon and command “Doku-Navigation öffnen” bring it back. On the
  first start the tabs open once. Settings: **Doku-Navigation zeigen** (on), **Set folgt der Notiz** (on).

**Read-only sets.** `readonly: true` (or `nur-lesen: true`) in the frontmatter of a `_nav.md` keeps the
notes of its folder in reading view, also on mobile and however they are opened (link, search, history,
new tab). The edit button is hidden and the command to switch the mode does nothing. The next note in the
same tab gets back the mode the tab had before. The `_nav.md` itself stays editable, a folder with its own
`_nav.md` follows that one, and the setting only works while the plugin shows the navigation. Notes
outside the folder stay as they are, even if the set links to them. What Obsidian's reading view lets you
change (checkboxes, properties, the title) and the editor of canvas cards are not blocked.

**Shared with Homelab Views.** The module `src/nav/` is the same in
[obsidian-homelab-views](https://github.com/axelcypher/obsidian-homelab-views) (more details in its
README); change it in one repo and copy it to the other. Each plugin has its own view type, commands,
CSS prefix (`wc-nav-`, `hv-nav-`) and setting, so both can be installed in one vault. With both active
and the navigation switched on in Homelab Views, only Homelab Views shows it; Work Cards hides its ribbon
icon and commands and shows a hint in its panel. Switch it off there to use the panel of Work Cards.

## Installation

Through the [Revamp Manager](https://github.com/axelcypher/obsidian-revamp-manager): the repo is public
and carries the topic `axlc-obsidian-revamp`, so the manager finds it and keeps it up to date.

By hand: download `main.js`, `manifest.json` and `styles.css` from the
[latest release](https://github.com/axelcypher/obsidian-work-cards/releases/latest) into
`.obsidian/plugins/axlc-work-cards/` and enable the plugin.

## Development

```sh
npm install
npm run build    # type check + bundle to main.js
npm test         # unit tests (parser, options, editor helpers)
npm run shots    # harness screenshots light/dark/phone → harness/out/shots/
```

The harness (`harness/`) renders the notes in `harness/fixtures/` in a page that imitates
Obsidian's reading view, with the real renderers and `styles.css`.

Layout:

| Path | |
|---|---|
| `src/main.ts` | plugin: registers every card's code blocks, commands, context menu |
| `src/cards/index.ts` | card registry (`CARDS`) |
| `src/cards/<card>/` | one folder per card: `model.ts` (parser, no Obsidian), `render.ts` (DOM) |
| `src/core/` | option lines and parts (`source.ts`), option reader, statuses, colours, lengths and paper sizes (`units.ts`), fonts with stand-ins (`fonts.ts`), shared UI parts (`ui.ts`), DOM helpers, render environment |
| `src/editor/fences.ts` | finding and rewriting fenced blocks (pure, tested) |
| `styles.css` | all styles; colours only from Obsidian theme variables |

**A new card:** add `src/cards/<name>/model.ts` and `render.ts`, register it in
`src/cards/index.ts` (block names, render function), add a fixture note under `harness/fixtures/`
and tests under `test/`. Class prefix `wc-`.

**Release:** raise the version in `manifest.json` (and `package.json`, `versions.json`). On `main`,
`.github/workflows/ci.yml` tags the version and publishes `main.js`, `manifest.json` and `styles.css`.
The workflow comes from [ci-workflows](https://github.com/axelcypher/ci-workflows) (`obsidian-plugin.yml`,
`release-on-main`); change it there, not here.
