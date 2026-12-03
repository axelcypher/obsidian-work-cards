import { COLOR_VARS } from "../../core/colors";
import { el, txt } from "../../core/dom";
import type { RenderEnv } from "../../core/env";
import { fontStack } from "../../core/fonts";
import { formatNumber } from "../../core/text";
import { fontNote, foot, frame, head, hint, linkedHighlight, notice, statusLine } from "../../core/ui";
import { PT_MM, UNIT_MM } from "../../core/units";
import { PageCard, PageDiff, PageElement, PageVariant } from "./model";

/**
 * Card layout: head, the page drawn to scale (paper, dashed type area with
 * margin measures, texts on their baselines, boxes, bars, helper lines), an
 * info line with the measures of the element under the pointer (and measure
 * lines to the page edges), then a table of all measures or, for two
 * variants, of their differences.
 *
 * The drawing is an SVG in millimetres. Labels and measure lines keep their
 * screen size: they are redrawn with the current scale when the card resizes.
 */
const NS = "http://www.w3.org/2000/svg";
const PAPER = "#ffffff";
const INK = "#1d1d1d";
const GRAY = "#767171";
const FALLBACK_WIDTH = 640;
const MAX_HEIGHT = 520;

type Attrs = Record<string, string | number>;

function s<K extends keyof SVGElementTagNameMap>(parent: Node, tag: K, attrs: Attrs = {}, cls?: string): SVGElementTagNameMap[K] {
	const doc = parent.ownerDocument ?? (parent as Document);
	const e = doc.createElementNS(NS, tag) as SVGElementTagNameMap[K];
	for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
	if (cls) e.setAttribute("class", cls);
	parent.appendChild(e);
	return e;
}

export function renderPage(container: HTMLElement, x: PageCard, env: RenderEnv): void {
	const o = x.opts;
	const compare = x.variants.length > 1;
	const [a, b] = x.variants;
	const card = frame(container, `wc-page${compare ? " is-compare" : ""}`, o.color);
	head(card, env, {
		icon: "ruler",
		title: o.title ?? (compare ? "Seitenvergleich" : "Seitenlayout"),
		kind: o.title ? "Seite" : undefined,
		status: o.status !== "gueltig" ? o.status : undefined,
	});
	statusLine(card, env, o.status);
	notice(card, env, x.problems);

	if (compare) {
		const lg = el(card, "div", "wc-pg-legend");
		const item = (v: PageVariant, cls: string, fallback: string) => {
			const i = el(lg, "span", `wc-pg-legend-item ${cls}`);
			el(i, "span", { cls: "wc-pg-swatch", attr: { "aria-hidden": "true" } });
			txt(i, v.title ?? fallback);
		};
		item(a, "is-a", "Variante 1");
		item(b, "is-b", "Variante 2");
		if (a.width !== b.width || a.height !== b.height) el(lg, "span", { cls: "wc-pg-legend-note", text: "unterschiedliches Format" });
	}

	if (x.variants.every((v) => !v.elements.length && !v.margins)) {
		hint(card, env, o.hint);
		foot(card, env, { seit: o.since, quelle: o.source });
		return;
	}
	const sheet = el(card, "div", "wc-pg-sheet");
	const info = el(card, "div", { cls: "wc-pg-info", attr: { "aria-live": "polite" } });
	const drawing = new Drawing(sheet, x, info, env);
	drawing.draw();
	if (x.variants.some((v) => v.elements.some((e) => e.kind === "text"))) fontNote(card, env, o.font);

	if (compare) diffTable(card, x, a, b, drawing);
	else measureTable(card, a, drawing);
	linkedHighlight(card);
	hint(card, env, o.hint);
	foot(card, env, { seit: o.since, quelle: o.source });
}

/* ---------- Drawing ---------- */

class Drawing {
	private svg: SVGSVGElement;
	private u: number;
	private hot: { key: string; v: number } | null = null;
	private layer: SVGGElement | null = null;
	private pinned: { key: string; v: number } | null = null;
	private widths = new Map<string, number>();
	private readonly k: number;
	private readonly vb: { x: number; y: number; w: number; h: number };

