/**
 * Type specimen card (`schrift` / `type` code block): one line per type level
 * (`Verwendung | Größe | Schnitt | Beispieltext`), drawn in the given font with
 * the sizes in their true proportion; two variants (`===`) side by side with
 * differing levels marked.
 */
import { CardColor, COLOR_NAMES } from "../../core/colors";
import { OptionReader, OptionSpec, parseNumber } from "../../core/options";
import { parseHeader, splitBlock } from "../../core/source";
import { STATUS, StatusId, statusChoices } from "../../core/status";
import { formatDate, splitCells } from "../../core/text";
import { parseSize, PT_MM } from "../../core/units";

export interface TypeLevel {
	use: string;
	/** For matching the same level across variants. */
	key: string;
	/** Size in mm, and as written. */
	size: number;
	sizeText: string;
	unit: "pt" | "mm";
	weight: number;
	italic: boolean;
	gray: boolean;
	/** Style words as written, normalised (e.g. "fett kursiv"), empty for normal. */
	style: string;
	sample: string;
	/** True when the sample is the use text (no sample given). */
	sampleFromUse: boolean;
}

export interface TypePart {
	title?: string;
	font?: string;
	levels: TypeLevel[];
}

export interface TypeRow {
	key: string;
	use: string;
	a?: TypeLevel;
	b?: TypeLevel;
	/** Size difference b − a in mm. */
	dsize?: number;
	styleDiff: boolean;
	over: boolean;
}

export interface TypeOptions {
	title?: string;
	font: string;
	/** Drawing scale, e.g. 100 for 1:100. */
	scale?: number;
	scaleText?: string;
	view: "proportional" | "original";
	status: StatusId;
	source?: string;
	hint?: string;
	since?: string;
	color: CardColor;
}

export interface TypeCard {
	opts: TypeOptions;
	problems: string[];
	parts: TypePart[];
	/** Comparison rows when there are two parts. */
	rows: TypeRow[];
}

export const TYPE_OPTIONS: OptionSpec = {
	title: ["titel", "title"],
	font: ["schrift", "font", "schriftart"],
	scale: ["massstab", "maßstab", "scale"],
	view: ["anzeige", "darstellung", "view"],
	status: ["status"],
	source: ["quelle", "source"],
	hint: ["hinweis", "hint", "note"],
	since: ["seit", "since"],
	color: ["farbe", "color", "colour"],
	/** Accepted for readability: two parts (`===`) are always compared. */
	compare: ["vergleich", "compare"],
};
const PART_SPEC: OptionSpec = { title: TYPE_OPTIONS.title, font: TYPE_OPTIONS.font };
export const TYPE_STATUS: StatusId[] = ["gueltig", "entwurf", "gemessen"];
const VIEWS: Record<string, TypeOptions["view"]> = {
	proportional: "proportional", verhaeltnis: "proportional", "verhältnis": "proportional",
	original: "original", originalgroesse: "original", "originalgröße": "original", "1:1": "original", echt: "original",
};
const STYLE_WORDS: Record<string, "bold" | "semibold" | "italic" | "gray" | "normal"> = {
	fett: "bold", bold: "bold", halbfett: "semibold", semibold: "semibold", medium: "semibold",
	kursiv: "italic", italic: "italic", grau: "gray", gray: "gray", grey: "gray",
	normal: "normal", regular: "normal", standard: "normal", "–": "normal", "-": "normal",
};

