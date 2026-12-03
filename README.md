# Work Cards

> **Private plugin.** Maintained by [axelcypher](https://github.com/axelcypher) for my own use.
> It is not published in the Obsidian community plugin directory.

Cards for work notes, written as code blocks. The sister plugin of
[Homelab Views](https://github.com/axelcypher/obsidian-homelab-views), but for work, not the homelab.
All UI text is German.

First card: **Textauszug** (text excerpt). Use it instead of a plain ```` ``` ```` block whenever you
paste quoted or cut-out text (an e-mail, a passage from a document, a chat, a log) and want it
wrapped up nicely with title, author, source and date. Existing code blocks are never changed
automatically; a command turns one into an excerpt on request.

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
| `src/cards/excerpt/` | Textauszug: `model.ts` (parser, no Obsidian), `render.ts` (DOM) |
| `src/core/` | option lines, option reader, DOM helpers, render environment |
| `src/editor/fences.ts` | finding and rewriting fenced blocks (pure, tested) |
| `styles.css` | all styles; colours only from Obsidian theme variables |

**A new card:** add `src/cards/<name>/model.ts` and `render.ts`, register it in
`src/cards/index.ts` (block names, render function), add a fixture note under `harness/fixtures/`
and tests under `test/`. Class prefix `wc-`.

**Release:** raise the version in `manifest.json` (and `package.json`, `versions.json`). On `main`,
`auto-release.yml` tags the version and runs the shared `release.yml`, which builds and publishes
`main.js`, `manifest.json` and `styles.css`. `release.yml` comes from `obsidian-plugins/_shared`;
change it there, not here.
