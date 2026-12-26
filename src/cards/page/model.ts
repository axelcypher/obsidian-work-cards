/**
 * Page layout card (`seite` / `page` code block): a page drawn to scale with
 * margins, texts on their baselines, boxes, bars and helper lines; two
 * variants can be laid over each other (`===`) with a table of differences.
 */
import { CardColor, COLOR_NAMES } from "../../core/colors";
import { OptionReader, OptionSpec, parseNumber } from "../../core/options";
import { parseHeader, splitBlock } from "../../core/source";
import { STATUS, StatusId, statusChoices } from "../../core/status";
import { formatDate, formatNumber, splitCells } from "../../core/text";
import { PT_MM, Unit, UNIT_MM, parseFormat, parseSize } from "../../core/units";

export type ElementKind = "text" | "box" | "bar" | "line";

export interface PageElement {
	kind: ElementKind;
	/** Text content or name. */
	label: string;
	/** For matching the same element across variants. */
	key: string;
	/** All lengths in mm from the top left page corner. */
	x: number;
	y: number;
	w?: number;
	h?: number;
	/** Text anchor. */
	anchor?: "start" | "middle" | "end";
	/** Font size in mm and as written. */
	size?: number;
	sizeText?: string;
	bold?: boolean;
	gray?: boolean;
	italic?: boolean;
	fill?: CardColor;
	/** Measures as written (with unit), for the info line and the table. */
	mx?: string;
	my?: string;
	msize?: string;
	/** Which page edge the horizontal measure refers to. */
	fromRight?: boolean;
	fromBottom?: boolean;
}

export interface PageVariant {
	title?: string;
	/** Page size in mm. */
	width: number;
	height: number;
	/** left, right, top, bottom in mm. */
	margins?: [number, number, number, number];
	elements: PageElement[];
}

export interface PageDiff {
	key: string;
	label: string;
	kind: ElementKind;
	dx?: number;
	dy?: number;
	/** Font size difference (texts). */
	dsize?: number;
	/** Width and height differences (boxes, bars). */
	dw?: number;
	dh?: number;
	/** Index of the variant the element is missing in. */
	missing?: 0 | 1;
	overX?: boolean;
	overY?: boolean;
	overSize?: boolean;
	over: boolean;
}

export interface PageOptions {
	title?: string;
	unit: Unit;
	/** Visible range from top in mm. */
	crop?: [number, number];
	tolerance: number;
	status: StatusId;
	source?: string;
	hint?: string;
	since?: string;
	color: CardColor;
	/** Font family for the texts. */
	font: string;
}

export interface PageCard {
	opts: PageOptions;
	problems: string[];
	variants: PageVariant[];
	diffs: PageDiff[];
}

export const PAGE_OPTIONS: OptionSpec = {
	title: ["titel", "title"],
	format: ["format", "papier", "paper"],
	margins: ["raender", "ränder", "rand", "margins"],
	unit: ["einheit", "unit"],
	crop: ["ausschnitt", "crop"],
	tolerance: ["toleranz", "tolerance"],
	status: ["status"],
	source: ["quelle", "source"],
	hint: ["hinweis", "hint", "note"],
	since: ["seit", "since"],
	color: ["farbe", "color", "colour"],
	/** Accepted for readability: two parts (`===`) are always compared. */
	compare: ["vergleich", "compare"],
	font: ["schrift", "font", "schriftart"],
};
const PART_SPEC: OptionSpec = { title: PAGE_OPTIONS.title, format: PAGE_OPTIONS.format, margins: PAGE_OPTIONS.margins };
const ELEMENT_KEYS = ["text", "logo", "box", "balken", "bar", "linie", "line"];
export const PAGE_STATUS: StatusId[] = ["gueltig", "entwurf", "gemessen"];
const STYLE_WORDS = ["fett", "bold", "grau", "gray", "kursiv", "italic"];
const UNITS: Record<string, Unit> = { cm: "cm", zentimeter: "cm", mm: "mm", millimeter: "mm" };

