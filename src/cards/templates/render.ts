import { CardColor, COLOR_VARS, paletteColor } from "../../core/colors";
import { withPlaceholders } from "../../core/placeholders";
import { el, txt } from "../../core/dom";
import type { CardState, RenderEnv } from "../../core/env";
import { foot, frame, head, hint, notice, wikiTarget } from "../../core/ui";
import { TEMPLATE_STATUS, Template, TemplateCard, TemplateStatus } from "./model";

const STATUS_ORDER: (TemplateStatus | "")[] = ["fertig", "weit", "teilweise", "anfang", "alt", ""];

/**
 * Card layout: head, filter bar (more than six entries), tiles or table
 * (optionally grouped), legend of the status light, footer.
 */
export function renderTemplates(container: HTMLElement, x: TemplateCard, env: RenderEnv, state: CardState): void {
	const o = x.opts;
	colors = {};
	for (const t of x.items) for (const m of t.name.matchAll(/<([^<>]+)>/g)) if (!(m[1] in colors)) colors[m[1]] = paletteColor(Object.keys(colors).length);
	const card = frame(container, "wc-templates", o.color);
	head(card, env, { icon: "layout-template", title: o.title ?? "Vorlagen", kind: o.title ? `${x.items.length} Vorlagen` : undefined });
	notice(card, env, x.problems);

	const filterable = o.filter && x.items.length > 6;
	const bar = filterable ? el(card, "div", { cls: "wc-vl-filter", attr: { role: "toolbar", "aria-label": "Filter" } }) : null;
	const body = el(card, "div", `wc-vl-body is-${o.view}`);

	const groups = group(x.items, o.group);
	const rendered: { item: Template; node: HTMLElement }[] = [];
	const sections: { node: HTMLElement; items: Template[] }[] = [];
	for (const g of groups) {
		const sec = el(body, "div", "wc-vl-group");
		if (g.label) {
			const h = el(sec, "div", "wc-vl-group-head");
			if (o.group === "status" && g.key) dot(h, g.key as TemplateStatus);
			el(h, "span", { text: g.label });
			el(h, "span", { cls: "wc-vl-count", text: String(g.items.length) });
		}
		sections.push({ node: sec, items: g.items });
		if (o.view === "table") table(sec, g.items, env, rendered);
		else {
			const grid = el(sec, "div", `wc-vl-grid${o.columns ? " has-cols" : ""}`);
			if (o.columns) grid.style.setProperty("--wc-cols", String(o.columns));
			for (const t of g.items) rendered.push({ item: t, node: tile(grid, t, env) });
		}
	}

	if (bar) filters(bar, x.items, state, env, () => {
		const f = state.filter ?? {};
		const ok = (t: Template) => (!f.status || (t.status ?? "") === f.status) && (!f.program || (t.program?.name ?? "") === f.program) && (!f.app || (t.app ?? "") === f.app);
		for (const r of rendered) r.node.hidden = !ok(r.item);
		for (const s of sections) s.node.hidden = !s.items.some(ok);
	});

	const used = STATUS_ORDER.filter((s) => s && x.items.some((t) => t.status === s)) as TemplateStatus[];
	if (used.length) {
		const lg = el(card, "div", "wc-vl-legend");
		for (const s of used) {
			const i = el(lg, "span", "wc-vl-legend-item");
			dot(i, s);
			txt(i, TEMPLATE_STATUS[s].hint);
		}
	}
	hint(card, env, o.hint);
	foot(card, env, { seit: o.since, quelle: o.source });
}

function group(items: Template[], by: string): { key: string; label: string; items: Template[] }[] {
	if (by === "none") return [{ key: "", label: "", items }];
	const keyOf = (t: Template) => (by === "status" ? t.status ?? "" : by === "program" ? t.program?.name ?? "" : t.app ?? "");
	const keys: string[] = [];
	for (const t of items) if (!keys.includes(keyOf(t))) keys.push(keyOf(t));
	if (by === "status") keys.sort((a, b) => STATUS_ORDER.indexOf(a as TemplateStatus) - STATUS_ORDER.indexOf(b as TemplateStatus));
	else keys.sort((a, b) => (a === "" ? 1 : b === "" ? -1 : 0));
	const label = (k: string) => (k === "" ? "ohne Angabe" : by === "status" ? TEMPLATE_STATUS[k as TemplateStatus].hint.replace(/^./, (c) => c.toUpperCase()) : k);
	return keys.map((k) => ({ key: k, label: label(k), items: items.filter((t) => keyOf(t) === k) }));
}

