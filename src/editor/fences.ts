/**
 * Pure text helpers for the editor commands: find fenced code blocks, wrap a
 * selection in an excerpt block, turn an existing block into an excerpt.
 */

export interface Fence {
	/** 0-based line of the opening fence. */
	start: number;
	/** 0-based line of the closing fence (last line of the note if unclosed). */
	end: number;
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
			if (m && !(m[2][0] === "`" && m[3].includes("`"))) open = { start: i, end: -1, indent: m[1], marker: m[2], info: m[3].trim() };
			return;
		}
		const c = CLOSE.exec(line);
		if (c && c[1][0] === open.marker[0] && c[1].length >= open.marker.length) {
			open.end = i;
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
