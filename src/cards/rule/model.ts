/**
 * Rule card (`regel` / `rule` code block): one decision of a style guide with
 * status, date, source, open points and an optional right/wrong pair.
 */
import { CardColor, COLOR_NAMES } from "../../core/colors";
import { OptionReader, OptionSpec } from "../../core/options";
import { parseHeader, splitSource, trimBlankLines } from "../../core/source";
import { STATUS, StatusId, statusChoices } from "../../core/status";
import { formatDate } from "../../core/text";

export type RuleView = "card" | "line";
export type PairFormat = "mono" | "text";

export interface RuleOptions {
	title?: string;
	status: StatusId;
	since?: string;
	source?: string;
	open: string[];
	right: string[];
	wrong: string[];
	replaces?: string;
	refs: string[];
	format: PairFormat;
	view: RuleView;
	color: CardColor;
	copy: boolean;
}

export interface Rule {
	opts: RuleOptions;
	problems: string[];
	body: string;
	plain: string;
}

export const RULE_OPTIONS: OptionSpec = {
	title: ["titel", "title", "regel"],
	status: ["status"],
	since: ["seit", "since", "datum", "date"],
	source: ["quelle", "source"],
	open: ["offen", "open", "frage"],
	right: ["richtig", "right", "korrekt", "gut"],
	wrong: ["falsch", "wrong", "schlecht"],
	replaces: ["ersetzt", "replaces", "vorher"],
	refs: ["bezug", "siehe", "refs", "see"],
	format: ["format"],
	view: ["ansicht", "view"],
	color: ["farbe", "color", "colour"],
	copy: ["kopieren", "copy"],
};

export const RULE_STATUS: StatusId[] = ["festgelegt", "offen", "pruefen", "erhoben", "empfehlung", "veraltet"];
const VIEWS: Record<string, RuleView> = { karte: "card", card: "card", voll: "card", zeile: "line", line: "line", kompakt: "line", compact: "line" };
const FORMATS: Record<string, PairFormat> = { mono: "mono", code: "mono", festbreite: "mono", text: "text", normal: "text" };

export function parseRule(source: string, defaults: { copy: boolean }): Rule {
	const split = splitSource(source, OptionReader.knows(RULE_OPTIONS));
	const header = parseHeader(split.header);
	const r = new OptionReader(header.entries, RULE_OPTIONS, ["open", "right", "wrong", "refs"]);
	const status = r.choice("status", statusChoices(RULE_STATUS), "festgelegt", RULE_STATUS.map((s) => STATUS[s].label));
	const opts: RuleOptions = {
		title: r.text("title"),
		status,
		since: formatDate(r.text("since")),
		source: r.text("source"),
		open: r.list("open"),
		right: r.list("right"),
		wrong: r.list("wrong"),
		replaces: r.text("replaces"),
		refs: r.list("refs"),
		format: r.choice("format", FORMATS, "mono", ["mono", "text"]),
		view: r.choice("view", VIEWS, "card", ["karte", "zeile"]),
		color: r.choice("color", COLOR_NAMES, STATUS[status].color),
		copy: r.flag("copy", defaults.copy),
	};
	const body = trimBlankLines(split.body);
	const plain = [opts.title, body].filter(Boolean).join("\n\n");
	return { opts, problems: [...header.problems, ...r.problems], body, plain };
}
