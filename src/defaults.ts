/** Plugin settings (stored in data.json). */
export interface WorkCardsSettings {
	/** Copy button in the head of excerpts (per block: `kopieren: nein`). */
	copyButton: boolean;
	/** Collapse excerpts after this many lines, 0 = never (per block: `zeilen: n`). */
	collapseLines: number;
	/** Code block name the insert command writes. */
	excerptBlock: "auszug" | "excerpt";
	/** Doku-Navigation in the side panel (every _nav.md is a set). */
	docNav: boolean;
	/** The navigation switches to the set of the open note. */
	docNavFollow: boolean;
	/** The panel was put into the left sidebar once (not again after the user closed it). */
	docNavPlaced: boolean;
}

export const DEFAULT_SETTINGS: WorkCardsSettings = {
	copyButton: true,
	collapseLines: 0,
	excerptBlock: "auszug",
	docNav: true,
	docNavFollow: true,
	docNavPlaced: false,
};
