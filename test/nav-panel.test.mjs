// The docs navigation from the note to the panel: what a _nav.md may contain, which files are read
// (never a private one), and how the panels follow changes in the vault.
import { test, describe, mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { App, TFile, button, document, start } from "./app.mjs";
import { parseItemText, parseNav } from "../build/test/core.mjs";

mock.timers.enable({ apis: ["setTimeout"] });
const settled = async () => {
	for (let i = 0; i < 10; i++) await new Promise((done) => setImmediate(done));
};

/** The tree as nested labels. */
const labels = (items) => items.map((i) => (i.children.length ? [i.label, ...labels(i.children)] : i.label));
const tree = (text) => parseNav(text, "Doku/_nav.md").sections.map((s) => [s.title, ...labels(s.items)]);

describe("reading a _nav.md", () => {
	test("the example of the README, with comments behind the values", () => {
		const readme = fs.readFileSync(new URL("../README.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
		const set = parseNav(/```markdown\n(---\ntitel: [^]*?)\n```/.exec(readme)[1], "Handbuch/_nav.md");
		assert.deepEqual([set.title, set.icon, set.order, set.issues], ["Gestaltungshandbuch", "book-open", 1, []]);
	});

	test("indentation makes the tree, also with tabs, jumps, numbers and a first item that is indented", () => {
		assert.deepEqual(tree("- A\n  - B\n      - C\n    - D\n  - E\n- F"), [[null, ["A", ["B", "C", "D"], "E"], "F"]]);
		assert.deepEqual(tree("* A\n\t+ B\n\t\t- C\n    - D"), [[null, ["A", ["B", "C"], "D"]]]);
		assert.deepEqual(tree("1. A\n   - B\n10) C\n    1. D"), [[null, ["A", "B"], ["C", "D"]]]);
		assert.deepEqual(tree("    - A\n  - B\n- C\n  - D"), [[null, "A", "B", ["C", "D"]]]);
	});

	test("a heading or a line starts at the top level again", () => {
		assert.deepEqual(tree("- A\n## Teil\n  - B\n***\n    - C\n# Datei\n- D\n# Zweite\n- E"), [[null, "A"], ["Teil", "B"], [null, "C", "D"], ["Zweite", "E"]]);
	});

	test("comments and code blocks hide items, the text around them stays", () => {
		assert.deepEqual(tree("- A\n%% weg\n- X\n%%\n- B %% weg %%\n<!-- - X -->\n- C <!-- weg --> D\n<!--\n- X\n-->\n~~~\n- X\n```\n~~~\n- E"), [[null, "A", "B", "C D", "E"]]);
	});

	test("Windows line ends change nothing", () => {
		const text = "---\ntitle: T\norder: 2\n---\n## Teil\n- [[A]] – was\n  - B\n";
		assert.deepEqual(parseNav(text.replace(/\n/g, "\r\n"), "_nav.md"), parseNav(text, "_nav.md"));
	});

	test("frontmatter: quotes, order as a number, lists of other properties, broken lines", () => {
		const set = (front) => parseNav(`---\n${front}\n---\n- A`, "Doku/_nav.md");
		assert.equal(set("title: 'A: B'").title, "A: B");
		assert.deepEqual(["-1", "1.5", "0", ""].map((n) => set(`order: ${n}`).order), [-1, 1.5, 0, null]);
		const other = set("# Kommentar\ntags:\n  - nav\naliases: [x]\nTitel: T");
		assert.deepEqual([other.title, other.issues], ["T", []]);
		const broken = set("title T\nfarbe: rot\norder: 1.\u00a0Stelle");
		assert.deepEqual([broken.title, broken.order, broken.issues.map((i) => i.line)], ["Doku", null, [2, 3, 4]]);
		assert.deepEqual(broken.sections[0].items.map((i) => i.label), ["A"], "the tree is still there");
	});

	test("links: heading, block, alias, relative and encoded paths, web addresses", () => {
		const cases = {
			"[[Notiz#Teil#Unterteil]]": ["Notiz › Teil › Unterteil", { kind: "note", target: "Notiz", subpath: "#Teil#Unterteil" }],
			"[[Ordner/Notiz#^abc|Stelle]]": ["Stelle", { kind: "note", target: "Ordner/Notiz", subpath: "#^abc" }],
			"![[Plan (alt).pdf]]": ["Plan (alt).pdf", { kind: "note", target: "Plan (alt).pdf", subpath: "" }],
			"[Plan](../Pl%C3%A4ne/Mein%20Plan.md#Teil)": ["Plan", { kind: "note", target: "../Pläne/Mein Plan.md", subpath: "#Teil" }],
			"[](Notiz.md)": ["Notiz", { kind: "note", target: "Notiz.md", subpath: "" }],
			"[x](50%.md)": ["x", { kind: "note", target: "50%.md", subpath: "" }],
			'[Web](https://example.test/a#b "Titel")': ["Web", { kind: "url", url: "https://example.test/a#b" }],
			"`Code` und **fett**": ["Code und fett", undefined],
		};
		for (const [text, [label, link]] of Object.entries(cases)) {
			const item = parseItemText(text);
			assert.deepEqual([item.label, item.link], [label, link], text);
		}
	});

	test("a Markdown link to a name with brackets", () => {
		assert.equal(parseItemText("[Alt](Raumbuch%20(alt).md)").link.target, "Raumbuch (alt).md");
		assert.equal(parseItemText("[Alt](<Raumbuch (alt).md>)").link.target, "Raumbuch (alt).md");
	});
});

const NOTES = {
	"Buch/_nav.md": "---\ntitle: Buch\nicon: book\norder: 2\n---\n## Teil\n- [[Eins]]\n- Gruppe\n  - [[Zwei|Kapitel Zwei]] – Größe und Maß\n  - [[Fehlt]]\n- [Web](https://example.test)\n- [[Geheim]]",
	"Akte/_nav.md": "---\ntitle: Akte\norder: 1\n---\n- [[Drei]]\n  - [[Eins]]",
	"Buch/Eins.md": "",
	"Buch/Zwei.md": "",
	"Akte/Drei.md": "",
	"Akte/_privat/_nav.md": "- [[Drei]]",
	"_private/x/_nav.md": "- [[Drei]]",
	"Buch/_private/Geheim.md": "",
};
/** The icon button, input or heading with this label. */
const tool = (panel, label) => panel.all().find((e) => e.getAttribute("aria-label") === label || (e.classes.has("wc-nav-section-title") && e.textContent === label));
/** Obsidian with these notes and the panels of the navigation open. */
async function open(notes = NOTES, options = {}) {
	const { app, plugin } = await start({ notes, ...options });
	const panels = () => app.workspace.leaves.map((l) => l.view.getDisplayText());
	const panel = (title) => app.workspace.leaves.find((l) => l.view.getDisplayText() === title).view.contentEl;
	/** The rows of a panel that can be seen, and one of them by its label. */
	const rows = (title) => panel(title).querySelectorAll("[data-key]");
	const row = (title, label) => rows(title).find((e) => e.textContent === label);
	return { app, plugin, panels, panel, rows: (title) => rows(title).map((e) => e.textContent), row };
}

describe("which files are read", () => {
	const PRIVATE = /(^|\/)_privat(e)?\//;

	test("never one in a private folder, whatever happens to it", async () => {
		const { app, panels } = await open();
		for (const path of ["Akte/_privat/_nav.md", "_private/x/_nav.md"]) app.vault.write(path, "- neu");
		app.vault.write("Buch/_private/_nav.md", "- neu");
		app.vault.rename("Buch/_nav.md", "_privat/_nav.md");
		app.vault.renameFolder("_private/x", "_private/y");
		await settled();
		assert.deepEqual(app.vault.reads.filter((path) => PRIVATE.test(path)), []);
		assert.deepEqual(panels(), ["Akte"]);
		app.vault.rename("_privat/_nav.md", "Buch/_nav.md");
		await settled();
		assert.deepEqual(panels(), ["Akte", "Buch"]);
	});

	test("a link to a private note shows as missing and opens nothing", async () => {
		const { app, row } = await open();
		row("Buch", "Geheim").fire("click");
		row("Buch", "Geheim").fire("auxclick", { button: 1 });
		assert.deepEqual(app.workspace.opened, []);
	});

	test("one file that cannot be read does not take the others along", async () => {
		const app = new App(NOTES);
		app.vault.broken.add("Akte/_nav.md");
		const { panels } = await open(undefined, { app });
		assert.deepEqual(panels(), ["Buch"]);
	});

	test("only notes with exactly this name are sets", async () => {
		const { panels } = await open({ "A/_nav.md": "- a", "B/x_nav.md": "- b", "C/_nav.txt.md": "- c", "_nav.md": "- d" });
		assert.deepEqual(panels(), ["A", "Vault"]);
	});
});

describe("panels", () => {
	test("one tab per set in its order, on the first start only", async () => {
		const { plugin, panels } = await open();
		assert.deepEqual(panels(), ["Akte", "Buch"]);
		assert.equal(plugin.data.docNavPlaced, true);
		assert.deepEqual((await open(NOTES, { data: plugin.data })).panels(), []);
		assert.deepEqual((await open({ "Buch/Eins.md": "" })).panels(), [], "a vault without a set stays as it is");
	});

	test("they follow changed, new, moved and deleted files", async () => {
		const { app, panels, rows } = await open();
		app.vault.write("Buch/_nav.md", "---\ntitle: Heft\norder: 2\n---\n- [[Zwei]]");
		app.vault.write("Neu/_nav.md", "# Neu\n- [[Drei]]");
		await settled();
		assert.deepEqual(panels(), ["Akte", "Heft", "Neu"]);
		assert.deepEqual(rows("Heft"), ["Zwei"]);
		app.vault.write("Post/_nav.md", "- a");
		await settled();
		app.vault.renameFolder("Post", "Ablage");
		await settled();
		app.vault.rename("Buch/_nav.md", "Regal/_nav.md");
		await settled();
		assert.deepEqual(panels(), ["Akte", "Heft", "Neu", "Ablage"]);
		app.vault.delete("Akte/_nav.md");
		await settled();
		assert.deepEqual(panels(), ["Heft", "Neu", "Ablage"]);
	});

	test("a tab that was closed stays closed", async () => {
		const { app, panels } = await open();
		app.workspace.leaves[0].detach();
		app.metadataCache.trigger("resolved");
		await settled();
		assert.deepEqual(panels(), ["Buch"]);
	});

	test("a set that arrived while Obsidian was closed gets its tab, a closed one does not", async () => {
		const before = await open();
		before.app.workspace.leaves[0].detach();
		const app = Object.assign(new App({ ...NOTES, "Neu/_nav.md": "- [[Drei]]" }), { storage: before.app.storage });
		const { panels } = await open(undefined, { data: before.plugin.data, app });
		await app.workspace.getLeftLeaf().setViewState({ type: before.app.workspace.leaves[0].type, state: { nav: { set: "Buch/_nav.md" } } });
		app.metadataCache.trigger("resolved");
		await settled();
		assert.deepEqual(panels(), ["Buch", "Neu"]);
	});

	test("a saved note leaves the cursor in the filter and the list of problems open", async () => {
		const { app, panel } = await open();
		const buch = panel("Buch");
		buch.querySelector("input").focus();
		buch.querySelector("details").open = true;
		app.metadataCache.trigger("resolved");
		await settled();
		assert.deepEqual([document.activeElement === buch.querySelector("input"), buch.querySelector("details").open], [true, true]);
	});

	test("filter text and scrolling survive a saved note", async () => {
		const { app, panel, rows } = await open();
		const input = panel("Buch").querySelector("input");
		input.value = "zwei";
		input.fire("input");
		panel("Buch").querySelector(".wc-nav-tree").scrollTop = 120;
		app.metadataCache.trigger("resolved");
		await settled();
		assert.deepEqual([panel("Buch").querySelector("input").value, rows("Buch"), panel("Buch").querySelector(".wc-nav-tree").scrollTop], ["zwei", ["Gruppe", "Kapitel Zwei"], 120]);
		tool(panel("Buch"), "Filter leeren").fire("click");
		assert.deepEqual(rows("Buch"), ["Eins", "Gruppe", "Web", "Geheim"]);
	});

	test("a link without a note is counted, and works as soon as the note exists", async () => {
		const { app, panel, row } = await open();
		assert.match(panel("Buch").textContent, /2 Links ohne Notiz/);
		app.vault.write("Buch/Fehlt.md", "");
		app.metadataCache.trigger("resolved");
		await settled();
		assert.match(panel("Buch").textContent, /1 Link ohne Notiz/);
		row("Buch", "Gruppe").fire("click");
		row("Buch", "Fehlt").fire("click");
		assert.deepEqual(app.workspace.opened, [["Fehlt", "Buch/_nav.md", false]]);
	});

	test("clicks open notes as linked in the _nav.md and groups in place", async () => {
		const { app, rows, row } = await open();
		assert.deepEqual(rows("Buch"), ["Eins", "Gruppe", "Web", "Geheim"]);
		row("Buch", "Gruppe").fire("click");
		assert.deepEqual(rows("Buch"), ["Eins", "Gruppe", "Kapitel Zwei", "Fehlt", "Web", "Geheim"]);
		row("Buch", "Kapitel Zwei").fire("click");
		row("Buch", "Eins").fire("click", { ctrlKey: true });
		row("Buch", "Eins").fire("click", { button: 2 });
		assert.deepEqual(app.workspace.opened, [["Zwei", "Buch/_nav.md", false], ["Eins", "Buch/_nav.md", true]]);
		row("Buch", "Gruppe").fire("click");
		assert.deepEqual(rows("Buch"), ["Eins", "Gruppe", "Web", "Geheim"]);
	});

	test("the filter finds labels and descriptions in every spelling and opens their branches", async () => {
		const { panel, rows } = await open();
		const input = panel("Buch").querySelector("input");
		const filter = (text) => {
			input.value = text;
			input.fire("input");
			return rows("Buch");
		};
		assert.deepEqual(filter("ZWEI"), ["Gruppe", "Kapitel Zwei"]);
		assert.deepEqual(filter(" GRÖSSE".replace("SS", "ß")), ["Gruppe", "Kapitel Zwei"]);
		assert.deepEqual(filter("xyz"), []);
		assert.match(panel("Buch").textContent, /Nichts gefunden/);
		filter("zwei");
		input.fire("keydown", { key: "Escape" });
		assert.deepEqual(rows("Buch"), ["Eins", "Gruppe", "Web", "Geheim"]);
	});

	test("branches and sections open and close, one by one and all at once", async () => {
		const { panel, rows } = await open();
		const all = ["Eins", "Gruppe", "Kapitel Zwei", "Fehlt", "Web", "Geheim"];
		tool(panel("Buch"), "Alle aufklappen").fire("click");
		assert.deepEqual(rows("Buch"), all);
		tool(panel("Buch"), "Teil").fire("click");
		assert.deepEqual(rows("Buch"), []);
		tool(panel("Buch"), "Teil").fire("click");
		assert.deepEqual(rows("Buch"), all);
		tool(panel("Buch"), "Alle zuklappen").fire("click");
		assert.deepEqual(rows("Buch"), ["Eins", "Gruppe", "Web", "Geheim"]);
	});

	test("the pencil opens the _nav.md, a problem the line it is about", async () => {
		const { app, panel } = await open({ ...NOTES, "Buch/_nav.md": `${NOTES["Buch/_nav.md"]}\n- [[]]` });
		tool(panel("Buch"), "Navigation bearbeiten (_nav.md)").fire("click");
		const problems = panel("Buch").querySelectorAll(".wc-nav-issue");
		assert.deepEqual(problems.map((e) => e.textContent), ["Zeile 10„Fehlt“ nicht gefunden (Fehlt)", "Zeile 12„Geheim“ nicht gefunden (Geheim)", "Zeile 13leerer Link [[]]"]);
		for (const e of problems) e.fire("click");
		assert.deepEqual(app.workspace.edited, [["Buch/_nav.md", undefined], ...[9, 11, 12].map((line) => ["Buch/_nav.md", line])]);
	});

	test("web addresses open in the browser, links keep their heading", async (t) => {
		globalThis.open ??= () => {};
		const browser = t.mock.method(globalThis, "open", () => {});
		const { app, row } = await open({ "Buch/_nav.md": "- [Web](https://example.test/a)\n- [[Eins#Teil 2|Stelle]]", "Buch/Eins.md": "" });
		row("Buch", "Web").fire("click");
		row("Buch", "Stelle").fire("auxclick", { button: 1 });
		assert.deepEqual(browser.mock.calls.map((c) => c.arguments), [["https://example.test/a", "_blank"]]);
		assert.deepEqual(app.workspace.opened, [["Eins#Teil 2", "Buch/_nav.md", false]]);
	});

	test("hover and context menu hand over the note of the row", async () => {
		const { app, row } = await open();
		const seen = [];
		app.workspace.on("hover-link", ({ linktext, sourcePath }) => void seen.push([linktext, sourcePath]));
		app.workspace.on("file-menu", (menu, file) => void seen.push([menu.shown, file.path]));
		for (const label of ["Eins", "Geheim", "Web"]) for (const event of ["mouseover", "contextmenu"]) row("Buch", label).fire(event);
		assert.deepEqual(seen, [["Eins", "Buch/_nav.md"], [undefined, "Buch/Eins.md"]]);
	});

	test("the saved layout brings back the set and its open branches", async () => {
		const { app, row, rows } = await open();
		row("Buch", "Gruppe").fire("click");
		const saved = structuredClone(app.workspace.leaves[1].getViewState());
		const next = await open(NOTES, { data: { docNavPlaced: true } });
		await next.app.workspace.getLeftLeaf().setViewState(saved);
		assert.deepEqual([next.panels(), next.rows("Buch")], [["Buch"], rows("Buch")]);
	});

	test("Enter in the filter opens the hit", async () => {
		const { app, panel } = await open();
		const input = panel("Buch").querySelector("input");
		input.value = "kapitel";
		input.fire("input");
		input.fire("keydown", { key: "Enter" });
		assert.deepEqual(app.workspace.opened, [["Zwei", "Buch/_nav.md", false]]);
	});
});

describe("following the open note", () => {
	const shown = (app) => app.workspace.leaves.find((l) => l.shown).view.getDisplayText();
	const active = (panel) => panel.querySelectorAll(".is-active").map((e) => e.textContent);

	test("a note of another folder brings its set to the front, with its branch open", async () => {
		const { app, panel } = await open();
		assert.equal(shown(app), "Akte");
		app.workspace.show("Buch/Zwei.md");
		assert.equal(shown(app), "Buch");
		assert.deepEqual(active(panel("Buch")), ["Kapitel Zwei"]);
	});

	test("with sets inside of sets the nearest one counts", async () => {
		const { app } = await open({ "_nav.md": "- a", "Zentrale/_nav.md": "- b", "Zentrale/Bau/_nav.md": "- c", "Zentrale/Bau/Neu/Notiz.md": "", "Zentrale/Post.md": "", "Rest.md": "", "Zentrale 2/Notiz.md": "" });
		const home = (path) => {
			app.workspace.show(path);
			return shown(app);
		};
		assert.deepEqual(["Zentrale/Bau/Neu/Notiz.md", "Zentrale/Post.md", "Rest.md", "Zentrale/Post.md", "Zentrale 2/Notiz.md"].map(home), ["Bau", "Zentrale", "Vault", "Zentrale", "Vault"]);
	});

	test("the target button opens the branch of the note again", async () => {
		const { app, panel, rows } = await open();
		app.workspace.show("Buch/Zwei.md");
		tool(panel("Buch"), "Alle zuklappen").fire("click");
		assert.ok(!rows("Buch").includes("Kapitel Zwei"));
		tool(panel("Buch"), "Aktuelle Notiz zeigen").fire("click");
		assert.deepEqual([rows("Buch").includes("Kapitel Zwei"), document.scrolledTo.textContent], [true, "Kapitel Zwei"]);
	});

	test("the visible set stays when the note is part of it", async () => {
		const { app, panel } = await open();
		app.workspace.show("Buch/Eins.md");
		assert.equal(shown(app), "Akte");
		assert.deepEqual(active(panel("Akte")), ["Eins"]);
		assert.deepEqual(active(panel("Buch")), ["Eins"]);
	});

	test("nothing changes for notes outside of every set or with the setting off", async () => {
		const { app } = await open();
		app.vault.write("Post/Vier.md", "");
		app.workspace.show("Post/Vier.md");
		assert.equal(shown(app), "Akte");
		const off = await open(NOTES, { data: { docNavFollow: false } });
		off.app.workspace.show("Buch/Zwei.md");
		assert.equal(shown(off.app), "Akte");
	});

	test("the command shows the panel of the open note", async () => {
		const { app, plugin } = await open();
		app.workspace.active = new TFile("Buch/Eins.md");
		assert.equal(plugin.commands["reveal-in-doc-nav"].checkCallback(true), true);
		assert.equal(shown(app), "Akte", "asking changes nothing");
		plugin.commands["reveal-in-doc-nav"].checkCallback(false);
		await settled();
		assert.equal(shown(app), "Buch");
		app.workspace.active = null;
		assert.equal(plugin.commands["reveal-in-doc-nav"].checkCallback(true), false);
	});
});

describe("next to Homelab Views", () => {
	test("only one of the plugins shows the navigation, and it changes over without a restart", async () => {
		const app = new App(NOTES);
		const other = (app.plugins.plugins["axlc-homelab-views"] = { on: true, docNavActive: () => other.on });
		const { plugin, panels, panel } = await open(undefined, { app });
		assert.equal(plugin.docNavActive(), false);
		assert.deepEqual(panels(), []);
		assert.equal(plugin.commands["open-doc-nav"].checkCallback(true), false);
		assert.equal(plugin.ribbon.style.display, "none");

		other.on = false;
		app.workspace.trigger("axlc-doc-nav:changed");
		assert.equal(plugin.docNavActive(), true);
		assert.equal(plugin.ribbon.style.display, "");
		plugin.commands["open-doc-nav"].checkCallback(false);
		await settled();
		assert.deepEqual(panels(), ["Akte", "Buch"]);

		other.on = true;
		app.workspace.trigger("axlc-doc-nav:changed");
		assert.match(panel("Akte").textContent, /zeigt gerade Homelab Views/);
		button(panel("Akte"), "Homelab Views öffnen").fire("click");
		assert.deepEqual([app.asked, app.workspace.leaves.length], [["axlc-homelab-views:open-doc-nav"], 1]);
	});

	test("switching the plugin off hands the navigation over", async () => {
		const { app, plugin } = await open();
		const seen = [];
		app.workspace.on("axlc-doc-nav:changed", () => void seen.push(plugin.docNavActive()));
		plugin.onunload();
		assert.deepEqual(seen, [false]);
	});

	test("switched off in the settings", async () => {
		const { plugin, panels } = await open(NOTES, { data: { docNav: false } });
		assert.equal(plugin.docNavActive(), false);
		assert.deepEqual(panels(), []);

		const on = await open();
		on.plugin.settings.docNav = false;
		await on.plugin.saveSettings();
		assert.match(on.panel("Akte").textContent, /ausgeschaltet/);
		button(on.panel("Akte"), "Einstellungen öffnen").fire("click");
		assert.deepEqual(on.app.asked, ["settings", "axlc-work-cards"]);
	});
});
