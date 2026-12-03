/**
 * What a card renderer needs from its host. Obsidian provides it in main.ts,
 * the test harness provides a plain-browser version; the renderers stay free
 * of Obsidian imports.
 */
export interface RenderEnv {
	/** Puts a Lucide icon (Obsidian's setIcon names) into the element. */
	icon(parent: HTMLElement, name: string): void;
	/** Renders block Markdown (paragraphs, lists, links) into the element. */
	markdown(parent: HTMLElement, source: string): void;
	/** Renders one line of Markdown (links, emphasis) inline into the element. */
	inline(parent: HTMLElement, source: string): void;
	/** Copies text to the clipboard. */
	copy(text: string): Promise<void>;
}

/** Per-block state that survives re-renders (settings changes). */
export interface CardState {
	expanded?: boolean;
	/** Open/closed folders and similar toggles, by key. */
	open?: Record<string, boolean>;
	/** Active filters, by group (e.g. status → "fertig"). */
	filter?: Record<string, string>;
}
