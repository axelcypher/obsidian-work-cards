// A page without a browser: elements with text, attributes, classes and events, enough to run the
// card and navigation renderers. Text only ever becomes text; anything that would parse HTML fails.
class Text {
	constructor(data) {
		this.textContent = String(data);
	}
}

const attrName = (key) => `data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

export class Element {
	constructor(tag) {
		this.tag = tag;
		this.ownerDocument = document;
		this.parentNode = null;
		this.childNodes = [];
		this.attrs = {};
		this.listeners = [];
		this.classes = new Set();
		this.classList = {
			add: (name) => void this.classes.add(name),
			remove: (name) => void this.classes.delete(name),
			contains: (name) => this.classes.has(name),
			toggle: (name, on) => void (on ? this.classes.add(name) : this.classes.delete(name)),
		};
		this.style = { setProperty: (name, value) => void (this.style[name] = value) };
		this.dataset = new Proxy(this.attrs, {
			get: (attrs, key) => attrs[attrName(key)],
			set: (attrs, key, value) => ((attrs[attrName(key)] = String(value)), true),
		});
	}
	set className(names) {
		this.classes = new Set(names.split(/\s+/).filter(Boolean));
	}
	setAttribute(name, value) {
		this.attrs[name] = String(value);
		if (name === "class") this.className = value;
	}
	getAttribute(name) {
		return this.attrs[name] ?? null;
	}
	appendChild(node) {
		node.parentNode = this;
		this.childNodes.push(node);
		return node;
	}
	removeChild(node) {
		this.childNodes = this.childNodes.filter((n) => n !== node);
		node.parentNode = null;
		if (node instanceof Element && node.all().includes(document.activeElement)) document.activeElement = null;
	}
	replaceChildren() {
		this.childNodes = [];
	}
	get firstChild() {
		return this.childNodes[0] ?? null;
	}
	get children() {
		return this.childNodes.filter((n) => n instanceof Element);
	}
	get childElementCount() {
		return this.children.length;
	}
	get textContent() {
		return this.childNodes.map((n) => n.textContent).join("");
	}
	set textContent(text) {
		this.childNodes = text === "" ? [] : [new Text(text)];
	}
	set innerHTML(_html) {
		throw new Error("innerHTML is not allowed");
	}
	insertAdjacentHTML() {
		throw new Error("insertAdjacentHTML is not allowed");
	}

	/** This element and all below it, in the order of the page. */
	all(found = []) {
		found.push(this);
		for (const c of this.children) c.all(found);
		return found;
	}
	/** Tag, classes, attributes and :not(.class), also below another element (".a .b"); anything else is an error. */
	matches(selector) {
		const above = selector.trim().split(/\s+/);
		const own = above.pop();
		const parts = own.match(/:not\(\.[\w-]+\)|\.[\w-]+|\[[\w-]+\]|^\w+/g) ?? [];
		if (parts.join("") !== own) throw new Error(`the stand-in does not know the selector ${selector}`);
		const fits = parts.every((part) => {
			if (part.startsWith(":not")) return !this.classes.has(part.slice(6, -1));
			if (part.startsWith(".")) return this.classes.has(part.slice(1));
			if (part.startsWith("[")) return part.slice(1, -1) in this.attrs;
			return this.tag === part;
		});
		return fits && (!above.length || !!this.parentNode?.closest(above.join(" ")));
	}
	querySelectorAll(selector) {
		return this.all().filter((e) => e !== this && e.matches(selector));
	}
	querySelector(selector) {
		return this.querySelectorAll(selector)[0] ?? null;
	}
	closest(selector) {
		return this.matches(selector) ? this : (this.parentNode?.closest(selector) ?? null);
	}

	addEventListener(type, run) {
		this.listeners.push({ type, run });
	}
	dispatchEvent(event) {
		this.fire(event.type, event);
	}
	/** What the user does here, handed up the page until a listener stops it. */
	fire(type, details = {}) {
		let stopped = false;
		const event = { button: 0, preventDefault() {}, stopPropagation: () => void (stopped = true), ...details, type, target: this };
		for (let e = this; e && !stopped; e = e.parentNode) for (const l of e.listeners) if (l.type === type) l.run(event);
	}
	focus() {
		document.activeElement = this;
	}
	setSelectionRange(start, end) {
		Object.assign(this, { selectionStart: start, selectionEnd: end });
	}
	scrollIntoView() {
		document.scrolledTo = this;
	}
	get isConnected() {
		return false;
	}

	// Obsidian's own additions to every element.
	addClass(name) {
		this.classes.add(name);
	}
	empty() {
		this.childNodes = [];
	}
}

export const document = {
	activeElement: null,
	scrolledTo: null,
	createElement: (tag) => new Element(tag),
	createElementNS: (_ns, tag) => new Element(tag),
	createTextNode: (text) => new Text(text),
};
