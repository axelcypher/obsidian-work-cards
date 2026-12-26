/**
 * Pure text helpers for the editor commands: find fenced code blocks, wrap a
 * selection in an excerpt block, turn an existing block into an excerpt.
 */

export interface Fence {
	/** 0-based line of the opening fence. */
	start: number;
	/** 0-based line of the closing fence (last line of the note if unclosed). */
	end: number;
	/** False when the closing fence is missing; the block then runs to the end of the note. */
	closed: boolean;
	indent: string;
	/** The fence itself, e.g. ``` or ~~~~. */
	marker: string;
	/** Text after the fence, e.g. `js` or `auszug`. */
	info: string;
}

const OPEN = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const CLOSE = /^ {0,3}(`{3,}|~{3,})\s*$/;

/** All fenced code blocks of a note. */
export function findFences(lines: string[]): Fence[] {
	const out: Fence[] = [];
	let open: Fence | null = null;
	lines.forEach((line, i) => {
		if (!open) {
			const m = OPEN.exec(line);
			// A backtick fence must not have backticks in its info string (CommonMark).
			if (m && !(m[2][0] === "`" && m[3].includes("`"))) open = { start: i, end: -1, closed: false, indent: m[1], marker: m[2], info: m[3].trim() };
			return;
		}
		const c = CLOSE.exec(line);
		if (c && c[1][0] === open.marker[0] && c[1].length >= open.marker.length) {
			open.end = i;
			open.closed = true;
			out.push(open);
			open = null;
		}
	});
	if (open) {
		(open as Fence).end = lines.length - 1;
		out.push(open);
	}
	return out;
}

/** The fenced block that contains the given line, if any. */
export function fenceAt(lines: string[], line: number): Fence | null {
	return findFences(lines).find((f) => f.start <= line && line <= f.end) ?? null;
}

/** A backtick fence longer than every fence inside the text (``` normally). */
export function fenceFor(text: string): string {
	let longest = 2;
	for (const m of text.matchAll(/^ {0,3}(`{3,})/gm)) longest = Math.max(longest, m[1].length);
	return "`".repeat(longest + 1);
}

/** The selected text as an excerpt block. */
export function wrapExcerpt(text: string, block: string): string {
	const body = text.replace(/\r?\n$/, "");
	const fence = fenceFor(body);
	return `${fence}${block}\n${body}\n${fence}`;
}

/**
 * Line breaks a block needs around it when it replaces a selection: `before` is the text left of the
 * selection in its first line, `after` the text right of it in its last line.
 */
export function onOwnLines(block: string, before: string, after: string): { text: string; linesAbove: number } {
	const linesAbove = before.trim() ? 1 : 0;
	return { text: `${linesAbove ? "\n" : ""}${block}${after.trim() ? "\n" : ""}`, linesAbove };
}

/** An empty excerpt block with the most used options; the cursor goes to `cursorLine` (0-based, relative). */
export function excerptTemplate(block: string): { text: string; cursorLine: number } {
	return { text: `\`\`\`${block}\ntitel: \nquelle: \n---\n\n\`\`\``, cursorLine: 4 };
}

const TEXT_LANGS = ["", "text", "txt", "plain", "plaintext", "none", "md", "markdown"];

export function isExcerptFence(f: Fence): boolean {
	const lang = f.info.split(/\s+/)[0].toLowerCase();
	return lang === "auszug" || lang === "excerpt";
}

/**
 * Lines that replace the opening fence when a block becomes an excerpt.
 * Text blocks just get the new name; blocks with a programming language keep
 * their monospace look via `art: code`.
 */
export function convertedOpening(f: Fence, block: string): string[] {
	const lang = f.info.split(/\s+/)[0].toLowerCase();
	const opening = `${f.indent}${f.marker}${block}`;
	if (TEXT_LANGS.includes(lang)) return [opening];
	return [opening, `${f.indent}art: code`, `${f.indent}---`];
}

/** A line with at least one `<placeholder>`. */
const PATTERN_LINE = /<[^<>]+>/;

/**
 * An empty schema card. A selected line with `<…>` becomes the pattern, further
 * selected lines become examples.
 */
export function schemaTemplate(selection = ""): { text: string; cursorLine: number } {
	const lines = selection.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
	const pattern = lines.find((l) => PATTERN_LINE.test(l)) ?? "";
	const examples = lines.filter((l) => l !== pattern);
	const body = [`titel: `, `muster: ${pattern}`, ...(examples.length ? examples.map((e) => `beispiel: ${e}`) : ["beispiel: "]), "---", ""];
	return { text: ["```schema", ...body, "```"].join("\n"), cursorLine: pattern ? body.length : 2 };
}

/** The lines of a schema card made from the code block `f` (first line with `<…>` = pattern, the rest = examples). */
export function schemaFromFence(lines: string[], f: Fence): string[] {
	const inner = lines.slice(f.start + 1, f.closed ? f.end : f.end + 1).map((l) => l.trim()).filter(Boolean);
	const pattern = inner.find((l) => PATTERN_LINE.test(l)) ?? "";
	const examples = inner.filter((l) => l !== pattern);
	const card = [`${f.marker}schema`, `muster: ${pattern}`, ...examples.map((e) => `beispiel: ${e}`), "---", "", f.marker];
	return card.map((l) => (l ? f.indent + l : l));
}

/** Empty blocks for the insert commands of the other cards; the cursor goes to `cursorLine`. */
export const CARD_TEMPLATES: Record<string, { text: string; cursorLine: number }> = {
	regel: { text: "```regel\ntitel: \nstatus: festgelegt\nseit: \nquelle: \n---\n\n```", cursorLine: 1 },
	farben: { text: "```farben\ntitel: \n---\n#RRGGBB | Name | Verwendung\n```", cursorLine: 1 },
};

/** The Markdown list (consecutive `- …` lines, any depth) that contains the line, if any. */
export function listAt(lines: string[], line: number): { start: number; end: number } | null {
	const isItem = (l: string | undefined) => l !== undefined && /^\s*[-*+]\s+\S/.test(l);
	if (!isItem(lines[line])) return null;
	let start = line;
	let end = line;
	while (isItem(lines[start - 1])) start--;
	while (isItem(lines[end + 1])) end++;
	return { start, end };
}

/** A folder card made from a list (the tree parser reads list markers and folder emojis). */
export function treeFromList(lines: string[], range: { start: number; end: number }): string[] {
	return ["```ordner", "titel: ", "---", ...lines.slice(range.start, range.end + 1), "```"];
}

CARD_TEMPLATES.ordner = { text: "```ordner\ntitel: \nwurzel: \n---\nOrdner/\n  Unterordner/\n```", cursorLine: 1 };
CARD_TEMPLATES.vorlagen = { text: "```vorlagen\ntitel: \n---\nVOR Name.dotx\ninhalt: \nstatus: \n```", cursorLine: 1 };
CARD_TEMPLATES.ablauf = { text: "```ablauf\ntitel: \n---\nSchritt: Beschreibung\nSchritt: Beschreibung\n```", cursorLine: 1 };
CARD_TEMPLATES.seite = {
	text: "```seite\ntitel: \nformat: A4 hoch\nraender: 2,5 / 2,5 / 3 / 2\neinheit: cm\n---\ntext: <PROJEKTCODE> | links | grundlinie 3 | 48 pt fett\n```",
	cursorLine: 1,
};
CARD_TEMPLATES.schrift = { text: "```schrift\ntitel: \nschrift: Arial\n---\nVerwendung | 2 mm | | Beispieltext\n```", cursorLine: 1 };
