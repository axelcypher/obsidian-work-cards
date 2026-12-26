/**
 * Folder tree card (`ordner` / `tree` code block): a folder structure with
 * comments, required/optional entries, placeholders and right/wrong trees
 * side by side (parts separated by `===`).
 */
import { CardColor, COLOR_NAMES, paletteColor } from "../../core/colors";
import { OptionReader, OptionSpec } from "../../core/options";
import { parseHeader, splitBlock } from "../../core/source";
import { STATUS, StatusId, statusChoices } from "../../core/status";
import { formatDate } from "../../core/text";

export interface TreeNode {
	/** Name without trailing slash and markers. */
	name: string;
	kind: "folder" | "file" | "gap";
	/** Lower-case extension of a file. */
	ext?: string;
	comment?: string;
	optional: boolean;
	required: boolean;
	old: boolean;
	link: boolean;
	archive: boolean;
	/** 1 = top level. */
	depth: number;
	children: TreeNode[];
}

export interface TreePartOptions {
	title?: string;
	root?: string;
	status?: StatusId;
	closed: boolean;
	columns: number;
	/** Collapse from this level on (0 = never). */
	collapse: number;
}

export interface TreePart {
	opts: TreePartOptions;
	nodes: TreeNode[];
}

export interface TreeCardOptions {
	title?: string;
	status?: StatusId;
	source?: string;
	hint?: string;
	since?: string;
	color: CardColor;
	copy: boolean;
}

export interface TreeCard {
	opts: TreeCardOptions;
	problems: string[];
	parts: TreePart[];
	/** Colour of each `<placeholder>` in the names, by first appearance. */
	colors: Record<string, CardColor>;
	plain: string;
}

export const TREE_OPTIONS: OptionSpec = {
	title: ["titel", "title"],
	root: ["wurzel", "root", "pfad", "path"],
	status: ["status"],
	closed: ["abschliessend", "abschließend", "closed", "final"],
	columns: ["spalten", "columns"],
	collapse: ["einklappen", "collapse"],
	source: ["quelle", "source"],
	hint: ["hinweis", "hint", "note"],
	since: ["seit", "since"],
	color: ["farbe", "color", "colour"],
	copy: ["kopieren", "copy"],
};

const PART_KEYS = ["title", "root", "status", "closed", "columns", "collapse"];
export const TREE_STATUS: StatusId[] = ["gueltig", "falsch", "richtig", "veraltet", "entwurf"];
const STATUS_LABELS = TREE_STATUS.map((s) => STATUS[s].label);

const ARCHIVE = new Set(["_archiv", "archiv", "_archive", "archive"]);
const MARKERS: Record<string, "optional" | "required" | "old" | "link"> = {
	opt: "optional", optional: "optional", bedarf: "optional",
	pflicht: "required", immer: "required", required: "required",
	alt: "old", veraltet: "old", old: "old",
	link: "link", verknüpfung: "link", lnk: "link",
};

export function parseTree(source: string, defaults: { copy: boolean }): TreeCard {
	const known = OptionReader.knows(TREE_OPTIONS);
	const partKnown = OptionReader.knows(Object.fromEntries(PART_KEYS.map((k) => [k, TREE_OPTIONS[k]])));
	const block = splitBlock(source, known, partKnown);
	const header = parseHeader(block.header);
	const r = new OptionReader(header.entries, TREE_OPTIONS);
	const problems = [...header.problems];
	const single = block.parts.length === 1;
	const statusOf = (rr: OptionReader) => (rr.has("status") ? rr.choice("status", statusChoices(TREE_STATUS), "gueltig", STATUS_LABELS) : undefined);
	const cardStatus = statusOf(r);
	const opts: TreeCardOptions = {
		title: r.text("title"),
		status: cardStatus,
		source: r.text("source"),
		hint: r.text("hint"),
		since: formatDate(r.text("since")),
		color: r.choice("color", COLOR_NAMES, "accent"),
		copy: r.flag("copy", defaults.copy),
	};
	const base = partOptions(r, problems);
	problems.push(...r.problems);
	const parts: TreePart[] = block.parts.map((p, i) => {
		const ph = parseHeader(p.header);
		const pr = new OptionReader(ph.entries, TREE_OPTIONS);
		problems.push(...ph.problems.map((m) => `Teil ${i + 1}: ${m}`));
		const own = partOptions(pr, problems);
		const po: TreePartOptions = {
			title: pr.text("title"),
			root: pr.text("root") ?? (single || i === 0 ? base.root : undefined),
			status: statusOf(pr) ?? (single ? cardStatus : undefined),
			closed: pr.has("closed") ? own.closed : base.closed,
			columns: pr.has("columns") ? own.columns : base.columns,
			collapse: pr.has("collapse") ? own.collapse : base.collapse,
		};
		problems.push(...pr.problems.map((m) => (block.parts.length > 1 ? `Teil ${i + 1}: ${m}` : m)));
		return { opts: po, nodes: parseNodes(p.body) };
	});

	const colors: Record<string, CardColor> = {};
	let n = 0;
	const scan = (text: string | undefined) => {
		for (const m of (text ?? "").matchAll(/<([^<>]+)>/g)) if (!(m[1] in colors)) colors[m[1]] = paletteColor(n++);
	};
	const walk = (nodes: TreeNode[]) => nodes.forEach((nd) => (scan(nd.name), walk(nd.children)));
	for (const p of parts) {
		scan(p.opts.root);
		walk(p.nodes);
	}
	if (parts.every((p) => !p.nodes.length)) problems.push("Noch kein Baum. Je Zeile ein Eintrag, Einrückung = Ebene, Ordner enden mit /");
	return { opts, problems, parts, colors, plain: parts.map(pathList).join("\n\n") };
}

