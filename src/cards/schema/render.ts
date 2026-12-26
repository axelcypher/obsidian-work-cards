import { COLOR_VARS } from "../../core/colors";
import { el, txt } from "../../core/dom";
import type { RenderEnv } from "../../core/env";
import { STATUS } from "../../core/status";
import { foot, frame, head, hint, linkedHighlight, notice, statusLine } from "../../core/ui";
import { ExamplePiece, LegendRow, Schema, SchemaElement, patternText } from "./model";

/**
 * Card layout:
 *   head     – title, status badge, copy button
 *   pattern  – the elements as fields (placeholders coloured, literals neutral)
 *   examples – each example split against the pattern, parts underlined in their colour
 *   legend   – colour · name · Pflicht/optional/fest · description · example value
 *   hint, footer
 */
export function renderSchema(container: HTMLElement, x: Schema, env: RenderEnv): void {
	const o = x.opts;
	const muted = STATUS[o.status].muted;
	const card = frame(container, `wc-schema${muted ? " is-muted" : ""}`, o.color);
	head(card, env, {
		icon: "brackets",
		title: o.title ?? "Benennungsschema",
		kind: o.title ? "Schema" : undefined,
		status: o.status !== "gueltig" ? o.status : undefined,
		copy: o.copy && o.pattern ? patternText(x) : undefined,
		copyLabel: "Muster kopieren",
	});
	statusLine(card, env, o.status);
	notice(card, env, x.problems);

	if (x.elements.length) {
		const sec = el(card, "div", "wc-sc-section wc-sc-pattern-wrap");
		el(sec, "div", { cls: "wc-sc-label", text: "Muster" });
		const row = el(sec, "div", { cls: "wc-sc-pattern", attr: { role: "list", "aria-label": `Muster: ${patternText(x)}` } });
		let group: HTMLElement = row;
		x.elements.forEach((e, i) => {
			const sep = x.seps[i];
			const glued = i > 0 && sep === "";
			if (!glued) {
				if (sep) separator(row, sep, o.separators === "show");
				group = x.elements[i + 1] && x.seps[i + 1] === "" ? el(row, "span", "wc-sc-group") : row;
			}
			field(group, e, x, env);
		});
		if (x.tail) separator(row, x.tail, o.separators === "show");
		if (o.ext) el(row, "span", { cls: "wc-sc-ext", text: o.ext });
		if (o.replaces) {
			const r = el(sec, "div", "wc-sc-replaced");
			txt(r, "statt bisher: ");
			el(r, "s", { text: o.replaces });
		}
	}

	if (x.examples.length) {
		const sec = el(card, "div", "wc-sc-section");
		el(sec, "div", { cls: "wc-sc-label", text: x.examples.length > 1 ? "Beispiele" : "Beispiel" });
		for (const ex of x.examples) {
			const line = el(sec, "div", `wc-sc-example${ex.pieces || !o.pattern ? "" : " is-bad"}`);
			if (!ex.pieces) {
				el(line, "span", { cls: "wc-sc-example-text", text: ex.text });
				if (o.pattern) el(line, "span", { cls: "wc-sc-bad", text: `passt nicht zum Muster ab ‚${ex.failAt}‘` });
				continue;
			}
			const text = el(line, "span", "wc-sc-example-text");
			for (const p of ex.pieces) piece(text, p);
			if (o.ext) el(text, "span", { cls: "wc-sc-ext", text: o.ext });
		}
	}

	if (x.legend.length) legend(card, x.legend, env);
	hint(card, env, o.hint);
	foot(card, env, { seit: o.since, quelle: o.source });
	linkedHighlight(card);
}

function separator(parent: HTMLElement, sep: string, show: boolean): void {
	for (const ch of sep.replace(/ +/g, " ")) {
		if (ch === " ") el(parent, "span", { cls: `wc-sc-sep is-space${show ? "" : " is-hidden"}`, text: show ? "␣" : "", attr: { "aria-label": "Leerzeichen" }, title: "Leerzeichen" });
		else el(parent, "span", { cls: "wc-sc-sep is-char", text: ch, title: `Trennzeichen ${ch}` });
	}
}

function caption(e: { type: string; optional: boolean }): string {
	const parts: string[] = [];
	if (e.type === "literal") parts.push("fest");
	if (e.type === "choice") parts.push("Auswahl");
	if (e.optional) parts.push("optional");
	return parts.join(" · ");
}

