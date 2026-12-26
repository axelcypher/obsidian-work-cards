/** Named accent colours shared by all cards (`farbe:` option), from Obsidian's theme variables. */

export type CardColor = "accent" | "gray" | "blue" | "green" | "yellow" | "orange" | "red" | "purple" | "pink" | "cyan";

export const COLOR_NAMES: Record<string, CardColor> = {
	akzent: "accent", accent: "accent",
	grau: "gray", gray: "gray", grey: "gray",
	blau: "blue", blue: "blue",
	"grün": "green", gruen: "green", green: "green",
	gelb: "yellow", yellow: "yellow",
	orange: "orange",
	rot: "red", red: "red",
	lila: "purple", violett: "purple", purple: "purple",
	pink: "pink", rosa: "pink",
	cyan: "cyan", "türkis": "cyan", tuerkis: "cyan",
};

/** CSS colour of each accent (follows the light and dark theme). */
export const COLOR_VARS: Record<CardColor, string> = {
	accent: "var(--color-accent)",
	gray: "var(--color-base-50)",
	blue: "var(--color-blue)",
	green: "var(--color-green)",
	yellow: "var(--color-yellow)",
	orange: "var(--color-orange)",
	red: "var(--color-red)",
	purple: "var(--color-purple)",
	pink: "var(--color-pink)",
	cyan: "var(--color-cyan)",
};

/**
 * Colours for placeholders (`<NAME>`) in the order of their first appearance:
 * the first placeholder of a card gets colour 1, and so on. Chosen so that
 * neighbours differ clearly in hue; repeats after eight.
 */
export const PLACEHOLDER_PALETTE: CardColor[] = ["blue", "orange", "green", "purple", "cyan", "pink", "yellow", "red"];

export function paletteColor(index: number): CardColor {
	return PLACEHOLDER_PALETTE[((index % PLACEHOLDER_PALETTE.length) + PLACEHOLDER_PALETTE.length) % PLACEHOLDER_PALETTE.length];
}