	constructor(private sheet: HTMLElement, private x: PageCard, private info: HTMLElement, private env: RenderEnv) {
		const vs = x.variants;
		const w = Math.max(...vs.map((v) => v.width));
		const h = Math.max(...vs.map((v) => v.height));
		const [y0, y1] = x.opts.crop ? [Math.max(0, x.opts.crop[0]), Math.min(h, x.opts.crop[1])] : [0, h];
		this.vb = { x: 0, y: y0, w, h: Math.max(1, y1 - y0) };
		this.k = UNIT_MM[x.opts.unit];
		this.svg = s(sheet, "svg", { viewBox: `${this.vb.x} ${this.vb.y} ${this.vb.w} ${this.vb.h}`, role: "img" }, "wc-pg-svg");
		this.svg.setAttribute("aria-label", `Seitenskizze ${formatNumber(w / 10, 1)} × ${formatNumber(h / 10, 1)} cm`);
		this.u = this.estimateUnit();
		if (typeof ResizeObserver !== "undefined") {
			const ro = new ResizeObserver(() => {
				if (!this.svg.isConnected) return ro.disconnect();
				const u = this.measureUnit();
				if (u && Math.abs(u - this.u) / this.u > 0.02) {
					this.u = u;
					this.draw();
				} else if (!this.widths.size) this.draw();
			});
			ro.observe(this.sheet);
		}
	}

	/** Millimetres per screen pixel before the card is laid out. */
	private estimateUnit(): number {
		const scale = Math.min(FALLBACK_WIDTH / this.vb.w, MAX_HEIGHT / this.vb.h);
		return 1 / scale;
	}

	private measureUnit(): number | undefined {
		const r = this.svg.getBoundingClientRect();
		if (!r.width || !r.height) return undefined;
		return 1 / Math.min(r.width / this.vb.w, r.height / this.vb.h);
	}

	select(key: string | null, v = 0, pin = false): void {
		const next = key ? { key, v } : null;
		const same = (p: { key: string; v: number } | null) => (p && next ? p.key === next.key && p.v === next.v : p === next);
		if (pin) this.pinned = same(this.pinned) ? null : next;
		else if (same(this.hot)) return;
		else this.hot = next;
		this.overlay();
	}

	draw(): void {
		const svg = this.svg;
		while (svg.firstChild) svg.removeChild(svg.firstChild);
		const { x: vx, y: vy, w: vw, h: vh } = this.vb;
		const u = this.u;
		const defs = s(svg, "defs");
		const clipId = `wc-pg-clip-${Math.random().toString(36).slice(2, 8)}`;
		s(s(defs, "clipPath", { id: clipId }), "rect", { x: vx, y: vy, width: vw, height: vh });
		const root = s(svg, "g", { "clip-path": `url(#${clipId})` });
		const [a, b] = this.x.variants;
		s(root, "rect", { x: 0, y: 0, width: a.width, height: a.height, fill: PAPER }, "wc-pg-paper");
		if (b && (b.width !== a.width || b.height !== a.height)) s(root, "rect", { x: 0, y: 0, width: b.width, height: b.height, fill: "none" }, "wc-pg-paper-b");
		this.typeArea(root, a, 0);
		if (b) this.typeArea(root, b, 1);
		this.variant(root, a, 0);
		if (b) this.variant(root, b, 1);
		if (this.x.opts.crop && vy + vh < a.height - 0.01) s(root, "line", { x1: 0, x2: vw, y1: vy + vh - u, y2: vy + vh - u }, "wc-pg-cut");
		this.layer = s(svg, "g", {}, "wc-pg-overlay");
		this.overlay();
	}

	/** Measure lines and info line for the selected element (or the margins). */
	private overlay(): void {
		const g = this.layer;
		if (!g) return;
		while (g.firstChild) g.removeChild(g.firstChild);
		const sel = this.pinned ?? this.hot;
		const v = sel ? this.x.variants[sel.v] : undefined;
		const selEl = sel && v ? v.elements.find((e) => e.key === sel.key) : undefined;
		if (selEl && v) this.dims(g, selEl, v);
		else this.marginChains(g, this.x.variants[0]);
		this.showInfo(sel ? sel.key : null);
		this.svg.querySelectorAll(".wc-pg-el").forEach((el) => {
			el.classList.toggle("is-sel", !!sel && el.getAttribute("data-wc-key") === sel.key);
			el.classList.toggle("is-pinned", !!this.pinned && el.getAttribute("data-wc-key") === this.pinned.key);
		});
	}

