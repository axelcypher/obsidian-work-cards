import { el, txt } from "../../core/dom";
import type { RenderEnv } from "../../core/env";
import { formatNumber, formatShort } from "../../core/text";
import { badge, foot, frame, head, hint, notice, statusLine } from "../../core/ui";
import { CalcLine, Flow, FlowOptions, FlowPart, OP_SIGNS, Step } from "./model";

/**
 * Card layout: head, then the steps (numbered circles on a line, branches,
 * notes) or the calculation (operator column, steps, intermediate results
 * with rules like a written sum); several calculations side by side.
 */
export function renderFlow(container: HTMLElement, x: Flow, env: RenderEnv): void {
	const o = x.opts;
	const card = frame(container, `wc-flow is-${o.type}`, o.color);
	head(card, env, {
		icon: o.type === "calc" ? "calculator" : "list-ordered",
		title: o.title ?? (o.type === "calc" ? "Rechenweg" : "Ablauf"),
		kind: o.title ? (o.type === "calc" ? "Rechenweg" : "Ablauf") : undefined,
		status: o.status !== "gueltig" ? o.status : undefined,
		copy: o.copy && x.plain ? x.plain : undefined,
		copyLabel: "Als Text kopieren",
	});
	statusLine(card, env, o.status);
	notice(card, env, x.problems);
	const wrap = el(card, "div", `wc-fl-parts${x.parts.length > 1 ? " is-multi" : ""}`);
	for (const p of x.parts) {
		const box = el(wrap, "div", "wc-fl-part");
		if (p.title) el(box, "div", { cls: "wc-fl-part-title", text: p.title });
		if (o.type === "calc") calc(box, p, o);
		else if (o.direction === "horizontal") chain(box, p, env);
		else steps(box, p, env);
	}
	hint(card, env, o.hint);
	foot(card, env, { seit: o.since, quelle: o.source });
}

/* ---------- Steps, vertical ---------- */

function steps(parent: HTMLElement, p: FlowPart, env: RenderEnv): void {
	const ol = el(parent, "ol", "wc-fl-steps");
	p.steps.forEach((s, i) => {
		const li = el(ol, "li", `wc-fl-step is-${s.kind}`);
		const mark = el(li, "span", { cls: "wc-fl-mark", attr: { "aria-hidden": "true" } });
		if (s.kind === "decision") el(el(mark, "span", "wc-fl-diamond"), "span", { text: "?" });
		else el(mark, "span", { cls: "wc-fl-num", text: String(s.number) });
		const body = el(li, "div", "wc-fl-content");
		const t = el(body, "div", "wc-fl-title");
		env.inline(el(t, "span", "wc-fl-title-text"), s.title);
		if (s.status) badge(t, env, s.status);
		if (s.text) env.inline(el(body, "div", "wc-fl-text"), s.text);
		if (s.points.length) points(body, s.points, env);
		if (s.branches.length) branches(body, s, p.steps.slice(i + 1).find((n) => n.kind === "step"), env);
		for (const nt of s.notes) note(body, nt, env);
	});
}

function points(parent: HTMLElement, list: string[], env: RenderEnv): void {
	const ul = el(parent, "ul", "wc-fl-points");
	for (const pt of list) env.inline(el(ul, "li"), pt);
}

function branches(parent: HTMLElement, s: Step, next: Step | undefined, env: RenderEnv): void {
	const box = el(parent, "div", "wc-fl-branches");
	for (const b of s.branches) {
		const yes = /^(ja|yes|j)$/i.test(b.label);
		const no = /^(nein|no|n)$/i.test(b.label);
		const br = el(box, "div", `wc-fl-branch${yes ? " is-yes" : no ? " is-no" : ""}${b.next ? " is-next" : ""}`);
		el(br, "span", { cls: "wc-fl-branch-label", text: b.label });
		const t = el(br, "span", "wc-fl-branch-text");
		if (b.next) {
			env.icon(el(t, "span", { cls: "wc-fl-branch-icon", attr: { "aria-hidden": "true" } }), "arrow-down");
			txt(t, next?.number ? `weiter mit Schritt ${next.number}` : "weiter");
		} else env.inline(t, b.text);
	}
}

