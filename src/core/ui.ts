/**
 * Building blocks shared by the card renderers: frame, head, status badge,
 * problem notice, footer, copy button, linked highlighting. Plain DOM, no
 * Obsidian imports (see env.ts).
 */
import { CardColor, COLOR_VARS } from "./colors";
import { el, txt } from "./dom";
import type { RenderEnv } from "./env";
import { resolveFont } from "./fonts";
import { STATUS, StatusId } from "./status";

/** The outer card element with its accent colour. */
export function frame(container: HTMLElement, cls: string, color: CardColor | string): HTMLDivElement {
	const card = el(container, "div", `wc-card ${cls}`);
	card.style.setProperty("--wc-accent", color in COLOR_VARS ? COLOR_VARS[color as CardColor] : color);
	return card;
}

export interface HeadOpts {
	icon: string;
	title: string;
	/** Small grey label after the title (e.g. the card type). */
	kind?: string;
	status?: StatusId;
	/** Text on the right, e.g. a date. */
	aside?: string;
	/** Copy button that copies this text. */
	copy?: string;
	copyLabel?: string;
}

export function head(card: HTMLElement, env: RenderEnv, o: HeadOpts): HTMLDivElement {
	const h = el(card, "div", "wc-head");
	env.icon(el(h, "span", { cls: "wc-icon", attr: { "aria-hidden": "true" } }), o.icon);
	el(h, "span", { cls: "wc-title", text: o.title, title: o.title });
	if (o.kind) el(h, "span", { cls: "wc-kind", text: o.kind });
	if (o.status) badge(h, env, o.status);
	if (o.aside) el(h, "span", { cls: "wc-aside", text: o.aside });
	if (o.copy) copyButton(h, o.copy, env, o.copyLabel);
	return h;
}

/** Status badge: colour, icon and text (never colour alone). */
export function badge(parent: HTMLElement, env: RenderEnv, id: StatusId, withHint = false): HTMLSpanElement {
	const s = STATUS[id];
	const b = el(parent, "span", { cls: `wc-badge is-${id}`, title: s.hint ?? s.label });
	b.style.setProperty("--wc-badge", COLOR_VARS[s.color]);
	env.icon(el(b, "span", { cls: "wc-badge-icon", attr: { "aria-hidden": "true" } }), s.icon);
	txt(b, withHint && s.hint ? `${s.label} · ${s.hint}` : s.label);
	return b;
}

/** Orange box with problems in the options or the content. */
export function notice(card: HTMLElement, env: RenderEnv, problems: string[]): void {
	if (!problems.length) return;
	const n = el(card, "div", { cls: "wc-notice", attr: { role: "note" } });
	env.icon(el(n, "span", { cls: "wc-notice-icon", attr: { "aria-hidden": "true" } }), "alert-triangle");
	const list = el(n, "div", "wc-notice-text");
	for (const p of problems) el(list, "div", { text: p });
}

/** Line under the head that explains a status, e.g. „nicht mehr verwenden“. */
export function statusLine(card: HTMLElement, env: RenderEnv, id: StatusId | undefined): void {
	if (!id) return;
	const s = STATUS[id];
	if (!s.hint || id === "gueltig") return;
	const line = el(card, "div", `wc-status-line is-${id}`);
	line.style.setProperty("--wc-badge", COLOR_VARS[s.color]);
	env.icon(el(line, "span", { cls: "wc-badge-icon", attr: { "aria-hidden": "true" } }), s.icon);
	txt(line, s.hint.charAt(0).toUpperCase() + s.hint.slice(1));
}

export interface FootOpts {
	seit?: string;
	quelle?: string;
	bezug?: string;
	/** Previous version, shown struck through. */
	ersetzt?: string;
}

