/**
 * Text excerpt card (`auszug` / `excerpt` code block): quoted or cut-out text,
 * wrapped with an optional title, author, source and date.
 */
import { OptionReader, OptionSpec } from "../../core/options";
import { parseHeader, splitSource, trimBlankLines } from "../../core/source";

export type ExcerptFormat = "text" | "markdown" | "mono";
export type ExcerptKind = "text" | "zitat" | "mail" | "chat" | "dokument" | "web" | "notiz" | "code" | "log";
export type ExcerptColor = "accent" | "gray" | "blue" | "green" | "yellow" | "orange" | "red" | "purple" | "pink" | "cyan";

export interface KindInfo {
	label: string;
	icon: string;
	color: ExcerptColor;
	format: ExcerptFormat;
}

export const KINDS: Record<ExcerptKind, KindInfo> = {
	text: { label: "Textauszug", icon: "text-quote", color: "accent", format: "text" },
	zitat: { label: "Zitat", icon: "quote", color: "purple", format: "text" },
	mail: { label: "E-Mail", icon: "mail", color: "blue", format: "text" },
	chat: { label: "Chat", icon: "message-square", color: "green", format: "text" },
	dokument: { label: "Dokument", icon: "file-text", color: "orange", format: "text" },
	web: { label: "Webseite", icon: "globe", color: "cyan", format: "text" },
	notiz: { label: "Notiz", icon: "sticky-note", color: "yellow", format: "text" },
	code: { label: "Code", icon: "code", color: "gray", format: "mono" },
	log: { label: "Log", icon: "scroll-text", color: "gray", format: "mono" },
};

const KIND_NAMES: Record<string, ExcerptKind> = {
	text: "text", textauszug: "text", auszug: "text", excerpt: "text",
	zitat: "zitat", quote: "zitat",
	mail: "mail", "e-mail": "mail", email: "mail",
	chat: "chat", nachricht: "chat", message: "chat",
	dokument: "dokument", document: "dokument", doc: "dokument",
	web: "web", webseite: "web", website: "web",
	notiz: "notiz", note: "notiz",
	code: "code",
	log: "log", protokoll: "log",
};

const FORMAT_NAMES: Record<string, ExcerptFormat> = {
	text: "text", normal: "text", plain: "text",
	markdown: "markdown", md: "markdown",
	mono: "mono", monospace: "mono", code: "mono",
};

const COLOR_NAMES: Record<string, ExcerptColor> = {
	akzent: "accent", accent: "accent",
	grau: "gray", gray: "gray", grey: "gray",
	blau: "blue", blue: "blue",
	"grün": "green", gruen: "green", green: "green",
	gelb: "yellow", yellow: "yellow",
	orange: "orange",
	rot: "red", red: "red",
	lila: "purple", violett: "purple", purple: "purple",
	pink: "pink", rosa: "pink",
	cyan: "cyan", "türkis": "cyan", tuerkis: "cyan",
};

/** CSS colour of each accent, from Obsidian's theme variables (light and dark). */
export const COLOR_VARS: Record<ExcerptColor, string> = {
	accent: "var(--color-accent)",
	gray: "var(--color-base-50)",
	blue: "var(--color-blue)",
	green: "var(--color-green)",
	yellow: "var(--color-yellow)",
	orange: "var(--color-orange)",
	red: "var(--color-red)",
	purple: "var(--color-purple)",
	pink: "var(--color-pink)",
	cyan: "var(--color-cyan)",
};

/** Options of the excerpt card; the first spelling is the documented (German) one. */
export const EXCERPT_OPTIONS: OptionSpec = {
	title: ["titel", "title"],
	kind: ["art", "kind", "typ", "type"],
	author: ["autor", "author"],
	source: ["quelle", "source"],
	url: ["link", "url"],
	date: ["datum", "date"],
	format: ["format"],
	lines: ["zeilen", "lines"],
	color: ["farbe", "color", "colour"],
	copy: ["kopieren", "copy"],
	wrap: ["umbruch", "wrap"],
};

