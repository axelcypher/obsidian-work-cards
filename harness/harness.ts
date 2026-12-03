/**
 * Visual test harness: renders the fixture notes in a page that imitates
 * Obsidian's reading view. Parameters:
 *   ?theme=light|dark|both   (both = light and dark side by side)
 *   &file=<fixture>          &phone=1
 */
import { CARDS } from "../src/cards";
import { el } from "../src/core/dom";
import type { RenderEnv } from "../src/core/env";
import { DEFAULT_SETTINGS } from "../src/defaults";

declare const __NOTES__: { path: string; text: string }[];

// Lucide icons (24×24, stroke), as Obsidian's setIcon renders them.
const ICONS: Record<string, string> = {
	"text-quote": '<path d="M17 6H3"/><path d="M21 12H8"/><path d="M21 18H8"/><path d="M3 12v6"/>',
	quote:
		'<path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/>',
	mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
	"message-square": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
	"file-text":
		'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
	globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
	"sticky-note": '<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z"/><path d="M15 3v4a2 2 0 0 0 2 2h4"/>',
	code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
	"scroll-text":
		'<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>',
	copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
	check: '<path d="M20 6 9 17l-5-5"/>',
	"alert-triangle":
		'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Just enough inline Markdown for the fixtures: links, bold, italic, code, highlights. */
function inlineHtml(s: string): string {
	return esc(s)
		.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, t, a) => `<a class="internal-link" data-href="${t}" href="${t}">${a ?? t}</a>`)
		.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a class="external-link" href="$2">$1</a>')
		.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
		.replace(/\*([^*]+)\*/g, "<em>$1</em>")
		.replace(/`([^`]+)`/g, "<code>$1</code>")
		.replace(/==([^=]+)==/g, "<mark>$1</mark>");
}

/** Paragraphs, lists and headings. */
function blockHtml(md: string): string {
	const out: string[] = [];
	for (const chunk of md.split(/\n\s*\n/)) {
		const lines = chunk.split("\n").filter((l) => l.trim());
		if (!lines.length) continue;
		const h = /^(#{1,6})\s+(.*)$/.exec(lines[0]);
		if (h && lines.length === 1) out.push(`<h${h[1].length}>${inlineHtml(h[2])}</h${h[1].length}>`);
		else if (lines.every((l) => /^\s*[-*]\s/.test(l))) out.push(`<ul>${lines.map((l) => `<li>${inlineHtml(l.replace(/^\s*[-*]\s/, ""))}</li>`).join("")}</ul>`);
		else out.push(`<p>${lines.map(inlineHtml).join("<br>")}</p>`);
	}
	return out.join("");
}

const env: RenderEnv = {
	icon(parent, name) {
		const body = ICONS[name];
		if (!body) throw new Error(`harness: icon ${name} missing`);
		parent.insertAdjacentHTML(
			"beforeend",
			`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-${name}">${body}</svg>`,
		);
	},
	markdown(parent, md) {
		parent.insertAdjacentHTML("beforeend", blockHtml(md));
	},
	inline(parent, md) {
		parent.classList.add("wc-inline");
		parent.insertAdjacentHTML("beforeend", `<p>${inlineHtml(md)}</p>`);
	},
	copy: () => Promise.resolve(),
};

const blocks = new Map<string, (typeof CARDS)[number]>();
for (const c of CARDS) for (const b of c.blocks) blocks.set(b, c);

/** Renders a note: Markdown between fences, cards for known code blocks. */
function renderNote(parent: HTMLElement, text: string) {
	const re = /^(`{3,})([\w-]+)[^\n]*\n([\s\S]*?)^\1\s*$/gm;
	let last = 0;
	for (const m of text.matchAll(re)) {
		parent.insertAdjacentHTML("beforeend", blockHtml(text.slice(last, m.index)));
		const card = blocks.get(m[2]);
		const holder = el(parent, "div", `block-language-${m[2]}`);
		if (card) card.render(m[3].replace(/\n$/, ""), holder, env, {}, DEFAULT_SETTINGS);
		else el(holder, "pre", { text: m[3] });
		last = (m.index ?? 0) + m[0].length;
	}
	parent.insertAdjacentHTML("beforeend", blockHtml(text.slice(last)));
}

const q = new URLSearchParams(location.search);
const theme = q.get("theme") ?? "both";
const file = q.get("file");
if (q.get("phone")) document.body.classList.add("is-mobile", "is-phone");
const page = document.getElementById("page")!;
const notes = __NOTES__.filter((n) => !file || n.path === file);
for (const t of theme === "both" ? ["light", "dark"] : [theme]) {
	const col = el(page, "div", `column theme-${t}`);
	const view = el(col, "div", "markdown-preview-view markdown-rendered is-readable-line-width");
	const sizer = el(view, "div", "markdown-preview-sizer");
	for (const n of notes) renderNote(sizer, n.text);
}
document.body.dataset.ready = "1";
