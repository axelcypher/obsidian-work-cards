/**
 * Status values shared by the cards (`status:` option). Every card accepts its
 * own subset; the label is always shown as text, never as colour alone.
 */
import type { CardColor } from "./colors";

export type StatusId =
	| "gueltig" | "veraltet" | "entwurf" | "richtig" | "falsch" | "bestaetigen" | "gemessen"
	| "festgelegt" | "offen" | "pruefen" | "erhoben" | "empfehlung";

export interface StatusInfo {
	/** Text of the badge. */
	label: string;
	/** Longer explanation (shown next to the badge or as its tooltip). */
	hint?: string;
	color: CardColor;
	icon: string;
	/** Dim the card (and strike through what it defines). */
	muted?: boolean;
}

export const STATUS: Record<StatusId, StatusInfo> = {
	gueltig: { label: "gültig", color: "green", icon: "check" },
	veraltet: { label: "veraltet", hint: "nicht mehr verwenden", color: "gray", icon: "archive", muted: true },
	entwurf: { label: "Entwurf", hint: "noch nicht festgelegt", color: "yellow", icon: "pencil" },
	richtig: { label: "richtig", color: "green", icon: "check" },
	falsch: { label: "falsch", hint: "nicht zulässig", color: "red", icon: "x" },
	bestaetigen: { label: "zu bestätigen", hint: "noch nicht bestätigt", color: "orange", icon: "help-circle" },
	gemessen: { label: "gemessen", hint: "gemessen, nicht festgelegt", color: "blue", icon: "ruler" },
	festgelegt: { label: "festgelegt", color: "green", icon: "check" },
	offen: { label: "offen", hint: "Klärung nötig", color: "yellow", icon: "help-circle" },
	pruefen: { label: "zu prüfen", color: "orange", icon: "search" },
	erhoben: { label: "erhoben", hint: "aus dem Bestand erhoben, zu bestätigen", color: "blue", icon: "clipboard-list" },
	empfehlung: { label: "Empfehlung", hint: "Empfehlung, nicht bestätigt", color: "purple", icon: "lightbulb" },
};

/** Every accepted spelling → status. */
const SPELLINGS: Record<string, StatusId> = {
	"gültig": "gueltig", gueltig: "gueltig", gilt: "gueltig", valid: "gueltig", aktuell: "gueltig",
	veraltet: "veraltet", alt: "veraltet", obsolete: "veraltet", deprecated: "veraltet",
	entwurf: "entwurf", draft: "entwurf",
	richtig: "richtig", korrekt: "richtig", right: "richtig", correct: "richtig", ja: "richtig",
	falsch: "falsch", wrong: "falsch", "unzulässig": "falsch", "nicht zulässig": "falsch",
	"zu bestätigen": "bestaetigen", "zu bestaetigen": "bestaetigen", bestätigen: "bestaetigen", unbestätigt: "bestaetigen",
	gemessen: "gemessen", measured: "gemessen",
	festgelegt: "festgelegt", fest: "festgelegt", beschlossen: "festgelegt", decided: "festgelegt",
	offen: "offen", open: "offen",
	"zu prüfen": "pruefen", "zu pruefen": "pruefen", prüfen: "pruefen", pruefen: "pruefen", check: "pruefen",
	erhoben: "erhoben", bestand: "erhoben",
	empfehlung: "empfehlung", empfohlen: "empfehlung", recommendation: "empfehlung",
};

/** The spelling map for `OptionReader.choice`, limited to the statuses a card accepts. */
export function statusChoices(allowed: StatusId[]): Record<string, StatusId> {
	const out: Record<string, StatusId> = {};
	for (const [k, v] of Object.entries(SPELLINGS)) if (allowed.includes(v)) out[k] = v;
	for (const id of allowed) out[STATUS[id].label.toLowerCase()] = id;
	return out;
}
