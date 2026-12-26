/**
 * Naming scheme card (`schema` / `naming` code block): a pattern such as
 * `<PRJCODE> [BAUA] <PLANNR> <DATUM> <PLANNAME>` drawn as fields, with a legend
 * and examples that are split against the pattern.
 */
import { CardColor, COLOR_NAMES, paletteColor } from "../../core/colors";
import { OptionReader, OptionSpec } from "../../core/options";
import { parseHeader, splitSource } from "../../core/source";
import { StatusId, statusChoices } from "../../core/status";
import { formatDate } from "../../core/text";

export type ElementType = "placeholder" | "literal" | "choice";

export interface SchemaElement {
	/** Name for colour, legend and highlighting: placeholder name, literal text or choice name. */
	key: string;
	type: ElementType;
	/** Text in the field. */
	label: string;
	optional: boolean;
	choices?: string[];
}

export interface ChoiceValue {
	code: string;
	meaning: string;
}

/** One line under `---`: `NAME: Beschreibung | Prüfmuster | Beispielwert`. */
export interface Part {
	key: string;
	description?: string;
	pattern?: string;
	example?: string;
	/** `R = Rechnung; AB = Abschlagsrechnung` */
	values?: ChoiceValue[];
}

export interface LegendRow {
	key: string;
	type: ElementType;
	/** Pflicht unless every occurrence is optional. */
	optional: boolean;
	color?: CardColor;
	part?: Part;
	choices?: string[];
}

export type ExamplePiece =
	| { kind: "el"; key: string; text: string; color?: CardColor; type: ElementType }
	| { kind: "sep"; text: string }
	| { kind: "gap"; key: string; color?: CardColor };

export interface Example {
	text: string;
	pieces: ExamplePiece[] | null;
	/** Where the example stops fitting (when pieces is null). */
	failAt?: string;
}

export type SeparatorMode = "show" | "hide";

export interface SchemaOptions {
	title?: string;
	pattern?: string;
	examples: string[];
	ext?: string;
	status: StatusId;
	replaces?: string;
	since?: string;
	source?: string;
	hint?: string;
	separators: SeparatorMode;
	color: CardColor;
	copy: boolean;
}

export interface Schema {
	opts: SchemaOptions;
	problems: string[];
	elements: SchemaElement[];
	/** seps[i] = separator text before element i ("" = directly adjacent). */
	seps: string[];
	/** Separator text after the last element. */
	tail: string;
	colors: Record<string, CardColor>;
	legend: LegendRow[];
	examples: Example[];
}

export const SCHEMA_OPTIONS: OptionSpec = {
	title: ["titel", "title", "name"],
	pattern: ["muster", "pattern", "schema"],
	example: ["beispiel", "example", "beispiele"],
	ext: ["endung", "extension", "ext", "endungen"],
	status: ["status"],
	replaces: ["ersetzt", "replaces", "vorher"],
	since: ["seit", "since"],
	source: ["quelle", "source"],
	hint: ["hinweis", "hint", "note"],
	separators: ["trenner", "separators"],
	color: ["farbe", "color", "colour"],
	copy: ["kopieren", "copy"],
};

const SCHEMA_STATUS: StatusId[] = ["gueltig", "veraltet", "entwurf"];
const SEPARATOR_MODES: Record<string, SeparatorMode> = {
	zeigen: "show", show: "show", an: "show", ja: "show", on: "show",
	aus: "hide", hide: "hide", nein: "hide", off: "hide", verbergen: "hide",
};

const SEP_CHARS = " _-.";

export function parseSchema(source: string, defaults: { copy: boolean }): Schema {
	const split = splitSource(source, OptionReader.knows(SCHEMA_OPTIONS));
	const header = parseHeader(split.header);
	const r = new OptionReader(header.entries, SCHEMA_OPTIONS, ["example"]);
	const opts: SchemaOptions = {
		title: r.text("title"),
		pattern: r.text("pattern"),
		examples: r.list("example"),
		ext: r.text("ext"),
		status: r.choice("status", statusChoices(SCHEMA_STATUS), "gueltig", ["gültig", "veraltet", "entwurf"]),
		replaces: r.text("replaces"),
		since: formatDate(r.text("since")),
		source: r.text("source"),
		hint: r.text("hint"),
		separators: r.choice("separators", SEPARATOR_MODES, "show", ["zeigen", "aus"]),
		color: r.choice("color", COLOR_NAMES, "accent"),
		copy: r.flag("copy", defaults.copy),
	};
	const problems = [...header.problems, ...r.problems];

	const parts = parseParts(split.body, problems);
	const parsed = opts.pattern ? parsePattern(opts.pattern, problems) : { elements: [], seps: [], tail: "" };
	if (!opts.pattern) problems.push("muster fehlt, z. B. muster: <PRJCODE> <DATUM> <NAME>");
	const { elements, seps, tail } = parsed;

	// Unnamed choices `{R|AB|SR}` take the name of the line that explains their values.
	let unnamed = 0;
	for (const e of elements) {
		if (e.type !== "choice" || e.key) continue;
		const line = parts.find((p) => p.values && e.choices!.every((c) => p.values!.some((v) => v.code === c)));
		e.key = line ? line.key : `Auswahl${++unnamed > 1 ? ` ${unnamed}` : ""}`;
	}

	const colors: Record<string, CardColor> = {};
	let n = 0;
	for (const e of elements) if (e.type !== "literal" && !(e.key in colors)) colors[e.key] = paletteColor(n++);

	const byKey = new Map(parts.map((p) => [p.key, p]));
	const legend: LegendRow[] = [];
	for (const e of elements) {
		const row = legend.find((l) => l.key === e.key);
		if (row) {
			row.optional = row.optional && e.optional;
			continue;
		}
		legend.push({ key: e.key, type: e.type, optional: e.optional, color: colors[e.key], part: byKey.get(e.key), choices: e.choices });
	}
	for (const p of parts) if (!elements.some((e) => e.key === p.key)) problems.push(`Baustein „${p.key}“ kommt im Muster nicht vor`);

	const regexes = compileParts(parts, problems);
	const matcher = elements.length ? buildMatcher(elements, seps, tail, regexes, byKey) : null;
	const examples: Example[] = opts.examples.map((text) => (matcher ? matchExample(text, matcher, elements, colors) : { text, pieces: null }));
	return { opts, problems, elements, seps, tail, colors, legend, examples };
}