export function parseType(source: string): TypeCard {
	const block = splitBlock(source, OptionReader.knows(TYPE_OPTIONS), OptionReader.knows(PART_SPEC));
	const header = parseHeader(block.header);
	const r = new OptionReader(header.entries, TYPE_OPTIONS);
	const problems = [...header.problems];
	const opts: TypeOptions = {
		title: r.text("title"),
		font: r.text("font") ?? "Arial",
		view: r.choice("view", VIEWS, "proportional", ["proportional", "original"]),
		status: r.choice("status", statusChoices(TYPE_STATUS), "gueltig", TYPE_STATUS.map((s) => STATUS[s].label)),
		source: r.text("source"),
		hint: r.text("hint"),
		since: formatDate(r.text("since")),
		color: r.choice("color", COLOR_NAMES, "accent"),
	};
	const scale = r.text("scale");
	if (scale) {
		const m = /^(?:m\s*)?1\s*:\s*(\d[\d.,]*)$/i.exec(scale.trim());
		const n = m ? parseNumber(m[1]) : undefined;
		if (m && n) {
			opts.scale = n;
			opts.scaleText = `1:${m[1]}`;
		} else problems.push(`massstab: „${scale}“ verstehe ich nicht (z. B. 1:100)`);
	}
	problems.push(...r.problems);

	const parts = block.parts.map((p, i): TypePart => {
		const ph = parseHeader(p.header);
		const pr = new OptionReader(ph.entries, PART_SPEC);
		const where = block.parts.length > 1 ? `Teil ${i + 1}: ` : "";
		problems.push(...[...ph.problems, ...pr.problems].map((m) => where + m));
		const levels: TypeLevel[] = [];
		const seen = new Map<string, number>();
		for (const raw of p.body.split(/\r?\n/)) {
			const line = raw.trim();
			if (!line || /^#(\s|$)/.test(line)) continue;
			const lv = level(line, problems, where);
			if (!lv) continue;
			const n = (seen.get(lv.key) ?? 0) + 1;
			seen.set(lv.key, n);
			if (n > 1) lv.key += ` #${n}`;
			levels.push(lv);
		}
		return { title: pr.text("title"), font: pr.text("font"), levels };
	});
	if (parts.length > 2) problems.push(`${parts.length} Varianten: verglichen werden nur die ersten beiden`);
	if (parts.every((p) => !p.levels.length)) problems.push("Noch keine Schriftstufen. Je Zeile: Verwendung | Größe | Schnitt | Beispieltext, z. B. Plantitel | 3 mm | fett | Grundriss EG");
	return { opts, problems, parts, rows: parts.length > 1 ? compareLevels(parts[0].levels, parts[1].levels) : [] };
}

function level(line: string, problems: string[], where: string): TypeLevel | null {
	const cells = splitCells(line);
	const [use = "", sizeRaw = "", styleRaw = "", ...rest] = cells;
	const sample = rest.join(" | ").trim();
	if (!use) {
		problems.push(`${where}„${line}“: Verwendung fehlt (Verwendung | Größe | Schnitt | Beispieltext)`);
		return null;
	}
	const size = parseSize(sizeRaw);
	if (!size || size.mm <= 0) {
		problems.push(`${where}${use}: Größe „${sizeRaw}“ verstehe ich nicht (z. B. 2 mm oder 11 pt)`);
		return null;
	}
	let weight = 400;
	let italic = false;
	let gray = false;
	const words: string[] = [];
	for (const w of styleRaw.toLowerCase().split(/[\s,+/]+/).filter(Boolean)) {
		const kind = STYLE_WORDS[w];
		if (!kind) {
			problems.push(`${where}${use}: Schnitt „${w}“ kenne ich nicht (fett, halbfett, kursiv, grau, normal)`);
			continue;
		}
		if (kind === "bold") weight = 700;
		if (kind === "semibold") weight = 600;
		if (kind === "italic") italic = true;
		if (kind === "gray") gray = true;
		if (kind !== "normal") words.push(kind === "bold" ? "fett" : kind === "semibold" ? "halbfett" : kind === "italic" ? "kursiv" : "grau");
	}
	const t = sizeRaw.trim().replace(/\s+/g, " ");
	return {
		use,
		key: use.toLowerCase().replace(/\s+/g, " "),
		size: size.mm,
		sizeText: /(pt|mm|cm|px)$/i.test(t) ? t.replace(/(\d)(pt|mm|cm|px)$/i, "$1 $2") : `${t} pt`,
		unit: size.unit,
		weight,
		italic,
		gray,
		style: words.join(" "),
		sample: sample || use,
		sampleFromUse: !sample,
	};
}

/** Rows of two variants matched by their use; differing size or style is marked. */
export function compareLevels(a: TypeLevel[], b: TypeLevel[]): TypeRow[] {
	const rows: TypeRow[] = a.map((x) => {
		const y = b.find((l) => l.key === x.key);
		if (!y) return { key: x.key, use: x.use, a: x, styleDiff: false, over: true };
		const dsize = y.size - x.size;
		const styleDiff = x.weight !== y.weight || x.italic !== y.italic || x.gray !== y.gray;
		return { key: x.key, use: x.use, a: x, b: y, dsize, styleDiff, over: styleDiff || Math.abs(dsize) > 0.01 };
	});
	for (const y of b) if (!a.some((x) => x.key === y.key)) rows.push({ key: y.key, use: y.use, b: y, styleDiff: false, over: true });
	return rows;
}

/** Size in the other unit: mm for pt values and pt for mm values. */
export function otherSize(l: TypeLevel): { value: number; unit: "pt" | "mm" } {
	return l.unit === "pt" ? { value: l.size, unit: "mm" } : { value: l.size / PT_MM, unit: "pt" };
}