	private typeArea(g: SVGGElement, v: PageVariant, i: number): void {
		if (!v.margins) return;
		const [l, r, t, bt] = v.margins;
		s(g, "rect", { x: l, y: t, width: Math.max(0, v.width - l - r), height: Math.max(0, v.height - t - bt) }, `wc-pg-area${i ? " is-b" : ""}`);
	}

	private variant(root: SVGGElement, v: PageVariant, i: number): void {
		const u = this.u;
		const font = fontStack(this.x.opts.font);
		const order = { bar: 0, box: 1, line: 2, text: 3 };
		for (const e of [...v.elements].sort((p, q) => order[p.kind] - order[q.kind])) {
			const g = s(root, "g", { "data-wc-key": e.key, "data-wc-v": i, tabindex: 0 }, `wc-pg-el is-${e.kind}${i ? " is-b" : ""}`);
			g.setAttribute("aria-label", [e.label || e.kind, e.mx, e.my, e.msize].filter(Boolean).join(", "));
			g.addEventListener("mouseenter", () => this.select(e.key, i));
			g.addEventListener("mouseleave", () => this.select(null));
			g.addEventListener("focus", () => this.select(e.key, i));
			g.addEventListener("blur", () => this.select(null));
			g.addEventListener("click", (ev) => {
				ev.stopPropagation();
				this.select(e.key, i, true);
			});
			if (e.kind === "text") {
				const size = e.size ?? 11 * PT_MM;
				const id = `${i}:${e.key}`;
				const est = e.label.length * size * (e.bold ? 0.6 : 0.53);
				const w = this.widths.get(id) ?? est;
				const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
				s(g, "rect", { x: x0, y: e.y - size * 0.8, width: Math.max(w, 2 * u), height: size }, "wc-pg-hit");
				s(g, "line", { x1: x0, x2: x0 + w, y1: e.y, y2: e.y }, "wc-pg-base");
				const t = s(g, "text", { x: e.x, y: e.y, "font-size": size, "text-anchor": e.anchor ?? "start" }, "wc-pg-text");
				t.style.fontFamily = font;
				if (e.bold) t.setAttribute("font-weight", "700");
				if (e.italic) t.setAttribute("font-style", "italic");
				if (!i) t.setAttribute("fill", e.gray ? GRAY : INK);
				t.textContent = e.label;
				if (this.svg.isConnected) {
					try {
						const m = t.getComputedTextLength();
						if (m > 0 && Math.abs(m - (this.widths.get(id) ?? -1)) > 0.05) {
							this.widths.set(id, m);
							const nx = e.anchor === "end" ? e.x - m : e.anchor === "middle" ? e.x - m / 2 : e.x;
							const [hit, base] = [g.querySelector(".wc-pg-hit"), g.querySelector(".wc-pg-base")];
							hit?.setAttribute("x", String(nx));
							hit?.setAttribute("width", String(Math.max(m, 2 * u)));
							base?.setAttribute("x1", String(nx));
							base?.setAttribute("x2", String(nx + m));
						}
					} catch {
						/* not laid out yet */
					}
				}
			} else if (e.kind === "box") {
				const w = e.w ?? 0;
				const h = e.h ?? 0;
				s(g, "rect", { x: e.x, y: e.y, width: w, height: h }, "wc-pg-box");
				if (!i) {
					const fs = Math.min(11 * u, h * 0.42);
					const t = s(g, "text", { x: e.x + w / 2, y: e.y + h / 2, "font-size": fs, "text-anchor": "middle", "dominant-baseline": "central" }, "wc-pg-box-label");
					t.textContent = e.label;
				}
			} else if (e.kind === "bar") {
				const w = e.w ?? 0;
				const h = e.h ?? 0;
				const r = s(g, "rect", { x: e.x, y: e.y, width: w, height: h }, "wc-pg-bar");
				if (!i) {
					r.style.setProperty("--wc-c", e.fill === "gray" ? "#d9d9d9" : COLOR_VARS[e.fill ?? "gray"]);
					const fs = Math.min(11 * PT_MM, h * 0.5);
					const t = s(g, "text", { x: e.x + 1.5, y: e.y + h / 2, "font-size": fs, "dominant-baseline": "central", "font-weight": 700, fill: INK }, "wc-pg-bar-label");
					t.style.fontFamily = font;
					t.textContent = e.label;
				}
			} else {
				s(g, "rect", { x: 0, y: e.y - 2 * u, width: v.width, height: 4 * u }, "wc-pg-hit");
				s(g, "line", { x1: 0, x2: v.width, y1: e.y, y2: e.y }, "wc-pg-line");
				if (e.label && !i) {
					const t = s(g, "text", { x: v.width - 3 * u, y: e.y - 3 * u, "font-size": 10 * u, "text-anchor": "end" }, "wc-pg-line-label");
					t.textContent = e.label;
				}
			}
		}
		this.svg.onclick = () => {
			if (this.pinned) this.select(null, 0, true);
		};
	}

