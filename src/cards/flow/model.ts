/**
 * Process card (`ablauf` / `flow` code block) in two forms:
 * - `typ: schritte` – numbered steps, sub points, notes, yes/no branches;
 * - `typ: rechenweg` – a written calculation (operator, step, intermediate
 *   results) that can recompute example values.
 * Several calculations side by side are separated by `===`.
 */
import { CardColor, COLOR_NAMES } from "../../core/colors";
import { OptionReader, OptionSpec, parseNumber } from "../../core/options";
import { parseHeader, splitBlock } from "../../core/source";
import { STATUS, StatusId, statusChoices } from "../../core/status";
import { formatDate, formatNumber, formatShort, splitCells } from "../../core/text";

export type FlowType = "steps" | "calc";
export type FlowDirection = "vertical" | "horizontal";

export interface Branch {
	label: string;
	text: string;
	/** `weiter`: back to the main line. */
	next: boolean;
}

export interface Step {
	kind: "step" | "decision";
	/** Number of a step (decisions are not numbered). */
	number?: number;
	title: string;
	text?: string;
	points: string[];
	notes: string[];
	branches: Branch[];
	/** `[offen]` / `[zu bestätigen]` at the end. */
	status?: StatusId;
}

export type Operator = "+" | "-" | "*" | "/";

export interface CalcLine {
	op?: Operator;
	label: string;
	/** Name of the intermediate result after this line (`= Name`). */
	result?: string;
	/** Absolute operand (or start value). */
	amount?: number;
	/** Rate in percent of the running total. */
	rate?: number;
	/** The rate was written in the label (`MwSt. 19 %`), not in the value column. */
	rateInLabel?: boolean;
	/** Expected result written in a third column. */
	expected?: number;
	/** Computed: the change of this line and the running total after it. */
	delta?: number;
	total?: number;
	/** Expected result differs from the computed one. */
	mismatch?: boolean;
	final?: boolean;
}

export interface FlowPart {
	title?: string;
	steps: Step[];
	calc: CalcLine[];
}

export interface FlowOptions {
	title?: string;
	type: FlowType;
	direction: FlowDirection;
	example: boolean;
	digits: number;
	status: StatusId;
	source?: string;
	hint?: string;
	since?: string;
	color: CardColor;
	copy: boolean;
}

export interface Flow {
	opts: FlowOptions;
	problems: string[];
	parts: FlowPart[];
	plain: string;
}

export const FLOW_OPTIONS: OptionSpec = {
	title: ["titel", "title"],
	type: ["typ", "type", "art"],
	direction: ["richtung", "direction"],
	example: ["beispiel", "example", "rechnen"],
	digits: ["runden", "round", "stellen"],
	status: ["status"],
	source: ["quelle", "source"],
	hint: ["hinweis", "hint", "note"],
	since: ["seit", "since"],
	color: ["farbe", "color", "colour"],
	copy: ["kopieren", "copy"],
};

const TYPES: Record<string, FlowType> = { schritte: "steps", steps: "steps", ablauf: "steps", prozess: "steps", rechenweg: "calc", rechnung: "calc", calc: "calc", calculation: "calc" };
const DIRECTIONS: Record<string, FlowDirection> = { senkrecht: "vertical", vertikal: "vertical", vertical: "vertical", waagerecht: "horizontal", horizontal: "horizontal", quer: "horizontal" };
const FLOW_STATUS: StatusId[] = ["gueltig", "entwurf", "bestaetigen"];
const STEP_STATUS: Record<string, StatusId> = { offen: "offen", "zu bestätigen": "bestaetigen", "zu bestaetigen": "bestaetigen", "zu prüfen": "pruefen", "zu pruefen": "pruefen", entwurf: "entwurf" };

