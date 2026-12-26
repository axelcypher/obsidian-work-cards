import { Editor, Keymap, MarkdownRenderChild, MarkdownRenderer, Menu, Plugin, setIcon } from "obsidian";
import { CARDS, CardType } from "./cards";
import { clear, el } from "./core/dom";
import type { CardState, RenderEnv } from "./core/env";
import { DEFAULT_SETTINGS, WorkCardsSettings } from "./defaults";
import { CARD_TEMPLATES, convertedOpening, excerptTemplate, fenceAt, isExcerptFence, listAt, onOwnLines, schemaFromFence, schemaTemplate, treeFromList, wrapExcerpt } from "./editor/fences";
import { WorkCardsSettingTab } from "./settings";
import { DocNav } from "./nav/view";

const HOVER_SOURCE = "axlc-work-cards";

/** Newer Lucide names in older Obsidian versions and vice versa. */
const ICON_FALLBACK: Record<string, string> = {
	"alert-triangle": "triangle-alert",
	"text-quote": "quote",
	"scroll-text": "scroll",
	"sticky-note": "file-text",
	"message-square": "message-circle",
	"help-circle": "circle-help",
	"check-circle": "circle-check",
	"x-circle": "circle-x",
	"git-branch": "git-fork",
	"list-ordered": "list",
	"layout-template": "layout",
	scaling: "maximize-2",
};

export default class WorkCardsPlugin extends Plugin {
	settings!: WorkCardsSettings;
	private blocks = new Set<CardBlock>();
	docNav!: DocNav;

