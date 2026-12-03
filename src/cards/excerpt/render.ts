import { el, txt } from "../../core/dom";
import type { CardState, RenderEnv } from "../../core/env";
import { COLOR_VARS, Excerpt, KINDS, hostOf } from "./model";

/**
 * Card layout:
 *   head  – icon, title (or the kind's name), kind label, copy button
 *   notice – option problems, if any
 *   body  – the text (per line), rendered Markdown or monospace
 *   more  – "show all" toggle for collapsed excerpts
 *   meta  – author · source · date · link
 */
export function renderExcerpt(container: HTMLElement, x: Excerpt, env: RenderEnv, state: CardState): void {
	const o = x.opts;
	const kind = KINDS[o.kind];
	const card = el(container, "div", { cls: `wc-card wc-excerpt is-${o.format}`, attr: { "data-kind": o.kind } });
	card.style.setProperty("--wc-accent", COLOR_VARS[o.color]);

	const head = el(card, "div", "wc-head");
	env.icon(el(head, "span", { cls: "wc-icon", attr: { "aria-hidden": "true" } }), kind.icon);
	el(head, "span", { cls: "wc-title", text: o.title ?? kind.label, title: o.title ?? "" });
	if (o.title) el(head, "span", { cls: "wc-kind", text: kind.label });
	if (o.copy && x.body) copyButton(head, x.plain, env);

	if (x.problems.length) {
		const n = el(card, "div", { cls: "wc-notice", attr: { role: "note" } });
		env.icon(el(n, "span", { cls: "wc-notice-icon", attr: { "aria-hidden": "true" } }), "alert-triangle");
		const list = el(n, "div", "wc-notice-text");
		for (const p of x.problems) el(list, "div", { text: p });
	}

	const body = el(card, "div", `wc-body is-${o.format}${o.wrap ? " is-wrap" : ""}`);
	if (!x.body) el(body, "div", { cls: "wc-empty", text: "Noch kein Text. Den Auszug unter die Optionen schreiben." });
	else if (o.format === "markdown") env.markdown(body, x.body);
	else
		for (const line of x.lines) {
			if (line.gap) {
				el(body, "div", { cls: "wc-gap", text: "[…]", attr: { "aria-label": "Auslassung" } });
				continue;
			}
			const row = el(body, "div", "wc-line");
			for (const s of line.segments) {
				if (s.mark) el(row, "mark", { text: s.text });
				else txt(row, s.text);
			}
		}

	if (o.lines > 0 && x.lineCount > o.lines) {
		body.style.setProperty("--wc-lines", String(o.lines));
		const more = el(card, "button", { cls: "wc-more", attr: { type: "button" } });
		const update = () => {
			body.classList.toggle("is-collapsed", !state.expanded);
			more.setAttribute("aria-expanded", String(!!state.expanded));
			more.textContent = state.expanded ? "Weniger zeigen" : `Ganzen Text zeigen · ${x.lineCount} Zeilen`;
		};
		more.addEventListener("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			state.expanded = !state.expanded;
			update();
		});
		update();
	}

	if (o.author || o.source || o.date || o.url) {
		const meta = el(card, "div", "wc-meta");
		const sep = () => {
			if (meta.childElementCount) el(meta, "span", { cls: "wc-sep", text: "·" });
		};
		if (o.author) el(meta, "span", { cls: "wc-author", text: o.author });
		if (o.source) {
			sep();
			env.inline(el(meta, "span", "wc-source"), o.source);
		}
		if (o.url) {
			if (!o.source) sep();
			const a = el(meta, "a", { cls: "wc-link external-link", attr: { href: o.url, target: "_blank", rel: "noopener", "aria-label": o.url }, title: o.url });
			if (!o.source) txt(a, hostOf(o.url));
		}
		if (o.date) {
			sep();
			el(meta, "span", { cls: "wc-date", text: o.date });
		}
	}
}

function copyButton(parent: HTMLElement, text: string, env: RenderEnv): void {
	const b = el(parent, "button", { cls: "wc-copy clickable-icon", attr: { type: "button", "aria-label": "Text kopieren" }, title: "Text kopieren" });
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
}