export function parseFlow(source: string, defaults: { copy: boolean }): Flow {
	const known = OptionReader.knows(FLOW_OPTIONS);
	const block = splitBlock(source, known, OptionReader.knows({ title: FLOW_OPTIONS.title }));
	const header = parseHeader(block.header);
	const r = new OptionReader(header.entries, FLOW_OPTIONS);
	const opts: FlowOptions = {
		title: r.text("title"),
		type: r.choice("type", TYPES, "steps", ["schritte", "rechenweg"]),
		direction: r.choice("direction", DIRECTIONS, "vertical", ["senkrecht", "waagerecht"]),
		example: r.flag("example", false),
		digits: Math.min(r.int("digits", 2), 6),
		status: r.choice("status", statusChoices(FLOW_STATUS), "gueltig", FLOW_STATUS.map((s) => STATUS[s].label)),
		source: r.text("source"),
		hint: r.text("hint"),
		since: formatDate(r.text("since")),
		color: r.choice("color", COLOR_NAMES, "accent"),
		copy: r.flag("copy", defaults.copy),
	};
	const problems = [...header.problems, ...r.problems];
	const parts: FlowPart[] = block.parts.map((p, i) => {
		const ph = parseHeader(p.header);
		const pr = new OptionReader(ph.entries, { title: FLOW_OPTIONS.title });
		const part: FlowPart = { title: pr.text("title"), steps: [], calc: [] };
		const where = block.parts.length > 1 ? `Teil ${i + 1}: ` : "";
		problems.push(...[...ph.problems, ...pr.problems].map((m) => where + m));
		if (opts.type === "steps") part.steps = parseSteps(p.body, problems);
		else {
			part.calc = parseCalc(p.body, problems, where);
			if (opts.example) compute(part.calc, opts.digits, problems, where);
		}
		return part;
	});
	if (parts.every((p) => !p.steps.length && !p.calc.length)) problems.push(opts.type === "steps" ? "Noch keine Schritte. Je Zeile: Titel: Text" : "Noch kein Rechenweg. Je Zeile: + Schritt = Zwischenergebnis | Wert");
	const plain = parts.map((p) => [p.title, ...(opts.type === "steps" ? stepsText(p.steps) : calcText(p.calc, opts))].filter(Boolean).join("\n")).join("\n\n");
	return { opts, problems, parts, plain };
}

/* ---------- Steps ---------- */

function indentOf(line: string): number {
	return /^[ \t]*/.exec(line)![0].replace(/\t/g, "  ").length;
}

