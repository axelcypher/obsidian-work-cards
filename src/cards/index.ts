import type { CardState, RenderEnv } from "../core/env";
import type { WorkCardsSettings } from "../defaults";
import { parseExcerpt } from "./excerpt/model";
import { renderExcerpt } from "./excerpt/render";

/** One card type: the code block names it answers to and how it renders. */
export interface CardType {
	id: string;
	/** German name for the UI. */
	name: string;
	/** Code block languages, e.g. ```auszug. */
	blocks: string[];
	render(source: string, container: HTMLElement, env: RenderEnv, state: CardState, settings: WorkCardsSettings): void;
}

export const excerptCard: CardType = {
	id: "excerpt",
	name: "Textauszug",
	blocks: ["auszug", "excerpt"],
	render(source, container, env, state, settings) {
		const x = parseExcerpt(source, { copy: settings.copyButton, lines: settings.collapseLines });
		renderExcerpt(container, x, env, state);
	},
};

/** All cards of the plugin. New cards are added here. */
export const CARDS: CardType[] = [excerptCard];
