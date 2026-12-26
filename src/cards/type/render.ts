import { el, txt } from "../../core/dom";
import type { RenderEnv } from "../../core/env";
import { fontStack } from "../../core/fonts";
import { formatShort } from "../../core/text";
import { fontNote, foot, frame, head, hint, linkedHighlight, notice, statusLine } from "../../core/ui";
import { PT_MM } from "../../core/units";
import { otherSize, TypeCard, TypeLevel, TypeOptions, TypeRow } from "./model";

/**
 * Card layout: head, a line with font, scale and how the sizes are shown,
 * then one row per type level (use and sizes on the left, the sample in its
 * size on the right, a bar of the em height); for two variants a table with
 * both samples per level and the difference, differing levels marked.
 */
const LARGEST_PX = 46;
const MAX_PX_PER_MM = 11;

export function renderType(container: HTMLElement, x: TypeCard, env: RenderEnv): void {
	const o = x.opts;
	const compare = x.parts.length > 1;
	const card = frame(container, `wc-type${compare ? " is-compare" : ""}`, o.color);
	head(card, env, {
		icon: "type",
		title: o.title ?? "Schriftmuster",
		kind: o.title ? "Schrift" : undefined,
		status: o.status !== "gueltig" ? o.status : undefined,
	});
	statusLine(card, env, o.status);
	notice(card, env, x.problems);

	const all = x.parts.flatMap((p) => p.levels);
	if (!all.length) return finish(card, env, o);
	const largest = Math.max(...all.map((l) => l.size));
	// Largest level at LARGEST_PX, but never more than MAX_PX_PER_MM (small ranges would turn huge).
	const pxPerMm = Math.min(LARGEST_PX / largest, MAX_PX_PER_MM);
	const fontSize = (l: TypeLevel) => (o.view === "original" ? `${formatCss(l.size)}mm` : `${formatCss(l.size * pxPerMm)}px`);

	const meta = el(card, "div", "wc-ty-meta");
	const fonts = Array.from(new Set(x.parts.map((p) => p.font ?? o.font)));
	chip(meta, env, "type", fonts.join(" / "));
	if (o.scaleText) chip(meta, env, "ruler", `Maßstab ${o.scaleText}`);
	chip(meta, env, o.view === "original" ? "maximize" : "scaling", o.view === "original" ? "Originalgröße (am Bildschirm ungefähr)" : "Größen im richtigen Verhältnis");

	if (compare) compareTable(card, x, fontSize, o);
	else {
		const p = x.parts[0];
		const stack = fontStack(p.font ?? o.font);
		const list = el(card, "div", "wc-ty-list");
		for (const l of p.levels) {
			const row = el(list, "div", { cls: "wc-ty-row", attr: { "data-wc-key": l.key } });
			const m = el(row, "div", "wc-ty-info");
			el(m, "div", { cls: "wc-ty-use", text: l.use });
			sizes(m, l, o);
			sample(el(row, "div", "wc-ty-sample-cell"), l, stack, fontSize(l));
		}
	}
	for (const f of fonts) fontNote(card, env, f);
	linkedHighlight(card);
	finish(card, env, o);
}

function finish(card: HTMLElement, env: RenderEnv, o: TypeOptions): void {
	hint(card, env, o.hint);
	foot(card, env, { seit: o.since, quelle: o.source });
}

function chip(parent: HTMLElement, env: RenderEnv, icon: string, text: string): void {
	const c = el(parent, "span", "wc-ty-chip");
	env.icon(el(c, "span", { cls: "wc-ty-chip-icon", attr: { "aria-hidden": "true" } }), icon);
	txt(c, text);
}

function formatCss(n: number): string {
	return String(Math.round(n * 100) / 100);
}

