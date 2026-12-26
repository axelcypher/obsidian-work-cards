// Starts the plugin in the in-memory Obsidian of test/stubs, so that tests can work its commands,
// blocks and panels.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));

/** The plugin and the modules it is made of, with the obsidian module replaced by the stub. */
async function load() {
	// A file instead of a data: URL, so that a failure names a line and not the whole bundle.
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wc-test-"));
	const outfile = path.join(dir, "bundle.mjs");
	try {
		await build({
			stdin: { contents: 'export * from "obsidian"; export { default as WorkCardsPlugin } from "./src/main"; export { CARDS } from "./src/cards";', resolveDir: root },
			bundle: true,
			format: "esm",
			platform: "neutral",
			target: "es2020",
			alias: { obsidian: path.join(root, "test/stubs/obsidian-app.mjs") },
			outfile,
		});
		return await import(pathToFileURL(outfile).href);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
}

/** What the copy buttons put on the clipboard. */
export const clipboard = [];
globalThis.window = globalThis;
globalThis.MouseEvent ??= class {
	constructor(type, details) {
		Object.assign(this, details, { type });
	}
};
Object.defineProperty(globalThis.navigator, "clipboard", { value: { writeText: async (text) => void clipboard.push(text) } });

export const { App, CARDS, Element, Setting, TFile, WorkCardsPlugin, document } = await load();

/** Obsidian with these notes and the plugin switched on. */
export async function start({ notes = {}, data = null, app = new App(notes) } = {}) {
	const plugin = new WorkCardsPlugin(app, { id: "axlc-work-cards" }, data);
	await plugin.onload();
	await app.workspace.started;
	return { app, plugin };
}

/** An open note: `«…»` marks the selection, `‸` the cursor. */
export function edit(marked) {
	let text = marked.replace(/[«»‸]/g, "");
	const start = marked.search(/[«‸]/);
	let selection = [start, marked.includes("»") ? marked.indexOf("»") - 1 : start];
	const offset = ({ line, ch }) => text.split("\n").slice(0, line).join("\n").length + (line ? 1 : 0) + ch;
	const position = (at) => ({ line: text.slice(0, at).split("\n").length - 1, ch: at - (text.lastIndexOf("\n", at - 1) + 1) });
	const replace = (insert, [from, to]) => void (text = text.slice(0, from) + insert + text.slice(to));
	return {
		getValue: () => text,
		getLine: (line) => text.split("\n")[line],
		getCursor: (side) => position(selection[side === "from" ? 0 : 1]),
		setCursor: (at) => void (selection = [offset(at), offset(at)]),
		somethingSelected: () => selection[0] !== selection[1],
		getSelection: () => text.slice(...selection),
		replaceSelection: (insert) => replace(insert, selection),
		replaceRange: (insert, from, to = from) => replace(insert, [offset(from), offset(to)]),
		/** The note with the cursor marked, for comparing. */
		marked: () => `${text.slice(0, selection[1])}‸${text.slice(selection[1])}`,
	};
}

/** A block of the note "Ordner/Notiz.md", drawn the way Obsidian asks for it. */
export function draw(plugin, name, source) {
	const page = new Element("div");
	plugin.blocks[name](Array.isArray(source) ? source.join("\n") : source, page, { sourcePath: "Ordner/Notiz.md", addChild: (block) => void (page.block = block) });
	page.block.onload();
	return page;
}
/** The problems a card names. */
export const notices = (page) => page.querySelectorAll("[role]").filter((e) => e.getAttribute("role") === "note").map((e) => e.textContent);
/** The button (or clickable value) with this text or label. */
export const button = (page, text) => page.all().find((e) => e.tag === "button" && [e.textContent, e.getAttribute("aria-label")].includes(text));