export function parseSteps(body: string, problems: string[]): Step[] {
	const lines = body.split(/\r?\n/).filter((l) => l.trim() && !/^\s*#\s/.test(l));
	// A single arrow chain: `A → B → C`.
	if (lines.length === 1 && /\s(?:→|->|=>)\s/.test(lines[0]))
		return lines[0].split(/\s*(?:→|->|=>)\s*/).filter(Boolean).map((t, i) => ({ kind: "step", number: i + 1, title: t.trim(), points: [], notes: [], branches: [] }));
	const steps: Step[] = [];
	const base = lines.length ? Math.min(...lines.map(indentOf)) : 0;
	let n = 0;
	let cur: Step | undefined;
	for (const raw of lines) {
		const deep = indentOf(raw) > base;
		const line = raw.trim();
		if (deep && cur) {
			const point = /^[-*•]\s+(.*)$/.exec(line);
			const branch = cur.kind === "decision" ? /^([\p{L}][\p{L} ]{0,20}?)\s*:\s*(.*)$/u.exec(line) : null;
			const note = /^!\s*(.*)$/.exec(line);
			if (branch) cur.branches.push({ label: branch[1], text: branch[2].trim(), next: /^(weiter|zurück|ok)$/i.test(branch[2].trim()) });
			else if (point) cur.points.push(point[1]);
			else if (note) cur.notes.push(note[1]);
			else cur.text = cur.text ? `${cur.text} ${line}` : line;
			continue;
		}
		if (line.startsWith("!")) {
			const text = line.replace(/^!\s*/, "");
			if (cur) cur.notes.push(text);
			else problems.push(`Hinweis „${text}“ steht vor dem ersten Schritt`);
			continue;
		}
		if (line.startsWith("?")) {
			cur = { kind: "decision", title: line.replace(/^\?\s*/, ""), points: [], notes: [], branches: [] };
			steps.push(cur);
			continue;
		}
		const st: Step = { kind: "step", number: ++n, title: line, points: [], notes: [], branches: [] };
		const s = /\s*\[([^\]]+)\]\s*$/.exec(st.title);
		if (s && STEP_STATUS[s[1].toLowerCase()]) {
			st.status = STEP_STATUS[s[1].toLowerCase()];
			st.title = st.title.slice(0, s.index);
		}
		const m = /^([^:]{1,80}?):\s+(.*)$/.exec(st.title);
		if (m && !/\]\(|\[\[|https?$/.test(m[1])) {
			st.title = m[1].trim();
			st.text = m[2].trim();
		}
		cur = st;
		steps.push(st);
	}
	return steps;
}

function stepsText(steps: Step[]): string[] {
	const out: string[] = [];
	for (const s of steps) {
		if (s.kind === "decision") {
			out.push(`? ${s.title}`);
			if (s.text) out.push(`  ${s.text}`);
			for (const b of s.branches) out.push(`  ${b.label}: ${b.text}`);
		} else out.push(`${s.number}. ${s.title}${s.text ? `: ${s.text}` : ""}`);
		for (const p of s.points) out.push(`   - ${p}`);
		for (const nt of s.notes) out.push(`   ! ${nt}`);
	}
	return out;
}

/* ---------- Calculation ---------- */

const OPS: Record<string, Operator> = { "+": "+", "−": "-", "-": "-", "–": "-", "×": "*", "*": "*", "·": "*", "÷": "/", "/": "/", ":": "/" };
export const OP_SIGNS: Record<Operator, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

export function parseCalc(body: string, problems: string[], where = ""): CalcLine[] {
	const out: CalcLine[] = [];
	for (const raw of body.split(/\r?\n/)) {
		if (!raw.trim() || /^\s*#\s/.test(raw)) continue;
		const [first, ...cells] = splitCells(raw.trim());
		const line: CalcLine = { label: first };
		const op = /^([+−\-–×*·÷/:])\s+/.exec(first);
		if (op) {
			line.op = OPS[op[1]];
			line.label = first.slice(op[0].length);
		}
		const eq = /\s=\s*(.*)$/.exec(line.label) ?? /^=\s*(.*)$/.exec(line.label);
		if (eq) {
			line.result = eq[1].trim() || "Ergebnis";
			line.label = line.label.slice(0, eq.index).trim();
		}
		line.label = line.label.trim();
		if (cells[0]) {
			const v = value(cells[0]);
			if (v === null) problems.push(`${where}„${cells[0]}“ ist keine Zahl (z. B. 10.000,00 oder 2 %)`);
			else if (v.rate !== undefined) line.rate = v.rate;
			else line.amount = v.amount;
		}
		if (cells[1]) {
			const v = value(cells[1]);
			if (v?.amount !== undefined) {
				line.expected = v.amount;
				line.result ??= "Ergebnis";
			} else problems.push(`${where}„${cells[1]}“ ist kein Ergebnis-Betrag`);
		}
		if (line.op && line.amount === undefined && line.rate === undefined && value(line.label)) {
			const v = value(line.label)!;
			line.amount = v.amount;
			line.rate = v.rate;
		}
		if (line.op && line.amount === undefined && line.rate === undefined) {
			const inLabel = /(\d+(?:[.,]\d+)?)\s*%/.exec(line.label);
			if (inLabel) {
				line.rate = parseNumber(inLabel[1]);
				line.rateInLabel = true;
			}
		}
		out.push(line);
	}
	const lastResult = [...out].reverse().find((l) => l.result);
	if (lastResult) lastResult.final = true;
	return out;
}

function value(cell: string): { amount?: number; rate?: number } | null {
	const s = cell.replace(/[€$]|EUR/gi, "").trim();
	const pct = /^(.*?)\s*%$/.exec(s);
	const n = parseNumber(pct ? pct[1] : s);
	if (n === undefined) return null;
	return pct ? { rate: n } : { amount: n };
}

/** Recomputes the running total (percent rates refer to the running total so far). */
export function compute(lines: CalcLine[], digits: number, problems: string[], where = ""): void {
	// Halves are rounded away from zero; toPrecision takes back what binary fractions lose (42.5 * 0.19 = 8.075).
	const round = (n: number) => (Math.sign(n) * Math.round(Number((Math.abs(n) * 10 ** digits).toPrecision(15)))) / 10 ** digits + 0;
	let total: number | undefined;
	for (const l of lines) {
		if (!l.op) {
			total = l.amount !== undefined ? round(l.amount) : total;
			l.total = total;
		} else if (total !== undefined) {
			let operand: number | undefined;
			if (l.rate !== undefined) operand = l.op === "*" || l.op === "/" ? l.rate / 100 : round((total * l.rate) / 100);
			else operand = l.amount;
			if (operand === undefined) total = undefined;
			else {
				const before = total;
				total = round(l.op === "+" ? before + operand : l.op === "-" ? before - operand : l.op === "*" ? before * operand : operand === 0 ? NaN : before / operand);
				if (!Number.isFinite(total)) {
					problems.push(`${where}Teilung durch 0 bei „${l.label}“`);
					total = undefined;
				} else l.delta = l.op === "+" || l.op === "-" ? round(operand) : round(total - before);
			}
			l.total = total;
		}
		if (l.expected !== undefined && l.total !== undefined && Math.abs(l.expected - l.total) > 10 ** -digits / 2) l.mismatch = true;
	}
}

function calcText(lines: CalcLine[], o: FlowOptions): string[] {
	return lines.map((l) => {
		const op = l.op ? `${OP_SIGNS[l.op]} ` : "  ";
		const rate = l.rate !== undefined && !l.rateInLabel ? ` (${formatShort(l.rate)} %)` : "";
		const amount = o.example ? (l.op ? l.delta : l.total) : l.amount;
		const res = l.result ? ` = ${l.result}${o.example && l.total !== undefined ? ` ${formatNumber(l.total, o.digits)}` : ""}` : "";
		return `${op}${l.label}${rate}${amount !== undefined ? ` ${formatNumber(amount, o.digits)}` : ""}${res}`;
	});
}