function partOptions(r: OptionReader, problems: string[]): { root?: string; closed: boolean; columns: number; collapse: number } {
	let columns = r.int("columns", 1, 1);
	if (columns > 3) {
		problems.push(`spalten: höchstens 3, ist ${columns}`);
		columns = 3;
	}
	return { root: r.text("root"), closed: r.flag("closed", false), columns, collapse: r.int("collapse", 0) };
}

/** Leading tree drawing (`├── `, `│   `) and indentation. */
const PREFIX = /^[ \t│├└─┬┼┃┣┗━|]*/;

/** Parses the tree lines into nodes (indentation, `├──` drawings and Markdown lists all work). */
export function parseNodes(body: string): TreeNode[] {
	const roots: TreeNode[] = [];
	const stack: { width: number; node: TreeNode }[] = [];
	for (const raw of body.split(/\r?\n/)) {
		if (!raw.trim() || /^\s*#\s/.test(raw)) continue;
		let prefix = PREFIX.exec(raw)![0];
		let rest = raw.slice(prefix.length);
		// `|-- `, `+-- ` and `-- ` drawings, list markers.
		const dash = /^(?:[+\\]?--+|[-*+])\s+/.exec(rest);
		if (dash) {
			prefix += " ".repeat(dash[0].length);
			rest = rest.slice(dash[0].length);
		}
		const width = prefix.replace(/\t/g, "  ").length;
		const node = parseLine(rest.trim());
		if (!node) continue;
		while (stack.length && stack[stack.length - 1].width >= width) stack.pop();
		const parent = stack[stack.length - 1]?.node;
		node.depth = parent ? parent.depth + 1 : 1;
		(parent ? parent.children : roots).push(node);
		stack.push({ width, node });
	}
	return roots;
}

function parseLine(text: string): TreeNode | null {
	let t = text.replace(/^(?:📁|📂|🗂️?|🗃️?|📄|📎|🔗)\s*/u, "");
	if (!t) return null;
	const node: TreeNode = { name: "", kind: "folder", optional: false, required: false, old: false, link: false, archive: false, depth: 1, children: [] };
	if (/^(?:…|\.{3})$/.test(t)) return { ...node, name: "…", kind: "gap" };
	const c = /\s+--(?:\s+(.*))?$/.exec(t);
	let comment: string | undefined;
	if (c) {
		comment = c[1]?.trim();
		t = t.slice(0, c.index);
	}
	const strip = (s: string | undefined): string | undefined => {
		if (s === undefined) return s;
		let m: RegExpExecArray | null;
		while ((m = /\s*\[([\p{L}]+)\]\s*$/u.exec(s)) && MARKERS[m[1].toLowerCase()]) {
			const k = MARKERS[m[1].toLowerCase()];
			if (k === "optional") node.optional = true;
			else if (k === "required") node.required = true;
			else if (k === "old") node.old = true;
			else node.link = true;
			s = s.slice(0, m.index);
		}
		return s.trim();
	};
	t = strip(t) ?? "";
	comment = strip(comment) || undefined;
	node.comment = comment;
	if (/[/\\]$/.test(t)) {
		node.kind = "folder";
		node.name = t.replace(/[/\\]+$/, "");
	} else {
		const ext = /\.([A-Za-z0-9]{1,5})$/.exec(t);
		node.name = t;
		if (ext && t.length > ext[0].length) {
			node.kind = "file";
			node.ext = ext[1].toLowerCase();
		}
	}
	if (node.ext === "lnk") node.link = true;
	node.archive = node.kind === "folder" && ARCHIVE.has(node.name.toLowerCase());
	return node;
}

/** All entries as paths, one per line (folders end with `\`). */
export function pathList(p: TreePart): string {
	const root = p.opts.root ?? "";
	const sep = root.includes("/") && !root.includes("\\") ? "/" : "\\";
	const base = root && !/[/\\]$/.test(root) ? root + sep : root;
	const out: string[] = [];
	const walk = (nodes: TreeNode[], prefix: string) => {
		for (const nd of nodes) {
			if (nd.kind === "gap") continue;
			const path = prefix + nd.name + (nd.kind === "folder" ? sep : "");
			out.push(path);
			walk(nd.children, prefix + nd.name + sep);
		}
	};
	walk(p.nodes, base);
	return out.join("\n");
}
