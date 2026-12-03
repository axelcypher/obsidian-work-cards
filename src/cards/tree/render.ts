import { COLOR_VARS } from "../../core/colors";
import { el } from "../../core/dom";
import type { CardState, RenderEnv } from "../../core/env";
import { withPlaceholders } from "../../core/placeholders";
import { STATUS } from "../../core/status";
import { badge, foot, frame, head, hint, linkedHighlight, notice, statusLine } from "../../core/ui";
import { TreeCard, TreeNode, TreePart } from "./model";

/** File type label and colour by extension. */
const FILE_TYPES: [RegExp, string][] = [
	[/^pdf$/, "red"],
	[/^(docx?|dot[xm]?|docm|rtf|odt)$/, "blue"],
	[/^(xlsx?|xlt[xm]?|xlsm|csv|ods)$/, "green"],
	[/^(pptx?|pot[xm]?|pptm)$/, "orange"],
	[/^(pln|tpl|pla|bpn|aat|lcf|gsm|mod)$/, "purple"],
	[/^(msg|eml)$/, "cyan"],
	[/^(dxf|dwg|ifc)$/, "pink"],
	[/^(jpe?g|png|gif|tiff?|svg|webp|heic)$/, "yellow"],
	[/^(qgz|qgs|shp|gpkg)$/, "green"],
];

/**
 * Card layout: head, then one or more trees (side by side on wide screens).
 * Every tree: caption with status, root path, the entries with icon, name,
 * badges and comment. Folders with children open and close on click.
 */
export function renderTree(container: HTMLElement, x: TreeCard, env: RenderEnv, state: CardState): void {
	const o = x.opts;
	const single = x.parts.length === 1;
	const card = frame(container, `wc-tree${o.status && STATUS[o.status].muted ? " is-muted" : ""}`, o.color);
	head(card, env, {
		icon: "folder-tree",
		title: o.title ?? "Ordnerstruktur",
		kind: o.title ? "Ordner" : undefined,
		status: o.status && o.status !== "gueltig" ? o.status : undefined,
		copy: o.copy && x.plain ? x.plain : undefined,
		copyLabel: "Pfade kopieren",
	});
	if (single) statusLine(card, env, o.status);
	notice(card, env, x.problems);
	const wrap = el(card, "div", `wc-tr-parts${single ? " is-single" : ""}`);
	x.parts.forEach((p, i) => part(wrap, p, i, x, env, state, single));
	hint(card, env, o.hint);
	foot(card, env, { seit: o.since, quelle: o.source });
	linkedHighlight(card);
}

function part(parent: HTMLElement, p: TreePart, index: number, x: TreeCard, env: RenderEnv, state: CardState, single: boolean): void {
	const po = p.opts;
	const box = el(parent, "div", `wc-tr-part${po.status ? ` is-${po.status}` : ""}`);
	if (po.status) box.style.setProperty("--wc-part", COLOR_VARS[STATUS[po.status].color]);
	if (!single && (po.title || po.status)) {
		const cap = el(box, "div", "wc-tr-caption");
		if (po.title) el(cap, "span", { cls: "wc-tr-caption-title", text: po.title });
		if (po.status && po.status !== "gueltig") badge(cap, env, po.status, true);
	}
	if (po.root) {
		const r = el(box, "div", "wc-tr-root");
		env.icon(el(r, "span", { cls: "wc-tr-root-icon", attr: { "aria-hidden": "true" } }), "hard-drive");
		withPlaceholders(el(r, "span", "wc-tr-root-path"), po.root, x.colors);
	}
	const closedTarget = po.closed ? (p.nodes.length === 1 && p.nodes[0].children.length ? p.nodes[0].children : p.nodes) : null;
	list(box, p.nodes, `${index}`, p, x, env, state, closedTarget);
}

function list(parent: HTMLElement, nodes: TreeNode[], key: string, p: TreePart, x: TreeCard, env: RenderEnv, state: CardState, closedTarget: TreeNode[] | null): void {
	const ul = el(parent, "ul", { cls: "wc-tr-list", attr: { role: parent.classList.contains("wc-tr-part") ? "tree" : "group" } });
	const leaves = nodes.every((n) => !n.children.length);
	if (p.opts.columns > 1 && leaves && nodes.length >= 6) {
		ul.classList.add("has-columns");
		ul.style.setProperty("--wc-cols", String(p.opts.columns));
	}
	nodes.forEach((n, i) => item(ul, n, `${key}/${i}`, p, x, env, state, closedTarget));
	if (closedTarget === nodes) {
		const li = el(ul, "li", "wc-tr-item wc-tr-closed");
		const row = el(li, "div", "wc-tr-row");
		env.icon(el(row, "span", { cls: "wc-tr-icon", attr: { "aria-hidden": "true" } }), "lock");
		el(row, "span", { cls: "wc-tr-text wc-tr-closed-text", text: "weitere Ordner auf dieser Ebene nicht zulässig" });
	}
}

