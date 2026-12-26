import { CardColor, COLOR_VARS } from "./colors";
import { el, txt } from "./dom";

/** Writes text with `<placeholders>` as coloured chips (same colours as in the schema card). */
export function withPlaceholders(parent: HTMLElement, text: string, colors: Record<string, CardColor>): void {
	let last = 0;
	for (const m of text.matchAll(/<([^<>]+)>/g)) {
		const at = m.index ?? 0;
		if (at > last) txt(parent, text.slice(last, at));
		const chip = el(parent, "span", { cls: "wc-ph", text: m[1], attr: { "data-wc-key": m[1] }, title: `Platzhalter ${m[1]}` });
		const c = colors[m[1]];
		if (c) chip.style.setProperty("--wc-c", COLOR_VARS[c]);
		last = at + m[0].length;
	}
	if (last < text.length) txt(parent, text.slice(last));
}