/** Footer: since · source · see also · replaces. */
export function foot(card: HTMLElement, env: RenderEnv, o: FootOpts): void {
	if (!o.seit && !o.quelle && !o.bezug && !o.ersetzt) return;
	const meta = el(card, "div", "wc-meta wc-foot");
	const item = (label: string) => {
		const s = el(meta, "span", "wc-foot-item");
		el(s, "span", { cls: "wc-foot-label", text: label });
		return s;
	};
	if (o.seit) el(item("seit"), "span", { cls: "wc-date", text: o.seit });
	if (o.quelle) env.inline(el(item("Quelle"), "span", "wc-source"), o.quelle);
	if (o.bezug) env.inline(el(item("siehe auch"), "span", "wc-source"), o.bezug);
	if (o.ersetzt) el(item("statt bisher"), "s", { cls: "wc-replaced", text: o.ersetzt });
}

/** A short note under the content (`hinweis:`). */
export function hint(card: HTMLElement, env: RenderEnv, text: string | undefined): void {
	if (!text) return;
	const h = el(card, "div", "wc-hint");
	env.icon(el(h, "span", { cls: "wc-hint-icon", attr: { "aria-hidden": "true" } }), "info");
	env.inline(el(h, "span", "wc-hint-text"), text);
}

export function copyButton(parent: HTMLElement, text: string, env: RenderEnv, label = "Text kopieren"): HTMLButtonElement {
	const b = el(parent, "button", { cls: "wc-copy clickable-icon", attr: { type: "button", "aria-label": label }, title: label });
	env.icon(b, "copy");
	let timer = 0;
	b.addEventListener("click", (e) => {
		e.preventDefault();
		e.stopPropagation();
		env.copy(text).then(
			() => {
				b.classList.add("is-done");
				b.replaceChildren();
				env.icon(b, "check");
				window.clearTimeout(timer);
				timer = window.setTimeout(() => {
					b.classList.remove("is-done");
					b.replaceChildren();
					env.icon(b, "copy");
				}, 1500);
			},
			() => b.classList.add("is-failed"),
		);
	});
	return b;
}

/** Briefly marks an element as copied (for click-to-copy values). */
export function flashCopied(e: HTMLElement): void {
	e.classList.add("is-copied");
	window.setTimeout(() => e.classList.remove("is-copied"), 1200);
}

/**
 * Hovering (or focusing) an element with `data-wc-key` highlights every
 * element of the card with the same key (pattern field, example part, legend row).
 */
export function linkedHighlight(card: HTMLElement): void {
	let hot = "";
	const set = (key: string) => {
		if (key === hot) return;
		hot = key;
		card.classList.toggle("has-hot", key !== "");
		card.querySelectorAll<HTMLElement>("[data-wc-key]").forEach((e) => e.classList.toggle("is-hot", key !== "" && e.dataset.wcKey === key));
	};
	const keyOf = (t: EventTarget | null) => ((t as HTMLElement | null)?.closest?.("[data-wc-key]") as HTMLElement | null)?.dataset.wcKey ?? "";
	card.addEventListener("mouseover", (e) => set(keyOf(e.target)));
	card.addEventListener("mouseleave", () => set(""));
	card.addEventListener("focusin", (e) => set(keyOf(e.target)));
	card.addEventListener("focusout", () => set(""));
}

/** `[[Ziel#Abschnitt|Text]]` → `Ziel#Abschnitt`, or null if the text is no wikilink. */
export function wikiTarget(md: string): string | null {
	const m = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/.exec(md);
	return m ? m[1].trim() : null;
}

/** Note when the card's font is not installed on this device (shown with a stand-in). */
export function fontNote(card: HTMLElement, env: RenderEnv, family: string): void {
	const r = resolveFont(family, card.ownerDocument);
	if (!r.missing) return;
	const n = el(card, "div", "wc-font-note");
	env.icon(el(n, "span", { cls: "wc-font-note-icon", attr: { "aria-hidden": "true" } }), "info");
	el(n, "span", {
		text: `${family} ist auf diesem Gerät nicht installiert, angezeigt ${r.shown ? `in ${r.shown} (gleiche Zeichenbreiten)` : "in einer Ersatzschrift (Breiten weichen ab)"}.`,
	});
}