function item(ul: HTMLElement, n: TreeNode, key: string, p: TreePart, x: TreeCard, env: RenderEnv, state: CardState, closedTarget: TreeNode[] | null): void {
	const cls = ["wc-tr-item", `is-${n.kind}`];
	if (n.archive) cls.push("is-archive");
	if (n.optional) cls.push("is-optional");
	if (n.old) cls.push("is-old");
	const li = el(ul, "li", { cls: cls.join(" "), attr: { role: "treeitem" } });
	const row = el(li, "div", "wc-tr-row");
	if (n.kind === "gap") {
		el(row, "span", { cls: "wc-tr-toggle-space", attr: { "aria-hidden": "true" } });
		el(row, "span", { cls: "wc-tr-gap", text: "…", attr: { "aria-label": "weitere Einträge" } });
		return;
	}
	const hasKids = n.children.length > 0;
	if (hasKids) {
		const open = () => state.open?.[key] ?? !(p.opts.collapse > 0 && n.depth >= p.opts.collapse);
		const toggle = el(row, "button", { cls: "wc-tr-toggle", attr: { type: "button", "aria-label": "auf- oder zuklappen" } });
		env.icon(toggle, "chevron-right");
		const icon = el(row, "span", { cls: "wc-tr-icon", attr: { "aria-hidden": "true" } });
		const update = () => {
			const o = open();
			li.classList.toggle("is-collapsed", !o);
			li.setAttribute("aria-expanded", String(o));
			icon.replaceChildren();
			env.icon(icon, n.archive ? "archive" : o ? "folder-open" : "folder");
		};
		row.addEventListener("click", (e) => {
			if ((e.target as HTMLElement).closest("a")) return;
			e.preventDefault();
			state.open = { ...(state.open ?? {}), [key]: !open() };
			update();
		});
		row.classList.add("is-clickable");
		update();
	} else {
		el(row, "span", { cls: "wc-tr-toggle-space", attr: { "aria-hidden": "true" } });
		fileIcon(row, n, env);
	}
	const text = el(row, "span", "wc-tr-text");
	const name = el(text, "span", "wc-tr-name");
	withPlaceholders(name, n.name, x.colors);
	if (n.kind === "folder" && !n.archive) el(name, "span", { cls: "wc-tr-slash", text: "/", attr: { "aria-hidden": "true" } });
	if (n.optional) el(text, "span", { cls: "wc-tr-flag is-optional", text: "optional", title: "nur bei Bedarf anlegen" });
	if (n.required) el(text, "span", { cls: "wc-tr-flag is-required", text: "immer", title: "immer anlegen" });
	if (n.old) el(text, "span", { cls: "wc-tr-flag is-old", text: "alt", title: "Altbestand, nicht mehr verwenden" });
	if (n.comment) env.inline(el(text, "span", "wc-tr-comment"), n.comment);
	if (hasKids) list(li, n.children, key, p, x, env, state, closedTarget);
}

function fileIcon(row: HTMLElement, n: TreeNode, env: RenderEnv): void {
	if (n.kind === "folder") {
		env.icon(el(row, "span", { cls: "wc-tr-icon", attr: { "aria-hidden": "true" } }), n.archive ? "archive" : "folder");
		return;
	}
	if (n.link) {
		env.icon(el(row, "span", { cls: "wc-tr-icon is-link", attr: { "aria-hidden": "true" } }), "corner-up-right");
		if (n.ext === "lnk" || !n.ext) return;
	}
	const ext = n.ext ?? "";
	const color = FILE_TYPES.find(([re]) => re.test(ext))?.[1] ?? "base-50";
	const chip = el(row, "span", { cls: "wc-tr-ext", text: ext.slice(0, 4), title: `.${ext}` });
	chip.style.setProperty("--wc-c", `var(--color-${color})`);
}