	/** Measure line with end ticks and a label; `vertical` runs along y. */
	private dim(g: SVGGElement, from: number, to: number, at: number, label: string, vertical: boolean, cls = ""): void {
		const u = this.u;
		const [p, q] = from < to ? [from, to] : [to, from];
		if (q - p < 0.01) return;
		const line = vertical ? { x1: at, x2: at, y1: p, y2: q } : { x1: p, x2: q, y1: at, y2: at };
		const dg = s(g, "g", {}, `wc-pg-dim${cls ? " " + cls : ""}`);
		s(dg, "line", line);
		const t = 3.5 * u;
		for (const end of [p, q]) {
			if (vertical) s(dg, "line", { x1: at - t, x2: at + t, y1: end + t, y2: end - t });
			else s(dg, "line", { x1: end - t, x2: end + t, y1: at + t, y2: at - t });
		}
		const fs = 11 * u;
		const len = label.length * fs * 0.6;
		const room = q - p > len + 6 * u;
		const mid = (p + q) / 2;
		// Without room between the ticks the label goes after the line, or before it at the far edge.
		const after = vertical ? q + fs * 1.2 < this.vb.y + this.vb.h : q + len + 6 * u < this.vb.x + this.vb.w;
		const lbl = vertical
			? s(dg, "text", { x: at + 5 * u, y: room ? mid : after ? q + fs * 0.8 : p - fs * 0.8, "font-size": fs, "dominant-baseline": "central" })
			: s(dg, "text", { x: room ? mid : after ? q + 4 * u : p - 4 * u, y: cls === "is-size" ? at + fs * 1.15 : at - 4 * u, "font-size": fs, "text-anchor": room ? "middle" : after ? "start" : "end" });
		lbl.textContent = label;
	}

	private n(mm: number): string {
		return formatNumber(mm / this.k, this.x.opts.unit === "mm" ? 1 : 2);
	}

	private marginChains(g: SVGGElement, v: PageVariant): void {
		if (!v.margins) return;
		const u = this.u;
		const [l, r, t, b] = v.margins;
		const top = this.vb.y + 9 * u;
		this.dim(g, 0, l, top, this.n(l), false, "is-margin");
		this.dim(g, v.width - r, v.width, top, this.n(r), false, "is-margin");
		const left = 9 * u;
		if (t > this.vb.y) this.dim(g, Math.max(0, this.vb.y), t, left, this.n(t), true, "is-margin");
		if (v.height - b < this.vb.y + this.vb.h) this.dim(g, v.height - b, v.height, left, this.n(b), true, "is-margin");
	}