	async onload() {
		await this.loadSettings();
		this.docNav = new DocNav(this, {
			viewType: "axlc-work-cards-doc-nav",
			prefix: "wc",
			hoverSource: HOVER_SOURCE,
			enabled: () => this.settings.docNav,
			follow: () => this.settings.docNavFollow,
			isPrivate: (path) => path.split("/").some((seg) => seg === "_privat" || seg === "_private"),
			placed: () => this.settings.docNavPlaced,
			markPlaced: async () => {
				this.settings.docNavPlaced = true;
				await this.saveData(this.settings);
			},
			openSettings: () => {
				const setting = (this.app as unknown as { setting?: { open(): void; openTabById(id: string): void } }).setting;
				setting?.open();
				setting?.openTabById(this.manifest.id);
			},
		});
		this.docNav.load();
		this.addSettingTab(new WorkCardsSettingTab(this.app, this));
		this.registerHoverLinkSource(HOVER_SOURCE, { display: "Work Cards", defaultMod: true });

		for (const card of CARDS)
			for (const block of card.blocks)
				this.registerMarkdownCodeBlockProcessor(block, (source, container, ctx) => {
					ctx.addChild(new CardBlock(this, container, card, source, ctx.sourcePath));
				});

		this.addCommand({
			id: "insert-excerpt",
			name: "Textauszug einfügen (Auswahl einpacken)",
			icon: "text-quote",
			editorCallback: (editor) => this.insertExcerpt(editor),
		});
		this.addCommand({
			id: "convert-code-block",
			name: "Codeblock unter dem Cursor in Textauszug umwandeln",
			icon: "text-quote",
			editorCheckCallback: (checking, editor) => {
				const ok = this.convertableFence(editor) !== null;
				if (ok && !checking) this.convertCodeBlock(editor);
				return ok;
			},
		});

		this.addCommand({
			id: "insert-schema",
			name: "Schema-Karte einfügen",
			icon: "brackets",
			editorCallback: (editor) => {
				const sel = editor.somethingSelected() ? editor.getSelection() : "";
				const t = schemaTemplate(sel);
				if (sel) {
					const target = this.replaceSelection(editor, t.text) + t.cursorLine;
					editor.setCursor({ line: target, ch: editor.getLine(target)?.length ?? 0 });
				} else this.insertBlock(editor, t);
			},
		});
		this.addCommand({
			id: "convert-schema",
			name: "Codeblock unter dem Cursor in Schema-Karte umwandeln",
			icon: "brackets",
			editorCheckCallback: (checking, editor) => {
				const lines = editor.getValue().split("\n");
				const f = fenceAt(lines, editor.getCursor().line);
				const ok = !!f && !["schema", "naming"].includes(f.info.split(/\s+/)[0].toLowerCase());
				if (ok && !checking && f) {
					editor.replaceRange(schemaFromFence(lines, f).join("\n"), { line: f.start, ch: 0 }, { line: f.end, ch: lines[f.end].length });
				}
				return ok;
			},
		});
		this.addCommand({ id: "insert-rule", name: "Regel-Karte einfügen", icon: "gavel", editorCallback: (editor) => this.insertBlock(editor, CARD_TEMPLATES.regel) });
		this.addCommand({ id: "insert-colors", name: "Farben-Karte einfügen", icon: "palette", editorCallback: (editor) => this.insertBlock(editor, CARD_TEMPLATES.farben) });
		this.addCommand({ id: "insert-tree", name: "Ordner-Karte einfügen", icon: "folder-tree", editorCallback: (editor) => this.insertBlock(editor, CARD_TEMPLATES.ordner) });
		this.addCommand({
			id: "convert-tree",
			name: "Codeblock bzw. Liste unter dem Cursor in Ordner-Karte umwandeln",
			icon: "folder-tree",
			editorCheckCallback: (checking, editor) => {
				const lines = editor.getValue().split("\n");
				const at = editor.getCursor().line;
				const f = fenceAt(lines, at);
				const lang = f?.info.split(/\s+/)[0].toLowerCase();
				const list = f ? null : listAt(lines, at);
				const ok = (!!f && lang !== "ordner" && lang !== "tree") || !!list;
				if (ok && !checking) {
					if (f) editor.replaceRange(`${f.indent}${f.marker}ordner`, { line: f.start, ch: 0 }, { line: f.start, ch: lines[f.start].length });
					else if (list) editor.replaceRange(treeFromList(lines, list).join("\n"), { line: list.start, ch: 0 }, { line: list.end, ch: lines[list.end].length });
				}
				return ok;
			},
		});
		this.addCommand({ id: "insert-templates", name: "Vorlagen-Karte einfügen", icon: "layout-template", editorCallback: (editor) => this.insertBlock(editor, CARD_TEMPLATES.vorlagen) });
		this.addCommand({ id: "insert-flow", name: "Ablauf-Karte einfügen", icon: "list-ordered", editorCallback: (editor) => this.insertBlock(editor, CARD_TEMPLATES.ablauf) });
		this.addCommand({ id: "insert-page", name: "Seiten-Karte einfügen", icon: "ruler", editorCallback: (editor) => this.insertBlock(editor, CARD_TEMPLATES.seite) });
		this.addCommand({ id: "insert-type", name: "Schrift-Karte einfügen", icon: "type", editorCallback: (editor) => this.insertBlock(editor, CARD_TEMPLATES.schrift) });

		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu: Menu, editor: Editor) => {
				if (editor.somethingSelected())
					menu.addItem((i) => i.setTitle("Als Textauszug einpacken").setIcon("text-quote").setSection("insert").onClick(() => this.insertExcerpt(editor)));
				else if (this.convertableFence(editor))
					menu.addItem((i) => i.setTitle("In Textauszug umwandeln").setIcon("text-quote").setSection("insert").onClick(() => this.convertCodeBlock(editor)));
			}),
		);
	}

	onunload() {
		this.docNav.unload();
	}

	/** Doku-Navigation: true when this plugin shows it (read by other plugins with the module, see src/nav/view.ts). */
	docNavActive(): boolean {
		return this.docNav?.active() ?? false;
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
		for (const b of this.blocks) b.render();
		this.docNav.settingsChanged();
	}

	track(block: CardBlock, on: boolean) {
		if (on) this.blocks.add(block);
		else this.blocks.delete(block);
	}

	private insertExcerpt(editor: Editor) {
		const block = this.settings.excerptBlock;
		if (editor.somethingSelected()) {
			this.replaceSelection(editor, wrapExcerpt(editor.getSelection(), block));
			return;
		}
		const cur = editor.getCursor();
		const line = editor.getLine(cur.line);
		const t = excerptTemplate(block);
		if (line.trim()) {
			editor.replaceRange(`\n${t.text}`, { line: cur.line, ch: line.length });
			editor.setCursor({ line: cur.line + 1 + t.cursorLine, ch: 0 });
		} else {
			editor.replaceRange(t.text, { line: cur.line, ch: 0 }, { line: cur.line, ch: line.length });
			editor.setCursor({ line: cur.line + t.cursorLine, ch: 0 });
		}
	}

	/** Puts a block in place of the selection, on lines of its own; returns the line the block starts in. */
	private replaceSelection(editor: Editor, block: string): number {
		const from = editor.getCursor("from");
		const to = editor.getCursor("to");
		const before = editor.getLine(from.line).slice(0, from.ch);
		// Inside a list item every line of the block needs the indentation, or the block ends with the item.
		if (before && !before.trim()) block = block.split("\n").map((l, i) => (i && l && !l.startsWith(before) ? before + l : l)).join("\n");
		const own = onOwnLines(block, before, editor.getLine(to.line).slice(to.ch));
		editor.replaceSelection(own.text);
		return from.line + own.linesAbove;
	}

	/** Inserts a block at the cursor (on a new line if the current one has text) and moves the cursor into it. */
	private insertBlock(editor: Editor, t: { text: string; cursorLine: number }) {
		const cur = editor.getCursor();
		const line = editor.getLine(cur.line);
		const at = line.trim() ? cur.line + 1 : cur.line;
		if (line.trim()) editor.replaceRange(`\n${t.text}`, { line: cur.line, ch: line.length });
		else editor.replaceRange(t.text, { line: cur.line, ch: 0 }, { line: cur.line, ch: line.length });
		const target = at + t.cursorLine;
		editor.setCursor({ line: target, ch: editor.getLine(target)?.length ?? 0 });
	}

	private convertableFence(editor: Editor) {
		const lines = editor.getValue().split("\n");
		const f = fenceAt(lines, editor.getCursor().line);
		return f && !isExcerptFence(f) ? f : null;
	}

	private convertCodeBlock(editor: Editor) {
		const f = this.convertableFence(editor);
		if (!f) return;
		const old = editor.getLine(f.start);
		editor.replaceRange(convertedOpening(f, this.settings.excerptBlock).join("\n"), { line: f.start, ch: 0 }, { line: f.start, ch: old.length });
	}
}

