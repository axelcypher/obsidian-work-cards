/** Lengths and font sizes for the page and type cards. */
import { parseNumber } from "./options";

export const PT_MM = 25.4 / 72;

export type Unit = "mm" | "cm";

export const UNIT_MM: Record<Unit, number> = { mm: 1, cm: 10 };

/** `48 pt`, `3 mm`, `0,3 cm`, `11` (pt) → size in mm, or undefined. */
export function parseSize(text: string): { mm: number; unit: "pt" | "mm" } | undefined {
	const m = /^\s*([\d.,]+)\s*(pt|mm|cm|px)?\s*$/i.exec(text);
	if (!m) return undefined;
	const n = parseNumber(m[1]);
	if (n === undefined) return undefined;
	const u = (m[2] ?? "pt").toLowerCase();
	if (u === "mm") return { mm: n, unit: "mm" };
	if (u === "cm") return { mm: n * 10, unit: "mm" };
	if (u === "px") return { mm: n * 0.75 * PT_MM, unit: "pt" };
	return { mm: n * PT_MM, unit: "pt" };
}

/** Paper sizes in mm (portrait). */
export const PAPER: Record<string, [number, number]> = {
	a0: [841, 1189], a1: [594, 841], a2: [420, 594], a3: [297, 420], a4: [210, 297], a5: [148, 210], a6: [105, 148],
	letter: [215.9, 279.4], legal: [215.9, 355.6],
};

/** `A4 hoch`, `A3 quer`, `21 × 29,7` (in the card's unit) → [width, height] in mm. */
export function parseFormat(text: string, unit: Unit): [number, number] | undefined {
	const t = text.trim().toLowerCase();
	const named = /^([a-z]+\d?)\s*(hoch|quer|portrait|landscape|hochformat|querformat)?$/.exec(t);
	if (named && PAPER[named[1]]) {
		const [w, h] = PAPER[named[1]];
		return /quer|landscape/.test(named[2] ?? "") ? [h, w] : [w, h];
	}
	const dims = /^([\d.,]+)\s*[×x*]\s*([\d.,]+)$/.exec(t);
	if (dims) {
		const w = parseNumber(dims[1]);
		const h = parseNumber(dims[2]);
		if (w && h) return [w * UNIT_MM[unit], h * UNIT_MM[unit]];
	}
	return undefined;
}
