import { el } from "../../core/dom";
import type { CardState, RenderEnv } from "../../core/env";
import { STATUS } from "../../core/status";
import { badge, copyButton, foot, frame, notice } from "../../core/ui";
import { Rule } from "./model";

/**
 * Card layout:
 *   head  – status badge, title, date, copy button
 *   body  – the rule (Markdown)
 *   pair  – ✓ richtig / ✗ falsch in two columns
 *   open  – open points (yellow list)
 *   footer – source · see also · replaces
 * `ansicht: zeile` shows only the head; a click opens the rest.
 */
export function renderRule(container: HTMLElement, x: Rule, env: RenderEnv, state: CardState): void {
	const o = x.opts;
	const s = STATUS[o.status];
	const line = o.view === "line";
	const card = frame(container, `wc-rule is-${o.status}${s.muted ? " is-muted" : ""}${line ? " is-line" : ""}`, o.color);

	const h = el(card, line ? "button" : "div", { cls: "wc-head wc-rule-head", attr: line ? { type: "button" } : {} });
	if (line) {
		env.icon(el(h, "span", { cls: "wc-rule-toggle", attr: { "aria-hidden": "true" } }), "chevron-right");
		h.setAttribute("aria-expanded", String(!!state.expanded));
	}
	badge(h, env, o.status).title = s.hint ?? s.label;
	el(h, "span", { cls: "wc-title wc-rule-title", text: o.title ?? "Regel", title: o.title ?? "" });
	if (o.since) el(h, "span", { cls: "wc-aside", text: o.since, title: `seit ${o.since}` });
	if (o.copy && x.plain && !line) copyButton(h, x.plain, env, "Regel kopieren");

	const rest = el(card, "div", "wc-rule-rest");
	if (s.hint && o.status !== "festgelegt") el(rest, "div", { cls: "wc-rule-hint", text: s.hint.charAt(0).toUpperCase() + s.hint.slice(1) });
	notice(rest, env, x.problems);
	if (x.body) env.markdown(el(rest, "div", "wc-rule-body"), x.body);

	if (o.right.length || o.wrong.length) {
		const pair = el(rest, "div", `wc-rule-pair is-${o.format}`);
		const col = (cls: string, icon: string, label: string, items: string[]) => {
			if (!items.length) return;
			const c = el(pair, "div", `wc-rule-col ${cls}`);
			const t = el(c, "div", "wc-rule-col-head");
			env.icon(el(t, "span", { cls: "wc-rule-mark", attr: { "aria-hidden": "true" } }), icon);
			el(t, "span", { text: label });
			for (const it of items) el(c, "div", { cls: "wc-rule-example", text: it });
		};
		col("is-right", "check", "richtig", o.right);
		col("is-wrong", "x", "falsch", o.wrong);
	}

	if (o.open.length) {
		const box = el(rest, "div", "wc-rule-open");
		const t = el(box, "div", "wc-rule-open-head");
		env.icon(el(t, "span", { cls: "wc-rule-mark", attr: { "aria-hidden": "true" } }), "help-circle");
		el(t, "span", { text: o.open.length > 1 ? "Offene Punkte" : "Offener Punkt" });
		const ul = el(box, "ul");
		for (const it of o.open) env.inline(el(ul, "li"), it);
	}

	foot(rest, env, { quelle: o.source, bezug: o.refs.length ? o.refs.join(", ") : undefined, ersetzt: o.replaces });

	if (line) {
		const update = () => {
			card.classList.toggle("is-open", !!state.expanded);
			h.setAttribute("aria-expanded", String(!!state.expanded));
		};
		h.addEventListener("click", (e) => {
			if ((e.target as HTMLElement).closest("a")) return;
			e.preventDefault();
			state.expanded = !state.expanded;
			update();
		});
		update();
	}
}