function field(parent: HTMLElement, e: SchemaElement, x: Schema, env: RenderEnv): void {
	const cls = `wc-sc-field is-${e.type}${e.optional ? " is-optional" : ""}`;
	const f = el(parent, "span", { cls, attr: { role: "listitem", "data-wc-key": e.key, tabindex: "0" } });
	const c = x.colors[e.key];
	if (c) f.style.setProperty("--wc-c", COLOR_VARS[c]);
	const box = el(f, "span", "wc-sc-box");
	el(box, "span", { cls: "wc-sc-name", text: e.label });
	if (e.type === "choice") env.icon(el(box, "span", { cls: "wc-sc-chevron", attr: { "aria-hidden": "true" } }), "chevron-down");
	el(f, "span", { cls: "wc-sc-cap", text: caption(e) });
	const desc = x.legend.find((l) => l.key === e.key)?.part?.description;
	f.title = [e.type === "literal" ? `fester Text „${e.label}“` : e.label, caption(e), desc].filter(Boolean).join(" – ");
}

function piece(parent: HTMLElement, p: ExamplePiece): void {
	if (p.kind === "sep") {
		el(parent, "span", { cls: "wc-sc-psep", text: p.text });
		return;
	}
	const s = el(parent, "span", { cls: p.kind === "gap" ? "wc-sc-gap" : `wc-sc-part is-${p.type}`, attr: { "data-wc-key": p.key }, title: p.kind === "gap" ? `${p.key} ausgelassen` : p.key });
	if (p.color) s.style.setProperty("--wc-c", COLOR_VARS[p.color]);
	s.textContent = p.kind === "gap" ? "–" : p.text;
}

function legend(card: HTMLElement, rows: LegendRow[], env: RenderEnv): void {
	const sec = el(card, "div", "wc-sc-section wc-sc-legend-wrap");
	const table = el(sec, "div", { cls: "wc-sc-legend", attr: { role: "table", "aria-label": "Legende" } });
	const headRow = el(table, "div", { cls: "wc-sc-lrow is-head", attr: { role: "row" } });
	for (const h of ["", "Baustein", "Art", "Beschreibung", "Beispiel"]) el(headRow, "span", { cls: "wc-sc-lcell", text: h, attr: { role: "columnheader" } });
	for (const r of rows) {
		const row = el(table, "div", { cls: `wc-sc-lrow is-${r.type}${r.optional ? " is-optional" : ""}`, attr: { role: "row", "data-wc-key": r.key } });
		if (r.color) row.style.setProperty("--wc-c", COLOR_VARS[r.color]);
		el(el(row, "span", { cls: "wc-sc-lcell is-swatch", attr: { role: "cell" } }), "span", { cls: "wc-sc-swatch", attr: { "aria-hidden": "true" } });
		el(row, "span", { cls: "wc-sc-lcell is-name", text: r.type === "placeholder" ? `<${r.key}>` : r.key, attr: { role: "cell" } });
		el(row, "span", { cls: "wc-sc-lcell is-art", text: r.type === "literal" ? (r.optional ? "fest, optional" : "fest") : r.optional ? "optional" : "Pflicht", attr: { role: "cell" } });
		const desc = el(row, "span", { cls: "wc-sc-lcell is-desc", attr: { role: "cell" } });
		const part = r.part;
		if (part?.values) {
			const list = el(desc, "span", "wc-sc-values");
			for (const v of part.values) {
				const item = el(list, "span", "wc-sc-value");
				el(item, "code", { text: v.code });
				env.inline(el(item, "span"), v.meaning);
			}
		} else if (part?.description) env.inline(desc, part.description);
		else if (r.choices) {
			const list = el(desc, "span", "wc-sc-values");
			for (const v of r.choices) el(el(list, "span", "wc-sc-value"), "code", { text: v });
		} else el(desc, "span", { cls: "wc-sc-none", text: "keine Beschreibung" });
		if (part?.pattern) desc.title = `Prüfmuster: ${part.pattern}`;
		const ex = el(row, "span", { cls: "wc-sc-lcell is-example", attr: { role: "cell" } });
		if (part?.example) el(ex, "code", { text: part.example });
	}
}
