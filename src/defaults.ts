/** Plugin settings (stored in data.json). */
export interface WorkCardsSettings {
	/** Copy button in the head of excerpts (per block: `kopieren: nein`). */
	copyButton: boolean;
	/** Collapse excerpts after this many lines, 0 = never (per block: `zeilen: n`). */
	collapseLines: number;
	/** Code block name the insert command writes. */
	excerptBlock: "auszug" | "excerpt";
}

export const DEFAULT_SETTINGS: WorkCardsSettings = {
	copyButton: true,
	collapseLines: 0,
	excerptBlock: "auszug",
};