function dot(parent: HTMLElement, s: TemplateStatus): void {
	const d = el(parent, "span", { cls: `wc-vl-dot is-${s}`, attr: { "aria-hidden": "true" } });
	d.style.setProperty("--wc-c", COLOR_VARS[TEMPLATE_STATUS[s].color]);
}

function status(parent: HTMLElement, t: Template): void {
	if (!t.status) return;
	const s = TEMPLATE_STATUS[t.status];
	const b = el(parent, "span", { cls: `wc-vl-status is-${t.status}`, title: s.hint });
	b.style.setProperty("--wc-c", COLOR_VARS[s.color]);
	dot(b, t.status);
	txt(b, s.label);
}

function programMark(parent: HTMLElement, t: Template): void {
	const p = t.program;
	const m = el(parent, "span", { cls: `wc-vl-prog${p && p.mark.length > 1 ? " is-long" : ""}`, text: p?.mark ?? (t.ext ?? "?").slice(0, 3).toUpperCase(), title: p?.name ?? (t.ext ? `.${t.ext}` : "unbekanntes Programm") });
	m.style.setProperty("--wc-c", COLOR_VARS[p?.color ?? "gray"]);
}

let colors: Record<string, CardColor> = {};

function nameLine(parent: HTMLElement, t: Template): void {
	const n = el(parent, "div", "wc-vl-name");
	if (t.prefix) el(n, "span", { cls: `wc-vl-prefix is-${t.prefix.endsWith(".") ? "old" : t.prefix.toLowerCase()}`, text: t.prefix });
	const f = el(n, "span", { cls: "wc-vl-file", title: t.file });
	withPlaceholders(f, t.name, colors);
}

function tile(parent: HTMLElement, t: Template, env: RenderEnv): HTMLElement {
	const target = t.details ? wikiTarget(t.details) : null;
	const tile = el(parent, "div", `wc-vl-tile${t.status ? ` is-${t.status}` : ""}${target ? " has-link" : ""}`);
	const top = el(tile, "div", "wc-vl-top");
	programMark(top, t);
	const mid = el(top, "div", "wc-vl-head");
	nameLine(mid, t);
	const sub = el(mid, "div", "wc-vl-sub");
	if (t.program) el(sub, "span", { text: t.program.name });
	if (t.macros) el(sub, "span", { cls: "wc-vl-macro", text: "mit Makros" });
	status(top, t);
	if (t.content) env.inline(el(tile, "div", "wc-vl-content"), t.content);
	if (t.app) el(el(tile, "div", "wc-vl-chips"), "span", { cls: "wc-vl-app", text: t.app, title: "App" });
	if (t.place) {
		const p = el(tile, "div", "wc-vl-place");
		env.icon(el(p, "span", { cls: "wc-vl-icon", attr: { "aria-hidden": "true" } }), "folder");
		el(p, "span", { text: t.place });
	}
	if (t.replaces) {
		const r = el(tile, "div", "wc-vl-repl");
		txt(r, "ersetzt ");
		el(r, "s", { text: t.replaces });
	}
	if (t.replacedBy) {
		const r = el(tile, "div", "wc-vl-repl is-next");
		env.icon(el(r, "span", { cls: "wc-vl-icon", attr: { "aria-hidden": "true" } }), "arrow-right");
		el(r, "span", { text: t.replacedBy });
	}
	if (t.hint) {
		const h = el(tile, "div", "wc-vl-hint");
		env.icon(el(h, "span", { cls: "wc-vl-icon", attr: { "aria-hidden": "true" } }), "alert-triangle");
		env.inline(el(h, "span"), t.hint);
	}
	if (target) {
		const a = el(tile, "a", { cls: "internal-link wc-vl-details", attr: { "data-href": target, href: target, "aria-label": `Details zu ${t.file}` }, title: target });
		txt(a, "Details");
		env.icon(el(a, "span", { cls: "wc-vl-icon", attr: { "aria-hidden": "true" } }), "arrow-right");
	} else if (t.details) env.inline(el(tile, "div", "wc-vl-more"), t.details);
	return tile;
}

