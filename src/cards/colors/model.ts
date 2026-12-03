/**
 * Colour card (`farben` / `colors` code block): colour swatches with name,
 * hex and RGB value, usage and optional contrast values.
 */
import { CardColor, COLOR_NAMES } from "../../core/colors";
import { OptionReader, OptionSpec } from "../../core/options";
import { parseHeader, splitSource } from "../../core/source";
import { StatusId, statusChoices } from "../../core/status";
import { formatDate, splitCells } from "../../core/text";

export interface ColorValue {
	raw: string;
	/** `#RRGGBB`, upper case. */
	hex: string;
	rgb: [number, number, number];
	/** WCAG contrast ratio against white and black. */
	vsWhite: number;
	vsBlack: number;
	/** Text colour that reads best on the swatch. */
	ink: "light" | "dark";
}

export interface Swatch {
	/** One value, or two for `A ≈ B` (same purpose, different values). */
	values: ColorValue[];
	name?: string;
	use?: string;
	line: number;
}

export type ColorView = "tiles" | "list";

export interface ColorOptions {
	title?: string;
	/** 0 = automatic. */
	columns: number;
	view: ColorView;
	contrast: boolean;
	status: StatusId;
	source?: string;
	hint?: string;
	since?: string;
	copy: boolean;
	color: CardColor;
}

export interface ColorCard {
	opts: ColorOptions;
	problems: string[];
	swatches: Swatch[];
	plain: string;
}

export const COLOR_OPTIONS: OptionSpec = {
	title: ["titel", "title"],
	columns: ["spalten", "columns"],
	view: ["ansicht", "view"],
	contrast: ["kontrast", "contrast"],
	status: ["status"],
	source: ["quelle", "source"],
	hint: ["hinweis", "hint", "note"],
	since: ["seit", "since"],
	copy: ["kopieren", "copy"],
	color: ["farbe", "color", "colour"],
};

const VIEWS: Record<string, ColorView> = { kacheln: "tiles", kachel: "tiles", tiles: "tiles", raster: "tiles", liste: "list", list: "list" };
const COLOR_STATUS: StatusId[] = ["gueltig", "entwurf", "veraltet"];

export function parseColors(source: string, defaults: { copy: boolean }): ColorCard {
	const split = splitSource(source, OptionReader.knows(COLOR_OPTIONS));
	const header = parseHeader(split.header);
	const r = new OptionReader(header.entries, COLOR_OPTIONS);
	const cols = r.text("columns");
	let columns = 0;
	if (cols && cols.toLowerCase() !== "auto") {
		if (/^[1-9]\d?$/.test(cols)) columns = Number(cols);
		else r.problems.push(`spalten muss auto oder eine Zahl sein, ist „${cols}“`);
	}
	const opts: ColorOptions = {
		title: r.text("title"),
		columns,
		view: r.choice("view", VIEWS, "tiles", ["kacheln", "liste"]),
		contrast: r.flag("contrast", false),
		status: r.choice("status", statusChoices(COLOR_STATUS), "gueltig", ["gültig", "entwurf", "veraltet"]),
		source: r.text("source"),
		hint: r.text("hint"),
		since: formatDate(r.text("since")),
		copy: r.flag("copy", defaults.copy),
		color: r.choice("color", COLOR_NAMES, "accent"),
	};
	const problems = [...header.problems, ...r.problems];
	const swatches: Swatch[] = [];
	split.body.split(/\r?\n/).forEach((raw, i) => {
		const line = raw.trim();
		if (!line || /^#(\s|$)/.test(line)) return;
		const [value, name, ...use] = splitCells(line);
		const values: ColorValue[] = [];
		for (const part of value.split(/\s*(?:≈|~|=~)\s*/)) {
			const v = parseColor(part);
			if (v) values.push(v);
			else problems.push(`„${part}“ ist kein Farbwert (#RRGGBB, RRGGBB oder rgb(…))`);
		}
		if (values.length) swatches.push({ values: values.slice(0, 2), name: name || undefined, use: use.join(" | ") || undefined, line: i + 1 });
	});
	const plain = swatches.map((s) => [s.values.map((v) => v.hex).join(" ≈ "), s.name, s.use].filter(Boolean).join(" | ")).join("\n");
	return { opts, problems, swatches, plain };
}

/** `#767171`, `767171`, `#abc`, `rgb(118, 113, 113)` → colour, or null. */
export function parseColor(raw: string): ColorValue | null {
	const s = raw.trim();
	let rgb: [number, number, number] | null = null;
	const hex = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(s);
	if (hex) {
		const h = hex[1].length === 3 ? hex[1].replace(/./g, (c) => c + c) : hex[1];
		rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
	}
	const fn = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/i.exec(s);
	if (fn) rgb = [Number(fn[1]), Number(fn[2]), Number(fn[3])];
	if (!rgb || rgb.some((n) => n > 255)) return null;
	const L = luminance(rgb);
	const vsWhite = 1.05 / (L + 0.05);
	const vsBlack = (L + 0.05) / 0.05;
	return {
		raw: s,
		hex: `#${rgb.map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase()}`,
		rgb,
		vsWhite,
		vsBlack,
		ink: vsWhite >= vsBlack ? "light" : "dark",
	};
}

function luminance([r, g, b]: [number, number, number]): number {
	const lin = (c: number) => {
		const v = c / 255;
		return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export const rgbText = (v: ColorValue) => `rgb(${v.rgb.join(", ")})`;
