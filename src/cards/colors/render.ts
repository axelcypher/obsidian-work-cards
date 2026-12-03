import { el } from "../../core/dom";
import type { RenderEnv } from "../../core/env";
import { STATUS } from "../../core/status";
import { formatShort } from "../../core/text";
import { flashCopied, foot, frame, head, hint, notice, statusLine } from "../../core/ui";
import { ColorCard, ColorValue, Swatch, rgbText } from "./model";

/**
 * Card layout: head, then one tile per colour (swatch on top, name, hex and
 * RGB value, usage) or one row per colour (`ansicht: liste`). Clicking a
 * value copies it; Shift+click on the hex value copies RGB.
 */
export function renderColors(container: HTMLElement, x: ColorCard, env: RenderEnv): void {
	const o = x.opts;
	const muted = STATUS[o.status].muted;
	const card = frame(container, `wc-colors${muted ? " is-muted" : ""}`, o.color);
	head(card, env, {
		icon: "palette",
		title: o.title ?? "Farben",
		kind: o.title ? "Farben" : undefined,
		status: o.status !== "gueltig" ? o.status : undefined,
		copy: o.copy && x.swatches.length ? x.plain : undefined,
		copyLabel: "Farbwerte kopieren",
	});
	statusLine(card, env, o.status);
	notice(card, env, x.problems);

	const grid = el(card, "div", `wc-co-grid is-${o.view}`);
	if (o.columns) {
		grid.style.setProperty("--wc-cols", String(o.columns));
		grid.classList.add("has-cols");
	}
	if (!x.swatches.length) el(grid, "div", { cls: "wc-empty", text: "Noch keine Farben. Je Zeile: #RRGGBB | Name | Verwendung" });
	for (const s of x.swatches) tile(grid, s, o.contrast, env);

	hint(card, env, o.hint);
	foot(card, env, { seit: o.since, quelle: o.source });
}

function tile(parent: HTMLElement, s: Swatch, contrast: boolean, env: RenderEnv): void {
	const mixed = s.values.length > 1;
	const t = el(parent, "div", `wc-co-tile${mixed ? " is-mixed" : ""}`);
	const sw = el(t, "div", { cls: "wc-co-swatch", attr: { role: "img", "aria-label": `${s.name ?? "Farbe"}: ${s.values.map((v) => v.hex).join(" und ")}` } });
	for (const v of s.values) {
		const half = el(sw, "div", `wc-co-fill is-${v.ink}`);
		half.style.background = v.hex;
		el(half, "span", { cls: "wc-co-sample", text: "Aa", attr: { "aria-hidden": "true" } });
		if (contrast) {
			const c = el(half, "span", "wc-co-contrast");
			el(c, "span", { text: `W ${formatShort(v.vsWhite, 1)}`, title: `Kontrast gegen Weiß ${formatShort(v.vsWhite, 2)} : 1` });
			el(c, "span", { text: `S ${formatShort(v.vsBlack, 1)}`, title: `Kontrast gegen Schwarz ${formatShort(v.vsBlack, 2)} : 1` });
		}
	}
	const info = el(t, "div", "wc-co-info");
	const top = el(info, "div", "wc-co-name-row");
	el(top, "span", { cls: "wc-co-name", text: s.name ?? s.values.map((v) => v.hex).join(" ≈ ") });
	if (mixed) el(top, "span", { cls: "wc-co-mixed", text: "uneinheitlich", title: "Zwei Fundstellen nutzen für denselben Zweck verschiedene Werte" });
	for (const v of s.values) values(info, v, env);
	if (s.use) env.inline(el(info, "div", "wc-co-use"), s.use);
}

function values(parent: HTMLElement, v: ColorValue, env: RenderEnv): void {
	const row = el(parent, "div", "wc-co-values");
	const hex = el(row, "button", { cls: "wc-co-value", text: v.hex, attr: { type: "button" }, title: "Klicken: Hex kopieren · Umschalt+Klick: RGB kopieren" });
	el(row, "span", { cls: "wc-co-dot", text: "·", attr: { "aria-hidden": "true" } });
	const rgb = el(row, "button", { cls: "wc-co-value is-rgb", text: `RGB ${v.rgb.join(" ")}`, attr: { type: "button" }, title: `${rgbText(v)} kopieren` });
	const copy = (b: HTMLElement, text: string) => (e: MouseEvent) => {
		e.preventDefault();
		e.stopPropagation();
		void env.copy(text).then(() => flashCopied(b));
	};
	hex.addEventListener("click", (e) => copy(hex, e.shiftKey ? rgbText(v) : v.hex)(e));
	rgb.addEventListener("click", copy(rgb, rgbText(v)));
}