function table(parent: HTMLElement, items: Template[], env: RenderEnv, rendered: { item: Template; node: HTMLElement }[]): void {
	const wrap = el(parent, "div", "wc-vl-table-wrap");
	const tb = el(wrap, "table", "wc-vl-table");
	const hr = el(el(tb, "thead"), "tr");
	for (const h of ["", "Vorlage", "Inhalt", "App", "Status", "Ablage"]) el(hr, "th", { text: h });
	const body = el(tb, "tbody");
	for (const t of items) {
		const tr = el(body, "tr", t.status ? `is-${t.status}` : "");
		programMark(el(tr, "td", "is-prog"), t);
		const n = el(tr, "td", "is-name");
		nameLine(n, t);
		const target = t.details ? wikiTarget(t.details) : null;
		if (target) el(n, "a", { cls: "internal-link wc-vl-row-link", text: "Details", attr: { "data-href": target, href: target } });
		const c = el(tr, "td", "is-content");
		if (t.content) env.inline(c, t.content);
		if (t.hint) env.inline(el(c, "div", "wc-vl-hint is-inline"), t.hint);
		if (t.replaces) {
			const r = el(c, "div", "wc-vl-repl");
			txt(r, "ersetzt ");
			el(r, "s", { text: t.replaces });
		}
		if (t.details && !target) env.inline(el(c, "div", "wc-vl-more"), t.details);
		if (t.replacedBy) el(c, "div", { cls: "wc-vl-repl is-next", text: `→ ${t.replacedBy}` });
		el(tr, "td", { cls: "is-app", text: t.app ?? "" });
		status(el(tr, "td", "is-status"), t);
		el(tr, "td", { cls: "is-place", text: t.place ?? "" });
		rendered.push({ item: t, node: tr });
	}
}

function filters(bar: HTMLElement, items: Template[], state: CardState, env: RenderEnv, apply: () => void): void {
	const groups: { key: string; label: string; values: { v: string; label: string }[] }[] = [
		{ key: "status", label: "Status", values: STATUS_ORDER.filter((s) => s && items.some((t) => t.status === s)).map((s) => ({ v: s, label: TEMPLATE_STATUS[s as TemplateStatus].label })) },
		{ key: "program", label: "Programm", values: unique(items.map((t) => t.program?.name)).map((v) => ({ v, label: v })) },
		{ key: "app", label: "App", values: unique(items.map((t) => t.app)).map((v) => ({ v, label: v })) },
	];
	env.icon(el(bar, "span", { cls: "wc-vl-filter-icon", attr: { "aria-hidden": "true" } }), "filter");
	const buttons: { key: string; v: string; b: HTMLButtonElement }[] = [];
	const sync = () => {
		for (const x of buttons) {
			const on = (state.filter ?? {})[x.key] === x.v;
			x.b.classList.toggle("is-active", on);
			x.b.setAttribute("aria-pressed", String(on));
		}
		apply();
	};
	for (const g of groups) {
		if (g.values.length < 2) continue;
		const box = el(bar, "span", { cls: "wc-vl-filter-group", attr: { role: "group", "aria-label": g.label } });
		for (const val of g.values) {
			const b = el(box, "button", { cls: "wc-vl-chip", attr: { type: "button" } });
			if (g.key === "status") dot(b, val.v as TemplateStatus);
			txt(b, val.label);
			b.addEventListener("click", (e) => {
				e.preventDefault();
				const f = { ...(state.filter ?? {}) };
				if (f[g.key] === val.v) delete f[g.key];
				else f[g.key] = val.v;
				state.filter = f;
				sync();
			});
			buttons.push({ key: g.key, v: val.v, b });
		}
	}
	sync();
}

function unique(values: (string | undefined)[]): string[] {
	const out: string[] = [];
	for (const v of values) if (v && !out.includes(v)) out.push(v);
	return out;
}
