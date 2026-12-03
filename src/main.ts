import { Editor, Keymap, MarkdownRenderChild, MarkdownRenderer, Menu, Plugin, setIcon } from "obsidian";
import { CARDS, CardType } from "./cards";
import { clear, el } from "./core/dom";
import type { CardState, RenderEnv } from "./core/env";
import { DEFAULT_SETTINGS, WorkCardsSettings } from "./defaults";
import { convertedOpening, excerptTemplate, fenceAt, isExcerptFence, wrapExcerpt } from "./editor/fences";
import { WorkCardsSettingTab } from "./settings";

const HOVER_SOURCE = "axlc-work-cards";

/** Newer Lucide names in older Obsidian versions and vice versa. */
const ICON_FALLBACK: Record<string, string> = {
	"alert-triangle": "triangle-alert",
	"text-quote": "quote",
	"scroll-text": "scroll",
	"sticky-note": "file-text",
	"message-square": "message-circle",
};

export default class WorkCardsPlugin extends Plugin {
	settings!: WorkCardsSettings;
	private blocks = new Set<CardBlock>();

	async onload() {
		await this.loadSettings();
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

		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu: Menu, editor: Editor) => {
				if (editor.somethingSelected())
					menu.addItem((i) => i.setTitle("Als Textauszug einpacken").setIcon("text-quote").setSection("insert").onClick(() => this.insertExcerpt(editor)));
				else if (this.convertableFence(editor))
					menu.addItem((i) => i.setTitle("In Textauszug umwandeln").setIcon("text-quote").setSection("insert").onClick(() => this.convertCodeBlock(editor)));
			}),
		);
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
		for (const b of this.blocks) b.render();
	}

	track(block: CardBlock, on: boolean) {
		if (on) this.blocks.add(block);
		else this.blocks.delete(block);
	}

	private insertExcerpt(editor: Editor) {
		const block = this.settings.excerptBlock;
		if (editor.somethingSelected()) {
			editor.replaceSelection(wrapExcerpt(editor.getSelection(), block));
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