export interface ExcerptOptions {
	title?: string;
	kind: ExcerptKind;
	author?: string;
	source?: string;
	url?: string;
	date?: string;
	format: ExcerptFormat;
	/** Collapse after this many lines (0 = never). */
	lines: number;
	color: ExcerptColor;
	copy: boolean;
	/** Wrap long lines (text: always on by default, mono: off). */
	wrap: boolean;
}

export type Segment = { mark: boolean; text: string };
export type ExcerptLine = { gap: true } | { gap: false; segments: Segment[] };

export interface Excerpt {
	opts: ExcerptOptions;
	problems: string[];
	/** Text without option lines and outer blank lines. */
	body: string;
	/** Lines for the text and mono formats (empty for markdown). */
	lines: ExcerptLine[];
	/** Number of source lines of the text, for collapsing. */
	lineCount: number;
	/** What the copy button puts on the clipboard. */
	plain: string;
}

export interface ExcerptDefaults {
	copy: boolean;
	lines: number;
}

/** A line that only marks an omission: `[…]`, `[...]`, `(…)`, `…` or `...`. */
const GAP = /^\s*(?:\[(?:\.{3}|…)\]|\((?:\.{3}|…)\)|…|\.{3})\s*$/;
/** `==highlight==` in the text format (no `=` inside, no spaces at the edges). */
const MARK = /==([^=\s](?:[^=\n]*[^=\s])?)==/g;

export function parseExcerpt(source: string, defaults: ExcerptDefaults): Excerpt {
	const split = splitSource(source, OptionReader.knows(EXCERPT_OPTIONS));
	const header = parseHeader(split.header);
	const r = new OptionReader(header.entries, EXCERPT_OPTIONS);

	const kind = r.choice("kind", KIND_NAMES, "text");
	const info = KINDS[kind];
	const format = r.choice("format", FORMAT_NAMES, info.format);
	const url = r.text("url");
	if (url && !/^https?:\/\//i.test(url)) r.problems.push(`link muss mit http:// oder https:// beginnen, ist „${url}“`);

	const opts: ExcerptOptions = {
		title: r.text("title"),
		kind,
		author: r.text("author"),
		source: r.text("source"),
		url: url && /^https?:\/\//i.test(url) ? url : undefined,
		date: formatDate(r.text("date")),
		format,
		lines: r.int("lines", defaults.lines),
		color: r.choice("color", COLOR_NAMES, info.color),
		copy: r.flag("copy", defaults.copy),
		wrap: r.flag("wrap", format !== "mono"),
	};

	const body = trimBlankLines(split.body);
	const rawLines = body === "" ? [] : body.split(/\r?\n/);
	const lines: ExcerptLine[] = format === "markdown" ? [] : rawLines.map((l) => toLine(l, format === "text"));
	const plain = format === "markdown" ? body : lines.map(plainLine).join("\n");
	return { opts, problems: [...header.problems, ...r.problems], body, lines, lineCount: rawLines.length, plain };
}

function toLine(line: string, marks: boolean): ExcerptLine {
	if (GAP.test(line)) return { gap: true };
	if (!marks) return { gap: false, segments: [{ mark: false, text: line }] };
	const segments: Segment[] = [];
	let last = 0;
	for (const m of line.matchAll(MARK)) {
		const at = m.index ?? 0;
		if (at > last) segments.push({ mark: false, text: line.slice(last, at) });
		segments.push({ mark: true, text: m[1] });
		last = at + m[0].length;
	}
	if (last < line.length || segments.length === 0) segments.push({ mark: false, text: line.slice(last) });
	return { gap: false, segments };
}

function plainLine(line: ExcerptLine): string {
	return line.gap ? "[…]" : line.segments.map((s) => s.text).join("");
}

/** `2026-12-03` → `03.12.2026`, `2026-12-03 14:30` → `03.12.2026, 14:30`; anything else stays as written. */
export function formatDate(value: string | undefined): string | undefined {
	if (!value) return undefined;
	const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?$/.exec(value);
	if (!m) return value;
	return `${m[3]}.${m[2]}.${m[1]}${m[4] ? `, ${m[4]}` : ""}`;
}

/** Host name of a URL for display, e.g. `example.org`. */
export function hostOf(url: string): string {
	const m = /^https?:\/\/([^/?#]+)/i.exec(url);
	return m ? m[1].replace(/^www\./i, "") : url;
}