function note(parent: HTMLElement, text: string, env: RenderEnv): void {
	const n = el(parent, "div", "wc-fl-note");
	env.icon(el(n, "span", { cls: "wc-fl-note-icon", attr: { "aria-hidden": "true" } }), "alert-triangle");
	env.inline(el(n, "span"), text);
}

/* ---------- Steps, horizontal arrow chain ---------- */

function chain(parent: HTMLElement, p: FlowPart, env: RenderEnv): void {
	const row = el(parent, "ol", "wc-fl-chain");
	p.steps.forEach((s, i) => {
		if (i > 0) env.icon(el(row, "li", { cls: "wc-fl-arrow", attr: { "aria-hidden": "true" } }), "arrow-right");
		const li = el(row, "li", `wc-fl-link is-${s.kind}`);
		const top = el(li, "div", "wc-fl-link-head");
		if (s.kind === "decision") el(el(top, "span", "wc-fl-diamond"), "span", { text: "?" });
		else el(top, "span", { cls: "wc-fl-num", text: String(s.number) });
		env.inline(el(top, "span", "wc-fl-title-text"), s.title);
		if (s.status) badge(li, env, s.status);
		if (s.text) env.inline(el(li, "div", "wc-fl-text"), s.text);
		if (s.points.length) points(li, s.points, env);
		for (const b of s.branches) el(li, "div", { cls: "wc-fl-text is-branch", text: `${b.label}: ${b.next ? "weiter" : b.text}` });
		for (const nt of s.notes) note(li, nt, env);
	});
}

/* ---------- Calculation ---------- */

function calc(parent: HTMLElement, p: FlowPart, o: FlowOptions): void {
	const grid = el(parent, "div", { cls: `wc-fl-calc${o.example ? " is-example" : ""}`, attr: { role: "table" } });
	const money = (n: number | undefined) => (n === undefined ? "" : formatNumber(n, o.digits));
	for (const l of p.calc) {
		const row = el(grid, "div", { cls: `wc-fl-row${l.op ? "" : " is-start"}`, attr: { role: "row" } });
		el(row, "span", { cls: `wc-fl-op${l.op ? ` is-${opName(l)}` : ""}`, text: l.op ? OP_SIGNS[l.op] : "" });
		el(row, "span", { cls: "wc-fl-label", text: l.label });
		el(row, "span", { cls: "wc-fl-rate", text: l.rate !== undefined && !l.rateInLabel ? `${formatShort(l.rate, 3)} %` : "" });
		const amount = o.example ? (l.op ? l.delta : l.total) : l.amount;
		el(row, "span", { cls: `wc-fl-amount${amount === undefined && o.example && l.op ? " is-unknown" : ""}`, text: amount === undefined ? (o.example && (l.op || l.amount === undefined) ? "–" : "") : money(amount) });
		if (l.result) {
			const res = el(grid, "div", { cls: `wc-fl-row is-result${l.final ? " is-final" : ""}${l.mismatch ? " is-mismatch" : ""}`, attr: { role: "row" } });
			el(res, "span", { cls: "wc-fl-op", text: "=" });
			el(res, "span", { cls: "wc-fl-label", text: l.result });
			el(res, "span", { cls: "wc-fl-rate" });
			const a = el(res, "span", { cls: "wc-fl-amount", text: o.example ? (l.total !== undefined ? money(l.total) : "–") : l.expected !== undefined ? money(l.expected) : "" });
			if (l.mismatch && l.expected !== undefined) {
				a.title = `angegeben ${money(l.expected)}, gerechnet ${money(l.total)}`;
				el(res, "span", { cls: "wc-fl-mismatch", text: `angegeben ${money(l.expected)}` });
			}
		}
	}
}

function opName(l: CalcLine): string {
	return l.op === "+" ? "plus" : l.op === "-" ? "minus" : l.op === "*" ? "times" : "divide";
}