export function parsePage(source: string): PageCard {
	const block = splitBlock(source, OptionReader.knows(PAGE_OPTIONS), OptionReader.knows(PART_SPEC));
	const header = parseHeader(block.header);
	const r = new OptionReader(header.entries, PAGE_OPTIONS);
	const unit = r.choice("unit", UNITS, "cm", ["cm", "mm"]);
	const k = UNIT_MM[unit];
	const problems = [...header.problems];
	const opts: PageOptions = {
		title: r.text("title"),
		unit,
		tolerance: 1,
		status: r.choice("status", statusChoices(PAGE_STATUS), "gueltig", PAGE_STATUS.map((s) => STATUS[s].label)),
		source: r.text("source"),
		hint: r.text("hint"),
		since: formatDate(r.text("since")),
		color: r.choice("color", COLOR_NAMES, "accent"),
		font: r.text("font") ?? "Arial",
	};
	const tol = r.text("tolerance");
	if (tol) {
		const t = parseSize(tol.replace(/pt$/i, "") + (/(mm|cm)$/i.test(tol) ? "" : " mm"));
		if (t) opts.tolerance = t.mm;
		else problems.push(`toleranz: „${tol}“ ist kein Maß (z. B. 1 mm)`);
	}
	const crop = r.text("crop");
	if (crop) {
		const m = /^(?:oben\s*)?([\d.,]+)\s*(?:bis|-|–)\s*([\d.,]+)$/i.exec(crop);
		const a = m ? parseNumber(m[1]) : undefined;
		const b = m ? parseNumber(m[2]) : undefined;
		if (a !== undefined && b !== undefined && b > a) opts.crop = [a * k, b * k];
		else problems.push(`ausschnitt: „${crop}“ verstehe ich nicht (z. B. oben 0 bis 9)`);
	}
	const baseFormat = r.text("format");
	const baseMargins = r.text("margins");
	problems.push(...r.problems);

	const variants = block.parts.map((p, i) => {
		const ph = parseHeader(p.header);
		const pr = new OptionReader(ph.entries, PART_SPEC);
		const where = block.parts.length > 1 ? `Teil ${i + 1}: ` : "";
		const fmtText = pr.text("format") ?? baseFormat ?? "A4 hoch";
		const size = parseFormat(fmtText, unit);
		if (!size) problems.push(`${where}format „${fmtText}“ verstehe ich nicht (A4 hoch, A3 quer, 21 × 29,7)`);
		const v: PageVariant = { title: pr.text("title"), width: size?.[0] ?? 210, height: size?.[1] ?? 297, elements: [] };
		const mText = pr.text("margins") ?? baseMargins;
		if (mText) {
			const m = parseMargins(mText);
			if (m) v.margins = m.map((n) => n * k) as [number, number, number, number];
			else problems.push(`${where}raender: „${mText}“ – erwartet links / rechts / oben / unten (oder ein Wert für alle)`);
		}
		problems.push(...[...ph.problems, ...pr.problems].map((m) => where + m));
		const seen = new Map<string, number>();
		for (const raw of p.body.split(/\r?\n/)) {
			const line = raw.trim();
			if (!line || /^#\s/.test(line)) continue;
			const m = /^([\p{L}]+)\s*:\s*(.*)$/u.exec(line);
			if (!m || !ELEMENT_KEYS.includes(m[1].toLowerCase())) {
				problems.push(`${where}„${line}“: erwartet text:, logo:, box:, balken: oder linie:`);
				continue;
			}
			const e = element(m[1].toLowerCase(), m[2], v, k, unit, problems, where);
			if (!e) continue;
			const n = (seen.get(e.key) ?? 0) + 1;
			seen.set(e.key, n);
			if (n > 1) e.key += ` #${n}`;
			v.elements.push(e);
		}
		return v;
	});
	if (variants.length > 2) problems.push(`${variants.length} Varianten: verglichen werden nur die ersten beiden`);
	if (variants.every((v) => !v.elements.length && !v.margins)) problems.push("Noch keine Elemente. Je Zeile z. B.: text: <PROJEKTCODE> | links | grundlinie 2,97 | 48 pt fett");
	return { opts, problems, variants, diffs: variants.length > 1 ? diff(variants[0], variants[1], opts.tolerance) : [] };
}

function element(kind: string, rest: string, v: PageVariant, k: number, unit: Unit, problems: string[], where: string): PageElement | null {
	const cells = splitCells(rest);
	const label = cells[0] ?? "";
	const ml = v.margins?.[0] ?? 0;
	const mr = v.margins?.[1] ?? 0;
	const num = (s: string | undefined) => (s === undefined ? undefined : parseNumber(s));
	const fmt = (n: number) => `${formatNumber(n / k, unit === "mm" ? 1 : 2)} ${unit}`;
	const bad = (what: string) => {
		problems.push(`${where}${kind} „${label}“: ${what}`);
		return null;
	};
	if (kind === "text") {
		const e: PageElement = { kind: "text", label, key: `text:${label}`, x: ml, y: 0, anchor: "start", mx: ml ? `links ${fmt(ml)} (Rand)` : "links 0" };
		let hasY = false;
		for (const c of cells.slice(1)) {
			const t = c.toLowerCase();
			let m: RegExpExecArray | null;
			if ((m = /^(links|rechts|mitte)(?:\s+([\d.,]+))?$/.exec(t))) {
				const d = num(m[2]);
				if (m[1] === "links") e.x = d !== undefined ? d * k : ml;
				else if (m[1] === "rechts") {
					e.x = v.width - (d !== undefined ? d * k : mr);
					e.anchor = "end";
					e.fromRight = true;
				} else {
					e.x = (ml + v.width - mr) / 2;
					e.anchor = "middle";
				}
				e.mx = d !== undefined ? `${m[1]} ${fmt(d * k)}` : m[1] === "mitte" ? "mittig im Satzspiegel" : `${m[1]} ${fmt(m[1] === "links" ? ml : mr)} (Rand)`;
			} else if ((m = /^(grundlinie|oben|unten)\s+([\d.,]+)$/.exec(t))) {
				const d = num(m[2]);
				if (d === undefined) return bad(`„${c}“ ist kein Maß`);
				e.y = m[1] === "unten" ? v.height - d * k : d * k;
				e.fromBottom = m[1] === "unten";
				hasY = true;
				e.my = m[1] === "unten" ? `Grundlinie ${fmt(d * k)} von unten` : `Grundlinie ${fmt(d * k)}`;
			} else {
				const sizeWord = c.match(/\d[\d.,]*\s*(?:pt|mm|cm)?/i)?.[0];
				const size = sizeWord ? parseSize(sizeWord) : undefined;
				const words = (size ? t.replace(sizeWord!.toLowerCase(), " ") : t).split(/[\s,]+/).filter((w) => w && !/^(schrift)?gr(ö|oe)(ß|ss)e$/.test(w));
				const unknown = words.filter((w) => !STYLE_WORDS.includes(w));
				// A size comes first or stands with a style word; anything else is a misspelt measure.
				if (unknown.length === words.length && (words.length || !size) && !(size && c.startsWith(sizeWord!)))
					return bad(`„${c}“ verstehe ich nicht (links 1,81 | grundlinie 2,97 | 48 pt fett, Abstände ohne Einheit)`);
				if (unknown.length) problems.push(`${where}${kind} „${label}“: „${unknown.join(" ")}“ kenne ich nicht (fett, grau, kursiv)`);
				if (size) {
					e.size = size.mm;
					e.sizeText = sizeWord!.replace(/\s+/, " ").trim();
					if (!/(pt|mm|cm)$/i.test(e.sizeText)) e.sizeText += " pt";
				}
				e.bold = words.includes("fett") || words.includes("bold");
				e.gray = words.includes("grau") || words.includes("gray");
				e.italic = words.includes("kursiv") || words.includes("italic");
				e.msize = [e.sizeText, e.bold && "fett", e.italic && "kursiv", e.gray && "grau"].filter(Boolean).join(" ");
			}
		}
		if (!hasY) return bad("grundlinie fehlt (z. B. grundlinie 2,97)");
		if (e.size === undefined) {
			e.size = 11 * PT_MM;
			e.sizeText = "11 pt";
			e.msize = ["11 pt (Standard)", e.msize].filter(Boolean).join(" ");
		}
		return e;
	}
	if (kind === "logo" || kind === "box") {
		const e: PageElement = { kind: "box", label, key: `box:${label}`, x: ml, y: 0, w: 0, h: 0 };
		let hx: [string, number] | null = null;
		let vy: [string, number] | null = null;
		for (const c of cells.slice(1)) {
			const t = c.toLowerCase();
			let m: RegExpExecArray | null;
			if ((m = /^(links|rechts)\s+([\d.,]+)$/.exec(t))) hx = [m[1], (num(m[2]) ?? 0) * k];
			else if ((m = /^(oben|unten)\s+([\d.,]+)$/.exec(t))) vy = [m[1], (num(m[2]) ?? 0) * k];
			else if ((m = /^([\d.,]+)\s*[×x*]\s*([\d.,]+)$/.exec(t))) {
				e.w = (num(m[1]) ?? 0) * k;
				e.h = (num(m[2]) ?? 0) * k;
			} else return bad(`„${c}“ verstehe ich nicht (rechts 1,5 | oben 1,1 | 7,79 × 1,32)`);
		}
		if (!e.w || !e.h) return bad("Größe fehlt (B × H)");
		e.x = hx ? (hx[0] === "rechts" ? v.width - hx[1] - e.w : hx[1]) : ml;
		e.y = vy ? (vy[0] === "unten" ? v.height - vy[1] - e.h : vy[1]) : 0;
		e.fromRight = hx?.[0] === "rechts";
		e.fromBottom = vy?.[0] === "unten";
		e.mx = hx ? `${hx[0]} ${fmt(hx[1])}` : `links ${fmt(ml)} (Rand)`;
		e.my = vy ? `${vy[0]} ${fmt(vy[1])}` : "oben 0";
		e.msize = `${fmt(e.w).replace(/ \w+$/, "")} × ${fmt(e.h)}`;
		return e;
	}
	if (kind === "balken" || kind === "bar") {
		const e: PageElement = { kind: "bar", label, key: `bar:${label}`, x: ml, y: 0, w: v.width - ml - mr, h: 0, fill: "gray", mx: "Satzbreite" };
		for (const c of cells.slice(1)) {
			const t = c.toLowerCase();
			const m = /^von\s+([\d.,]+)\s+bis\s+([\d.,]+)$/.exec(t);
			if (m) {
				const a = (num(m[1]) ?? 0) * k;
				const b = (num(m[2]) ?? 0) * k;
				e.y = Math.min(a, b);
				e.h = Math.abs(b - a);
				e.my = `von ${fmt(Math.min(a, b)).replace(/ \w+$/, "")} bis ${fmt(Math.max(a, b))}`;
				e.msize = `Höhe ${fmt(Math.abs(b - a))}`;
			} else if (COLOR_NAMES[t]) e.fill = COLOR_NAMES[t];
			else return bad(`„${c}“ verstehe ich nicht (von 6,83 bis 7,70 | grau)`);
		}
		if (!e.h) return bad("Lage fehlt (von … bis …)");
		return e;
	}
	// linie: oben <Maß> [| Name]
	const pos = cells.find((c) => /^(oben|unten)\s+[\d.,]+$/i.test(c)) ?? (/^[\d.,]+$/.test(label) ? `oben ${label}` : undefined);
	if (!pos) return bad("Lage fehlt (oben 2,5)");
	const m = /^(oben|unten)\s+([\d.,]+)$/i.exec(pos)!;
	const d = (num(m[2]) ?? 0) * k;
	const name = cells.find((c) => c !== pos && !/^[\d.,]+$/.test(c) && !/^(oben|unten)\s/i.test(c)) ?? "";
	const below = m[1].toLowerCase() === "unten";
	return { kind: "line", label: name, key: `line:${name || pos}`, x: 0, y: below ? v.height - d : d, w: v.width, my: `${below ? "unten" : "oben"} ${fmt(d)}`, fromBottom: below };
}

/** `2,5 / 2,5 / 3 / 2` (left / right / top / bottom), `2,5 / 3` (sides / top and bottom) or one value for all. */
export function parseMargins(text: string): [number, number, number, number] | undefined {
	const parts = text.trim().split(/\s*\/\s*|\s+/).filter(Boolean);
	const nums = parts.map((p) => parseNumber(p));
	if (!nums.length || nums.some((n) => n === undefined)) return undefined;
	const n = nums as number[];
	if (n.length === 1) return [n[0], n[0], n[0], n[0]];
	if (n.length === 2) return [n[0], n[0], n[1], n[1]];
	if (n.length === 4) return [n[0], n[1], n[2], n[3]];
	return undefined;
}

/** Differences of the second variant against the first, per element (in mm). */
export function diff(a: PageVariant, b: PageVariant, tol: number): PageDiff[] {
	const out: PageDiff[] = [];
	const over = (n: number | undefined, limit: number) => n !== undefined && Math.abs(n) > limit + 1e-9;
	for (const e of a.elements) {
		const o = b.elements.find((x) => x.key === e.key);
		if (!o) {
			out.push({ key: e.key, label: e.label, kind: e.kind, missing: 1, over: true });
			continue;
		}
		// Boxes placed from the right edge compare their right edges (the measure that was set).
		const right = e.kind === "box" && e.fromRight && o.fromRight;
		const dx = e.kind === "line" ? undefined : right ? o.x + (o.w ?? 0) - (e.x + (e.w ?? 0)) : o.x - e.x;
		const d: PageDiff = { key: e.key, label: e.label, kind: e.kind, dx, dy: o.y - e.y, over: false };
		if (e.kind === "text" && e.size !== undefined && o.size !== undefined) d.dsize = o.size - e.size;
		if (e.kind === "box") {
			d.dw = (o.w ?? 0) - (e.w ?? 0);
			d.dh = (o.h ?? 0) - (e.h ?? 0);
		}
		if (e.kind === "bar") d.dh = (o.h ?? 0) - (e.h ?? 0);
		d.overX = over(d.dx, tol);
		d.overY = over(d.dy, tol);
		d.overSize = over(d.dsize, 0.01) || over(d.dw, tol) || over(d.dh, tol);
		d.over = !!(d.overX || d.overY || d.overSize);
		out.push(d);
	}
	for (const o of b.elements) if (!a.elements.some((e) => e.key === o.key)) out.push({ key: o.key, label: o.label, kind: o.kind, missing: 0, over: true });
	return out;
}
