// In-memory Obsidian for the tests that run the whole plugin: notes as plain strings, side panels in
// a list. Only what src/main.ts, src/settings.ts and src/nav/view.ts use.
import { Element, document } from "./dom.mjs";
export { Element, document };

const folderOf = (path) => path.split("/").slice(0, -1).join("/");

class Events {
	handlers = [];
	on(name, run) {
		this.handlers.push({ name, run });
	}
	trigger(name, ...args) {
		for (const h of this.handlers) if (h.name === name) h.run(...args);
	}
}

export class TFolder {
	constructor(path) {
		this.path = path;
	}
}

export class TFile {
	constructor(path) {
		this.path = path;
	}
	get name() {
		return this.path.split("/").pop();
	}
}

class Vault extends Events {
	/** Every note whose text was read, in order (private ones must never show up here). */
	reads = [];
	/** Notes the disk does not hand out. */
	broken = new Set();
	constructor(notes) {
		super();
		this.text = new Map(Object.entries(notes));
		this.files = [...this.text.keys()].map((path) => new TFile(path));
	}
	getMarkdownFiles() {
		return [...this.files];
	}
	getAbstractFileByPath(path) {
		return this.files.find((f) => f.path === path) ?? null;
	}
	async cachedRead(file) {
		this.reads.push(file.path);
		if (this.broken.has(file.path)) throw new Error(`EIO: ${file.path}`);
		return this.text.get(file.path);
	}

	// What the user does in the file explorer or an editor, with the event Obsidian sends.
	write(path, text) {
		const old = this.getAbstractFileByPath(path);
		this.text.set(path, text);
		if (!old) this.files.push(new TFile(path));
		this.trigger(old ? "modify" : "create", this.getAbstractFileByPath(path));
	}
	delete(path) {
		const file = this.getAbstractFileByPath(path);
		this.files = this.files.filter((f) => f !== file);
		this.trigger("delete", file);
	}
	rename(path, to) {
		const file = this.getAbstractFileByPath(path);
		this.text.set(to, this.text.get(path));
		file.path = to;
		this.trigger("rename", file, path);
	}
	renameFolder(path, to) {
		for (const f of this.files)
			if (f.path.startsWith(`${path}/`)) {
				const moved = to + f.path.slice(path.length);
				this.text.set(moved, this.text.get(f.path));
				f.path = moved;
			}
		this.trigger("rename", new TFolder(to), path);
	}
}

/** One tab of the side bar; like Obsidian it keeps its view while the type stays the same. */
export class WorkspaceLeaf {
	view = null;
	type = "empty";
	state = {};
	constructor(app) {
		this.app = app;
	}
	getViewState() {
		return { type: this.type, state: this.view?.getState?.() ?? this.state };
	}
	async setViewState({ type, state }) {
		this.state = state ?? {};
		if (type !== this.type) {
			await this.view?.onClose?.();
			this.type = type;
			this.view = this.app.workspace.viewTypes[type]?.(this) ?? null;
			await this.view?.onOpen();
		}
		if (state) await this.view?.setState(state, {});
	}
	detach() {
		this.app.workspace.leaves = this.app.workspace.leaves.filter((l) => l !== this);
		void this.view?.onClose?.();
	}
	async openFile(file, state) {
		this.app.workspace.edited.push([file.path, state?.eState.line]);
	}
}

class Workspace extends Events {
	leaves = [];
	viewTypes = {};
	active = null;
	/** Links the plugin opened, as `[target, note it stands in, new tab]`. */
	opened = [];
	/** Files the plugin opened for editing, as `[path, line]`. */
	edited = [];
	constructor(app) {
		super();
		this.app = app;
	}
	onLayoutReady(run) {
		this.started = run();
	}
	getActiveFile() {
		return this.active;
	}
	/** The user opens a note. */
	show(path) {
		this.active = this.app.vault.getAbstractFileByPath(path);
		this.trigger("file-open", this.active);
	}
	iterateAllLeaves(run) {
		this.leaves.forEach(run);
	}
	getLeavesOfType(type) {
		return this.leaves.filter((l) => l.type === type);
	}
	getLeftLeaf() {
		const leaf = new WorkspaceLeaf(this.app);
		this.leaves.push(leaf);
		return leaf;
	}
	getLeaf() {
		return new WorkspaceLeaf(this.app);
	}
	async revealLeaf(leaf) {
		for (const l of this.leaves) l.shown = l === leaf;
	}
	openLinkText(...link) {
		this.opened.push(link);
	}
	requestSaveLayout() {}
}