/** Lines under `---`. */
function parseParts(body: string, problems: string[]): Part[] {
	const out: Part[] = [];
	for (const raw of body.split(/\r?\n/)) {
		const line = raw.trim();
		if (!line || line.startsWith("#")) continue;
		const m = /^[<[]?([^:<>[\]]+?)[>\]]?\s*:\s*(.*)$/.exec(line);
		if (!m) {
			problems.push(`Zeile „${line}“ ist nicht „NAME: Beschreibung | Prüfmuster | Beispiel“`);
			continue;
		}
		const key = m[1].trim();
		const cols = m[2].split(/(?:^|\s+)\|(?:\s+|$)/);
		const p: Part = { key };
		if (cols.length > 3) {
			p.description = cols[0];
			p.example = cols[cols.length - 1];
			p.pattern = cols.slice(1, -1).join(" | ");
		} else [p.description, p.pattern, p.example] = cols;
		for (const k of ["description", "pattern", "example"] as const) {
			const v = p[k]?.trim();
			if (v) p[k] = v;
			else delete p[k];
		}
		const values = p.description ? parseValues(p.description) : null;
		if (values) p.values = values;
		if (out.some((o) => o.key === key)) problems.push(`Baustein „${key}“ steht doppelt, die erste Zeile gilt`);
		else out.push(p);
	}
	return out;
}

/** `R = Rechnung; AB = Abschlagsrechnung` → values, or null if the text is a normal description. */
export function parseValues(text: string): ChoiceValue[] | null {
	const items = text.split(/\s*;\s*/).filter((s) => s.trim());
	if (!items.length) return null;
	const out: ChoiceValue[] = [];
	for (const it of items) {
		const m = /^([^=\s][^=]*?)\s*=\s*(.+)$/.exec(it.trim());
		if (!m) return null;
		out.push({ code: m[1].trim(), meaning: m[2].trim() });
	}
	return out;
}

/** Splits the pattern into elements and the separators between them. */
export function parsePattern(pattern: string, problems: string[]): { elements: SchemaElement[]; seps: string[]; tail: string } {
	const s = pattern.replace(/\\\|/g, "|");
	const elements: SchemaElement[] = [];
	const seps: string[] = [];
	let sep = "";
	let i = 0;
	const push = (e: SchemaElement | null) => {
		if (!e) return;
		seps.push(sep);
		sep = "";
		elements.push(e);
	};
	while (i < s.length) {
		const c = s[i];
		if (SEP_CHARS.includes(c)) {
			sep += c;
			i++;
			continue;
		}
		if (c === "[") {
			const end = s.indexOf("]", i + 1);
			if (end < 0) {
				problems.push(`„[“ ohne „]“ im Muster`);
				break;
			}
			let inner = s.slice(i + 1, end);
			// Separators written inside the brackets (`[-<NN>]`) belong to the neighbours.
			const lead = /^[ _.-]*/.exec(inner)![0];
			const trail = /[ _.-]*$/.exec(inner.slice(lead.length))![0];
			inner = inner.slice(lead.length, inner.length - trail.length);
			sep += lead;
			push(element(inner, true, problems));
			sep += trail;
			i = end + 1;
			continue;
		}
		if (c === "<" || c === "{") {
			const close = c === "<" ? ">" : "}";
			const end = s.indexOf(close, i + 1);
			if (end < 0) {
				problems.push(`„${c}“ ohne „${close}“ im Muster`);
				break;
			}
			push(element(s.slice(i, end + 1), false, problems));
			i = end + 1;
			continue;
		}
		let j = i;
		while (j < s.length && !(SEP_CHARS + "[<{").includes(s[j])) j++;
		push(element(s.slice(i, j), false, problems));
		i = j;
	}
	return { elements, seps, tail: sep };
}