	/** Measure lines from the element to the page edges its position refers to. */
	private dims(g: SVGGElement, e: PageElement, v: PageVariant): void {
		const u = this.u;
		if (e.kind === "text") {
			const size = e.size ?? 11 * PT_MM;
			const mid = e.y - size * 0.35;
			if (e.anchor === "end") this.dim(g, e.x, v.width, mid, this.n(v.width - e.x), false);
			else if (e.anchor === "start") this.dim(g, 0, e.x, mid, this.n(e.x), false);
			const xv = e.anchor === "end" ? e.x + 4 * u : e.x - 4 * u;
			if (e.fromBottom) this.dim(g, e.y, v.height, xv, this.n(v.height - e.y), true);
			else this.dim(g, 0, e.y, xv, this.n(e.y), true);
		} else if (e.kind === "box") {
			const w = e.w ?? 0;
			const h = e.h ?? 0;
			if (e.fromRight) this.dim(g, e.x + w, v.width, e.y + h / 2, this.n(v.width - e.x - w), false);
			else this.dim(g, 0, e.x, e.y + h / 2, this.n(e.x), false);
			if (e.fromBottom) this.dim(g, e.y + h, v.height, e.x + w / 2, this.n(v.height - e.y - h), true);
			else this.dim(g, 0, e.y, e.x + w / 2, this.n(e.y), true);
			this.dim(g, e.x, e.x + w, e.y + h + 6 * u, this.n(w), false, "is-size");
		} else if (e.kind === "bar") {
			const at = e.x + Math.min(12, (e.w ?? 0) / 4);
			this.dim(g, 0, e.y, at, this.n(e.y), true);
			this.dim(g, 0, e.y + (e.h ?? 0), at + 26 * u, this.n(e.y + (e.h ?? 0)), true);
		} else {
			const at = v.width / 2;
			if (e.fromBottom) this.dim(g, e.y, v.height, at, this.n(v.height - e.y), true);
			else this.dim(g, 0, e.y, at, this.n(e.y), true);
		}
	}

	private showInfo(key: string | null): void {
		const info = this.info;
		while (info.firstChild) info.removeChild(info.firstChild);
		this.env.icon(el(info, "span", { cls: "wc-pg-info-icon", attr: { "aria-hidden": "true" } }), "ruler");
		const body = el(info, "span", "wc-pg-info-text");
		const vs = this.x.variants;
		const hits = vs.map((v) => v.elements.find((e) => e.key === key));
		if (!key || !hits.some(Boolean)) {
			info.classList.remove("is-active");
			const m = vs[0].margins;
			txt(body, m ? `Ränder ${["links", "rechts", "oben", "unten"].map((n, i) => `${n} ${this.n(m[i])}`).join(" · ")} ${this.x.opts.unit}. ` : "");
			el(body, "span", { cls: "wc-pg-info-help", text: "Auf ein Element zeigen oder tippen: Maße zum Seitenrand." });
			return;
		}
		info.classList.add("is-active");
		const first = hits.find(Boolean)!;
		el(body, "strong", { text: first.label || kindName(first) });
		hits.forEach((e, i) => {
			if (!e && vs.length < 2) return;
			const part = el(body, "span", `wc-pg-info-part${i ? " is-b" : ""}`);
			if (vs.length > 1) el(part, "span", { cls: "wc-pg-info-v", text: vs[i].title ?? `Variante ${i + 1}` });
			txt(part, e ? [e.mx, e.my, e.msize].filter(Boolean).join(" · ") : "fehlt");
		});
	}
}

function kindName(e: PageElement): string {
	return e.kind === "text" ? "Text" : e.kind === "box" ? "Box" : e.kind === "bar" ? "Balken" : "Linie";
}

/* ---------- Tables ---------- */

function measureTable(card: HTMLElement, v: PageVariant, drawing: Drawing): void {
	if (!v.elements.length) return;
	const wrap = el(card, "div", "wc-pg-table-wrap");
	const t = el(wrap, "table", "wc-pg-table");
	const hr = el(el(t, "thead"), "tr");
	for (const h of ["Element", "waagerecht", "senkrecht", "Größe"]) el(hr, "th", { text: h });
	const tb = el(t, "tbody");
	for (const e of v.elements) {
		const tr = el(tb, "tr", { attr: { "data-wc-key": e.key } });
		const name = el(tr, "td", "wc-pg-name");
		el(name, "span", { cls: `wc-pg-kind is-${e.kind}`, attr: { "aria-hidden": "true" } });
		txt(name, e.label || kindName(e));
		el(tr, "td", { text: e.mx ?? "–", attr: { "data-label": "waagerecht" } });
		el(tr, "td", { text: e.my ?? "–", attr: { "data-label": "senkrecht" } });
		el(tr, "td", { text: e.msize ?? "–", attr: { "data-label": "Größe" } });
		tr.addEventListener("mouseenter", () => drawing.select(e.key));
		tr.addEventListener("mouseleave", () => drawing.select(null));
	}
}

