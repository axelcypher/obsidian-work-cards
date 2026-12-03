/**
 * Splits a card code block into options and text.
 *
 * Options are flat `Schlüssel: Wert` lines above a line `---`. Because the text
 * of an excerpt may itself contain `---` or lines like `Von: …`, the split is
 * strict:
 *
 * - **Explicit:** the block starts with `---`; everything up to the next `---`
 *   is options (unknown keys are reported).
 * - **Short form:** the lines above the first `---` are options only if every
 *   one of them is `key: value` with a key the card knows. Otherwise the whole
 *   block is text.
 */

export interface SplitSource {
	/** Option lines, or null if the block has none. */
	header: string | null;
	body: string;
	/** True if the block starts with `---` (options framed on both sides). */
	explicit: boolean;
	/** 1-based line of the first text line inside the block. */
	bodyLine: number;
}

const SEP = /^-{3,}\s*$/;
const KEY_LINE = /^([\p{L}][\p{L}\p{N}_-]*)\s*:(?:\s|$)/u;

export function splitSource(source: string, isKnownKey: (key: string) => boolean): SplitSource {
	const lines = source.split(/\r?\n/);
	let start = 0;
	while (start < lines.length && !lines[start].trim()) start++;

	if (start < lines.length && SEP.test(lines[start])) {
		const end = lines.findIndex((l, i) => i > start && SEP.test(l));
		if (end > start) return { header: lines.slice(start + 1, end).join("\n"), body: lines.slice(end + 1).join("\n"), explicit: true, bodyLine: end + 2 };
		return { header: null, body: source, explicit: false, bodyLine: 1 };
	}

	const sep = lines.findIndex((l) => SEP.test(l));
	if (sep > start) {
		const head = lines.slice(start, sep).filter((l) => l.trim() && !/^\s*#/.test(l));
		const allKnown = head.length > 0 && head.every((l) => {
			const m = KEY_LINE.exec(l);
			return m !== null && isKnownKey(m[1].toLowerCase());
		});
		if (allKnown) return { header: lines.slice(start, sep).join("\n"), body: lines.slice(sep + 1).join("\n"), explicit: false, bodyLine: sep + 2 };
	}
	return { header: null, body: source, explicit: false, bodyLine: 1 };
}

export interface HeaderEntry {
	key: string;
	value: string;
	line: number;
}

/**
 * Reads `key: value` lines. Values are plain text up to the end of the line
 * (no YAML: `titel: AW: Termin` stays one value); matching quotes around a
 * value are removed. Blank lines and `# comments` are skipped.
 */
export function parseHeader(header: string | null): { entries: HeaderEntry[]; problems: string[] } {
	const entries: HeaderEntry[] = [];
	const problems: string[] = [];
	if (header === null) return { entries, problems };
	header.split(/\r?\n/).forEach((raw, i) => {
		const line = raw.trim();
		if (!line || line.startsWith("#")) return;
		const m = /^([\p{L}][\p{L}\p{N}_-]*)\s*:\s*(.*)$/u.exec(line);
		if (!m) {
			problems.push(`Zeile ${i + 1} der Optionen ist nicht „Schlüssel: Wert“: ${line}`);
			return;
		}
		let value = m[2].trim();
		if (value.length >= 2 && (value[0] === '"' || value[0] === "'") && value[value.length - 1] === value[0]) value = value.slice(1, -1);
		entries.push({ key: m[1].toLowerCase(), value, line: i + 1 });
	});
	return { entries, problems };
}

/** Removes blank lines at the start and end, keeps everything in between. */
export function trimBlankLines(text: string): string {
	const lines = text.split(/\r?\n/);
	let a = 0;
	let b = lines.length;
	while (a < b && !lines[a].trim()) a++;
	while (b > a && !lines[b - 1].trim()) b--;
	return lines.slice(a, b).join("\n");
}

/** A line `===` separates several parts of one block (trees, calculations, variants side by side). */
const PART_SEP = /^\s*={3,}\s*$/;

export interface BlockPart {
	/** Own option lines of the part, or null. */
	header: string | null;
	body: string;
}

export interface SplitBlock {
	/** Option lines of the whole card (the first header), or null. */
	header: string | null;
	explicit: boolean;
	parts: BlockPart[];
}

/**
 * Splits a block that may hold several parts separated by `===`:
 *
 * - The first option block belongs to the card.
 * - Each part may start with its own option block (`status: falsch` / `---`).
 *   In the first part it follows the card's options; with a single part
 *   there is usually only one option block, which then serves both.
 */
export function splitBlock(source: string, isCardKey: (key: string) => boolean, isPartKey: (key: string) => boolean): SplitBlock {
	const lines = source.split(/\r?\n/);
	const chunks: string[][] = [[]];
	let fence: string | null = null;
	for (const l of lines) {
		// `===` inside an inner fenced block is text.
		const f = /^\s*(`{3,}|~{3,})/.exec(l);
		if (f) fence = fence === null ? f[1] : l.trim().startsWith(fence) ? null : fence;
		if (fence === null && PART_SEP.test(l)) chunks.push([]);
		else chunks[chunks.length - 1].push(l);
	}
	const first = splitSource(chunks[0].join("\n"), isCardKey);
	const parts: BlockPart[] = [];
	chunks.forEach((c, i) => {
		const text = i === 0 ? first.body : c.join("\n");
		const own = splitSource(text, isPartKey);
		parts.push(own.header !== null ? { header: own.header, body: own.body } : { header: null, body: text });
	});
	return { header: first.header, explicit: first.explicit, parts };
}