function element(text: string, optional: boolean, problems: string[]): SchemaElement | null {
	const t = text.trim();
	if (!t) return null;
	const ph = /^<([^<>]+)>$/.exec(t);
	if (ph) return { key: ph[1].trim(), type: "placeholder", label: ph[1].trim(), optional };
	const ch = /^\{(?:\s*([^:{}|]+?)\s*:)?([^{}]*)\}$/.exec(t);
	if (ch) {
		const choices = ch[2].split("|").map((v) => v.trim()).filter(Boolean);
		if (!choices.length) problems.push(`Auswahl „${t}“ ist leer`);
		return { key: ch[1]?.trim() ?? "", type: "choice", label: ch[1]?.trim() ?? choices.join("|"), optional, choices };
	}
	if (/[<>{}]/.test(t)) problems.push(`„${t}“ im Muster ist weder <Platzhalter> noch fester Text`);
	return { key: t, type: "literal", label: t, optional };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function sepRe(sep: string): string {
	return sep.replace(/ +|[^ ]/g, (m) => (m[0] === " " ? " +" : escapeRe(m)));
}

function compileParts(parts: Part[], problems: string[]): Map<string, string> {
	const out = new Map<string, string>();
	for (const p of parts) {
		if (!p.pattern) continue;
		try {
			const re = new RegExp(`^(?:${p.pattern})$`);
			out.set(p.key, p.pattern);
			if (p.example && !re.test(p.example)) problems.push(`Beispielwert „${p.example}“ von ${p.key} passt nicht zum Prüfmuster ${p.pattern}`);
		} catch {
			problems.push(`Prüfmuster von ${p.key} ist kein gültiger regulärer Ausdruck: ${p.pattern}`);
		}
	}
	return out;
}

interface Matcher {
	full: RegExp;
	prefix: RegExp[];
}

function buildMatcher(elements: SchemaElement[], seps: string[], tail: string, regexes: Map<string, string>, parts: Map<string, Part>): Matcher | null {
	const value = (i: number, last: boolean): string => {
		const e = elements[i];
		if (e.type === "literal") return escapeRe(e.label);
		if (e.type === "choice") return alternation(e.choices!);
		const own = regexes.get(e.key);
		if (own) return own;
		const vals = parts.get(e.key)?.values;
		if (vals) return alternation(vals.map((v) => v.code));
		return last ? ".+" : "\\S+?";
	};
	const build = (k: number, full: boolean): string => {
		let re = "^";
		if (seps[0]) re += `(?<s0>${sepRe(seps[0])})`;
		const consumed = new Set<number>();
		let allOpt = true;
		for (let i = 0; i < k; i++) {
			const e = elements[i];
			const last = full && i === elements.length - 1 && !tail;
			const el = `(?<e${i}>${value(i, last)})`;
			const before = i > 0 && seps[i] && !consumed.has(i) ? `(?<s${i}>${sepRe(seps[i])})` : "";
			if (!e.optional) re += before + el;
			else if (allOpt) {
				const follow = i + 1 < elements.length && seps[i + 1] ? `(?<s${i + 1}>${sepRe(seps[i + 1])})` : "";
				if (follow) consumed.add(i + 1);
				re += `(?:${el}${follow})?`;
			} else re += `(?:${before}${el})?`;
			allOpt = allOpt && e.optional;
		}
		if (full) re += (tail ? `(?<tail>${sepRe(tail)})` : "") + "$";
		return re;
	};
	try {
		const prefix: RegExp[] = [];
		for (let k = elements.length; k >= 1; k--) prefix.push(new RegExp(build(k, false)));
		return { full: new RegExp(build(elements.length, true)), prefix };
	} catch {
		return null;
	}
}

function alternation(values: string[]): string {
	return `(?:${[...values].sort((a, b) => b.length - a.length).map(escapeRe).join("|")})`;
}

function matchExample(text: string, m: Matcher, elements: SchemaElement[], colors: Record<string, CardColor>): Example {
	const hit = m.full.exec(text);
	if (!hit) {
		let done = 0;
		for (const re of m.prefix) {
			const p = re.exec(text);
			if (p) {
				done = p[0].length;
				break;
			}
		}
		const rest = text.slice(done).replace(/^\s+/, "");
		return { text, pieces: null, failAt: rest || text };
	}
	const g = hit.groups ?? {};
	const pieces: ExamplePiece[] = [];
	if (g.s0) pieces.push({ kind: "sep", text: g.s0 });
	elements.forEach((e, i) => {
		if (i > 0 && g[`s${i}`] !== undefined) pieces.push({ kind: "sep", text: g[`s${i}`] });
		const v = g[`e${i}`];
		if (v !== undefined) pieces.push({ kind: "el", key: e.key, text: v, color: colors[e.key], type: e.type });
		else pieces.push({ kind: "gap", key: e.key, color: colors[e.key] });
	});
	if (g.tail) pieces.push({ kind: "sep", text: g.tail });
	return { text, pieces };
}

/** The pattern as plain text (for the copy button). */
export function patternText(x: Schema): string {
	return x.opts.pattern?.replace(/\\\|/g, "|") ?? "";
}