function diffTable(card: HTMLElement, x: PageCard, a: PageVariant, b: PageVariant, drawing: Drawing): void {
	if (!x.diffs.length) return;
	const wrap = el(card, "div", "wc-pg-table-wrap");
	const cap = el(wrap, "div", "wc-pg-table-cap");
	const tol = formatNumber(x.opts.tolerance, x.opts.tolerance % 1 ? 1 : 0);
	txt(cap, `Abweichung ${b.title ?? "Variante 2"} gegenüber ${a.title ?? "Variante 1"} in mm, orange ab ${tol} mm`);
	const t = el(wrap, "table", "wc-pg-table is-diff");
	const hr = el(el(t, "thead"), "tr");
	for (const h of ["Element", "waagerecht", "senkrecht", "Größe"]) el(hr, "th", { text: h });
	const tb = el(t, "tbody");
	const same = x.diffs.filter((d) => !d.over).length;
	for (const d of x.diffs) {
		const tr = el(tb, "tr", { cls: d.over ? "is-over" : "", attr: { "data-wc-key": d.key } });
		tr.addEventListener("mouseenter", () => drawing.select(d.key, d.missing === 1 ? 0 : 1));
		tr.addEventListener("mouseleave", () => drawing.select(null));
		const name = el(tr, "td", "wc-pg-name");
		el(name, "span", { cls: `wc-pg-kind is-${d.kind}`, attr: { "aria-hidden": "true" } });
		txt(name, d.label || d.kind);
		if (d.missing !== undefined) {
			const other = d.missing === 1 ? b : a;
			const own = d.missing === 1 ? a : b;
			el(tr, "td", { cls: "wc-pg-missing is-over", text: `nur in ${own.title ?? `Variante ${d.missing === 1 ? 1 : 2}`}, fehlt in ${other.title ?? "der anderen"}`, attr: { colspan: "3" } });
			continue;
		}
		cell(tr, d.dx, d.overX, "mm", "waagerecht");
		cell(tr, d.dy, d.overY, "mm", "senkrecht");
		sizeCell(tr, d);
	}
	if (same === x.diffs.length) el(cap, "span", { cls: "wc-pg-ok", text: " · alles innerhalb der Toleranz" });
}

function cell(tr: HTMLElement, n: number | undefined, over: boolean | undefined, unit: string, label: string): void {
	const attr = { "data-label": label };
	if (n === undefined) {
		el(tr, "td", { cls: "wc-pg-num", text: "–", attr });
		return;
	}
	const zero = Math.abs(n) < 0.05;
	el(tr, "td", { cls: `wc-pg-num${over ? " is-over" : ""}${zero ? " is-zero" : ""}`, text: zero ? "gleich" : `${n > 0 ? "+" : ""}${formatNumber(n, 1)} ${unit}`, attr });
}

function sizeCell(tr: HTMLElement, d: PageDiff): void {
	if (d.dsize !== undefined) {
		const pt = d.dsize / PT_MM;
		const zero = Math.abs(pt) < 0.05;
		el(tr, "td", { cls: `wc-pg-num${d.overSize ? " is-over" : ""}${zero ? " is-zero" : ""}`, attr: { "data-label": "Größe" }, text: zero ? "gleich" : `${pt > 0 ? "+" : ""}${formatNumber(pt, Math.abs(pt) % 1 > 0.05 ? 1 : 0)} pt` });
		return;
	}
	if (d.dw !== undefined || d.dh !== undefined) {
		const parts = [d.dw !== undefined && Math.abs(d.dw) >= 0.05 ? `B ${d.dw > 0 ? "+" : ""}${formatNumber(d.dw, 1)}` : "", d.dh !== undefined && Math.abs(d.dh) >= 0.05 ? `H ${d.dh > 0 ? "+" : ""}${formatNumber(d.dh, 1)}` : ""].filter(Boolean);
		el(tr, "td", { cls: `wc-pg-num${d.overSize ? " is-over" : ""}${parts.length ? "" : " is-zero"}`, text: parts.length ? `${parts.join(" · ")} mm` : "gleich", attr: { "data-label": "Größe" } });
		return;
	}
	el(tr, "td", { cls: "wc-pg-num", text: "–", attr: { "data-label": "Größe" } });
}