/** Size as written, the other unit, style, and the size in the model at the given scale. */
function sizes(parent: HTMLElement, l: TypeLevel, o: TypeOptions): void {
	const line = el(parent, "div", "wc-ty-sizes");
	el(line, "span", { cls: "wc-ty-size", text: l.sizeText.replace(".", ",") });
	const other = otherSize(l);
	el(line, "span", { cls: "wc-ty-size-alt", text: `≈ ${formatShort(other.value, 1)} ${other.unit}` });
	if (l.style) el(line, "span", { cls: "wc-ty-style", text: l.style });
	if (o.scale) {
		const m = (l.size * o.scale) / 1000;
		el(line, "span", { cls: "wc-ty-model", text: `≙ ${m < 1 ? `${formatShort(m * 100, 1)} cm` : `${formatShort(m, 2)} m`} im Modell`, title: `bei ${o.scaleText}` });
	}
}

function sample(parent: HTMLElement, l: TypeLevel, stack: string, size: string): void {
	const wrap = el(parent, "div", "wc-ty-sample-wrap");
	wrap.style.setProperty("--wc-ty-size", size);
	el(wrap, "span", { cls: "wc-ty-em", attr: { "aria-hidden": "true" }, title: "Schriftgrad (Kegelhöhe)" });
	const s = el(wrap, "span", { cls: `wc-ty-sample${l.sampleFromUse ? " is-use" : ""}${l.gray ? " is-gray" : ""}`, text: l.sample });
	s.style.fontFamily = stack;
	s.style.fontWeight = String(l.weight);
	if (l.italic) s.style.fontStyle = "italic";
}

function compareTable(card: HTMLElement, x: TypeCard, fontSize: (l: TypeLevel) => string, o: TypeOptions): void {
	const [a, b] = x.parts;
	const wrap = el(card, "div", "wc-ty-compare");
	const head = el(wrap, "div", "wc-ty-crow is-head");
	el(head, "div", { cls: "wc-ty-cuse", text: "Verwendung" });
	el(head, "div", { cls: "wc-ty-cv", text: a.title ?? "Variante 1" });
	el(head, "div", { cls: "wc-ty-cv is-b", text: b.title ?? "Variante 2" });
	el(head, "div", { cls: "wc-ty-cdiff", text: "Abweichung" });
	const stacks = [fontStack(a.font ?? o.font), fontStack(b.font ?? o.font)];
	for (const r of x.rows) {
		const row = el(wrap, "div", { cls: `wc-ty-crow${r.over ? " is-over" : ""}`, attr: { "data-wc-key": r.key } });
		el(row, "div", { cls: "wc-ty-cuse", text: r.use });
		[r.a, r.b].forEach((l, i) => {
			const c = el(row, "div", `wc-ty-cv${i ? " is-b" : ""}`);
			el(c, "span", { cls: "wc-ty-clabel", text: (i ? b.title : a.title) ?? `Variante ${i + 1}` });
			if (!l) {
				el(c, "span", { cls: "wc-ty-missing", text: "fehlt" });
				return;
			}
			sizes(c, l, { ...o, scale: undefined });
			sample(c, l, stacks[i], fontSize(l));
		});
		el(row, "div", { cls: "wc-ty-cdiff", text: diffText(r, a.title ?? "Variante 1", b.title ?? "Variante 2") });
	}
}

function diffText(r: TypeRow, ta: string, tb: string): string {
	if (!r.a || !r.b) return `nur in ${r.a ? ta : tb}`;
	const parts: string[] = [];
	if (r.dsize !== undefined && Math.abs(r.dsize) > 0.01) {
		const unit = r.a.unit === "mm" && r.b.unit === "mm" ? "mm" : "pt";
		const d = unit === "mm" ? r.dsize : r.dsize / PT_MM;
		parts.push(`${d > 0 ? "+" : "−"}${formatShort(Math.abs(d), 1)} ${unit}`);
	}
	if (r.styleDiff) parts.push(`${r.a.style || "normal"} ↔ ${r.b.style || "normal"}`);
	return parts.length ? parts.join(" · ") : "gleich";
}
