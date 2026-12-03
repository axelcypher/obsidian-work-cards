/**
 * Font families for the page and type cards: a CSS stack with metric-compatible
 * stand-ins (same widths) and a check which of them the device really has.
 */

/** Stand-ins with the same character widths, then a generic family. */
const STAND_INS: Record<string, { alt: string[]; generic: string }> = {
	arial: { alt: ["Liberation Sans", "Arimo", "Helvetica Neue", "Helvetica"], generic: "sans-serif" },
	helvetica: { alt: ["Helvetica Neue", "Arial", "Liberation Sans", "Arimo"], generic: "sans-serif" },
	"times new roman": { alt: ["Liberation Serif", "Tinos", "Times"], generic: "serif" },
	"courier new": { alt: ["Liberation Mono", "Cousine", "Courier"], generic: "monospace" },
	calibri: { alt: ["Carlito"], generic: "sans-serif" },
	cambria: { alt: ["Caladea"], generic: "serif" },
	verdana: { alt: ["DejaVu Sans"], generic: "sans-serif" },
	georgia: { alt: ["Gelasio"], generic: "serif" },
};

function quote(f: string): string {
	return /^[\w-]+$/.test(f) && !/^\d/.test(f) ? f : `"${f.replace(/"/g, "")}"`;
}

function standIns(family: string): { alt: string[]; generic: string } {
	return STAND_INS[family.trim().toLowerCase()] ?? { alt: [], generic: /serif|roman|antiqua|garamond/i.test(family) && !/sans/i.test(family) ? "serif" : "sans-serif" };
}

/** CSS `font-family` value: the family, its stand-ins, a generic family. */
export function fontStack(family: string): string {
	const f = standIns(family);
	return [family.trim(), ...f.alt].map(quote).concat(f.generic).join(", ");
}

/**
 * Whether the device has the font installed: compares text widths against the
 * generic families (a missing font falls back to them). `undefined` when it
 * cannot be measured (no canvas, e.g. in tests).
 */
export function fontInstalled(family: string, doc: Document | undefined = typeof document !== "undefined" ? document : undefined): boolean | undefined {
	const ctx = doc?.createElement("canvas").getContext?.("2d");
	if (!ctx) return undefined;
	const sample = "mmmmmmmmmmlli WQ@#0123456789";
	for (const generic of ["monospace", "serif", "sans-serif"]) {
		ctx.font = `72px ${generic}`;
		const base = ctx.measureText(sample).width;
		ctx.font = `72px ${quote(family.trim())}, ${generic}`;
		if (Math.abs(ctx.measureText(sample).width - base) > 0.5) return true;
	}
	return false;
}

/** Which font of the stack is shown, and whether that is the requested one. */
export function resolveFont(family: string, doc?: Document): { stack: string; shown?: string; missing: boolean } {
	const stack = fontStack(family);
	const has = fontInstalled(family, doc);
	if (has === undefined || has) return { stack, missing: false };
	const shown = standIns(family).alt.find((f) => fontInstalled(f, doc));
	return { stack, shown, missing: true };
}
