import type { CardState, RenderEnv } from "../core/env";
import type { WorkCardsSettings } from "../defaults";
import { parseExcerpt } from "./excerpt/model";
import { renderExcerpt } from "./excerpt/render";
import { parseSchema } from "./schema/model";
import { renderSchema } from "./schema/render";
import { parseRule } from "./rule/model";
import { renderRule } from "./rule/render";
import { parseColors } from "./colors/model";
import { renderColors } from "./colors/render";
import { parseTree } from "./tree/model";
import { renderTree } from "./tree/render";
import { parseTemplates } from "./templates/model";
import { renderTemplates } from "./templates/render";
import { parseFlow } from "./flow/model";
import { renderFlow } from "./flow/render";
import { parsePage } from "./page/model";
import { renderPage } from "./page/render";
import { parseType } from "./type/model";
import { renderType } from "./type/render";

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

export const schemaCard: CardType = {
	id: "schema",
	name: "Schema",
	blocks: ["schema", "naming"],
	render(source, container, env, _state, settings) {
		renderSchema(container, parseSchema(source, { copy: settings.copyButton }), env);
	},
};

export const ruleCard: CardType = {
	id: "rule",
	name: "Regel",
	blocks: ["regel", "rule"],
	render(source, container, env, state, settings) {
		renderRule(container, parseRule(source, { copy: settings.copyButton }), env, state);
	},
};

export const colorsCard: CardType = {
	id: "colors",
	name: "Farben",
	blocks: ["farben", "colors"],
	render(source, container, env, _state, settings) {
		renderColors(container, parseColors(source, { copy: settings.copyButton }), env);
	},
};

export const treeCard: CardType = {
	id: "tree",
	name: "Ordner",
	blocks: ["ordner", "tree"],
	render(source, container, env, state, settings) {
		renderTree(container, parseTree(source, { copy: settings.copyButton }), env, state);
	},
};

export const templatesCard: CardType = {
	id: "templates",
	name: "Vorlagen",
	blocks: ["vorlagen", "templates"],
	render(source, container, env, state) {
		renderTemplates(container, parseTemplates(source), env, state);
	},
};

export const flowCard: CardType = {
	id: "flow",
	name: "Ablauf",
	blocks: ["ablauf", "flow"],
	render(source, container, env, _state, settings) {
		renderFlow(container, parseFlow(source, { copy: settings.copyButton }), env);
	},
};

export const pageCard: CardType = {
	id: "page",
	name: "Seite",
	blocks: ["seite", "page"],
	render(source, container, env) {
		renderPage(container, parsePage(source), env);
	},
};

export const typeCard: CardType = {
	id: "type",
	name: "Schrift",
	blocks: ["schrift", "type"],
	render(source, container, env) {
		renderType(container, parseType(source), env);
	},
};

/** All cards of the plugin. New cards are added here. */
export const CARDS: CardType[] = [excerptCard, schemaCard, ruleCard, colorsCard, treeCard, templatesCard, flowCard, pageCard, typeCard];
