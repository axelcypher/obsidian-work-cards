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
  `quelle:` and puts the cursor into the text.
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
beispiel: HSA BAUA GP-01 261203 Lageplan
beispiel: HSA EP-03 261120 Grundriss EG
endung: .pdf
---
PRJCODE: Projektcode, 3–4 Zeichen | [A-Z0-9]{3,4} | HSA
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
richtig: H14 BAUA 261103 Anlage Abweichungsantrag
falsch: H14 GP 261103 Anlage Abweichungsantrag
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
`VOR` / `TPL` / `akh.` as badge, status light, Arkly app, storage place, predecessor/successor.
A `details` wikilink makes the whole tile clickable.

````markdown
```vorlagen
titel: Vorlagenbestand 26-11
---
VOR 26-11 Zeiterfassung.xltm
inhalt: Stundenliste, füllt Projektdaten aus `.oap`
status: weit
details: [[Vorlagen/Vorlagenbestand 26-11#4.2 Zeiterfassung]]
ersetzt: akh. Zeiterfassung.xltx

TPL 26-11 GRZGFZGeschosse.xlsm
inhalt: Maß der baulichen Nutzung
app: TERRIO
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
| `src/core/` | option lines and parts (`source.ts`), option reader, statuses, colours, shared UI parts (`ui.ts`), DOM helpers, render environment |
| `src/editor/fences.ts` | finding and rewriting fenced blocks (pure, tested) |
| `styles.css` | all styles; colours only from Obsidian theme variables |

**A new card:** add `src/cards/<name>/model.ts` and `render.ts`, register it in
`src/cards/index.ts` (block names, render function), add a fixture note under `harness/fixtures/`
and tests under `test/`. Class prefix `wc-`.

**Release:** raise the version in `manifest.json` (and `package.json`, `versions.json`). On `main`,
`auto-release.yml` tags the version and runs the shared `release.yml`, which builds and publishes
`main.js`, `manifest.json` and `styles.css`. `release.yml` comes from `obsidian-plugins/_shared`;
change it there, not here.