/** One rendered card code block. */
class CardBlock extends MarkdownRenderChild {
	private state: CardState = {};

	constructor(
		private plugin: WorkCardsPlugin,
		containerEl: HTMLElement,
		private card: CardType,
		private source: string,
		private sourcePath: string,
	) {
		super(containerEl);
	}

	onload() {
		this.plugin.track(this, true);
		this.wireLinks();
		this.render();
	}

	onunload() {
		this.plugin.track(this, false);
	}

	render() {
		const c = this.containerEl;
		clear(c);
		try {
			this.card.render(this.source, c, this.env(), this.state, this.plugin.settings);
		} catch (e) {
			console.error("[Work Cards] rendering failed", e);
			el(c, "div", { cls: "wc-card wc-failed", text: `Darstellung fehlgeschlagen: ${(e as Error).message}` });
		}
	}

	private env(): RenderEnv {
		const { app } = this.plugin;
		const render = (target: HTMLElement, md: string) => void MarkdownRenderer.render(app, md, target, this.sourcePath, this);
		return {
			icon: (parent, name) => {
				setIcon(parent, name);
				if (!parent.firstChild && ICON_FALLBACK[name]) setIcon(parent, ICON_FALLBACK[name]);
			},
			markdown: render,
			inline: (parent, md) => {
				parent.classList.add("wc-inline");
				render(parent, md);
			},
			copy: (text) => navigator.clipboard.writeText(text),
		};
	}

	/** Internal links inside cards (source, Markdown text): open on click, preview on hover. */
	private wireLinks() {
		const c = this.containerEl;
		const target = (e: MouseEvent) => (e.target as HTMLElement | null)?.closest?.("a.internal-link") as HTMLAnchorElement | null;
		this.registerDomEvent(c, "click", (e) => {
			const a = target(e);
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			const href = a.getAttribute("data-href") ?? a.getAttribute("href") ?? "";
			void this.plugin.app.workspace.openLinkText(href, this.sourcePath, Keymap.isModEvent(e));
		});
		this.registerDomEvent(c, "mouseover", (e) => {
			const a = target(e);
			if (!a) return;
			this.plugin.app.workspace.trigger("hover-link", {
				event: e,
				source: HOVER_SOURCE,
				hoverParent: this,
				targetEl: a,
				linktext: a.getAttribute("data-href") ?? a.getAttribute("href") ?? "",
				sourcePath: this.sourcePath,
			});
		});
	}
}