export class App {
	plugins = { plugins: {} };
	/** Commands of other plugins and settings pages the plugin asked for. */
	asked = [];
	commands = { executeCommandById: (id) => void this.asked.push(id) };
	setting = { open: () => void this.asked.push("settings"), openTabById: (id) => void this.asked.push(id) };
	/** What Obsidian keeps per vault and device. */
	storage = new Map();
	loadLocalStorage(key) { return this.storage.get(key) ?? null; }
	saveLocalStorage(key, data) { this.storage.set(key, data); }
	constructor(notes = {}) {
		this.vault = new Vault(notes);
		this.workspace = new Workspace(this);
		this.metadataCache = Object.assign(new Events(), {
			getFirstLinkpathDest: (link) => this.vault.files.find((f) => [f.path, f.name].some((n) => n === link || n === `${link}.md`)) ?? null,
		});
	}
}

export class Component {
	registerEvent() {}
	registerDomEvent(el, type, run) {
		el.addEventListener(type, run);
	}
}

export class Plugin extends Component {
	commands = {};
	blocks = {};
	constructor(app, manifest, data = null) {
		super();
		Object.assign(this, { app, manifest, data });
	}
	addCommand(command) {
		this.commands[command.id] = command;
	}
	registerMarkdownCodeBlockProcessor(name, draw) {
		this.blocks[name] = draw;
	}
	registerView(type, make) {
		this.app.workspace.viewTypes[type] = make;
	}
	addRibbonIcon() {
		return (this.ribbon = new Element("div"));
	}
	addSettingTab(tab) {
		this.settingTab = tab;
	}
	registerHoverLinkSource() {}
	async loadData() {
		return this.data;
	}
	async saveData(data) {
		this.data = structuredClone(data);
	}
}

export class MarkdownRenderChild extends Component {
	constructor(containerEl) {
		super();
		this.containerEl = containerEl;
	}
}
/** Obsidian's Markdown renderer, as far as it matters here: the text arrives. */
export const MarkdownRenderer = {
	render(_app, markdown, target) {
		target.appendChild(document.createTextNode(markdown));
	},
};

export class ItemView extends Component {
	constructor(leaf) {
		super();
		this.leaf = leaf;
		this.app = leaf.app;
		this.containerEl = new Element("div");
		this.contentEl = this.containerEl.appendChild(new Element("div"));
		this.containerEl.isShown = () => leaf.shown;
	}
	getState() {
		return {};
	}
	async setState() {}
}

export class PluginSettingTab {
	containerEl = new Element("div");
}
/** A row of the settings page; its input is the only thing the tests work. */
export class Setting {
	static rows = {};
	setName(name) {
		Setting.rows[name] = this;
		return this;
	}
	setDesc() {
		return this;
	}
	setHeading() {
		return this;
	}
	#input(fill) {
		const input = {
			setValue: (value) => ((this.value = value), input),
			onChange: (run) => ((this.change = run), input),
			setPlaceholder: () => input,
			addOption: () => input,
		};
		fill(input);
		return this;
	}
	addToggle = this.#input;
	addText = this.#input;
	addDropdown = this.#input;
}

export class MarkdownView {}
export class Menu {
	showAtMouseEvent() {
		this.shown = true;
	}
}
export const Keymap = { isModEvent: (e) => !!e.ctrlKey };
export const setIcon = (parent) => void parent.appendChild(document.createElement("svg"));
/** Several calls in a row run once, a moment later. */
export const debounce = (run) => {
	let waiting = false;
	return () => {
		if (waiting) return;
		waiting = true;
		setImmediate(() => {
			waiting = false;
			run();
		});
	};
};
