import type { HeaderEntry } from "./source";

/** Option names of a card: canonical name → accepted spellings (German and English). */
export type OptionSpec = Record<string, string[]>;

const TRUE = ["true", "ja", "an", "yes", "on"];
const FALSE = ["false", "nein", "aus", "no", "off"];

/**
 * Typed access to the option lines of a block. Collects readable problems
 * (German) instead of throwing, so a card still renders with defaults.
 */
export class OptionReader {
	readonly problems: string[] = [];
	private values = new Map<string, { name: string; value: string }>();
	private lists = new Map<string, string[]>();

	/** `multi`: canonical names of options that may be given more than once (read with `list`). */
	constructor(entries: HeaderEntry[], spec: OptionSpec, multi: string[] = []) {
		const byName = new Map<string, string>();
		for (const [canon, names] of Object.entries(spec)) for (const n of [canon, ...names]) byName.set(n.toLowerCase(), canon);
		for (const e of entries) {
			const canon = byName.get(e.key);
			if (!canon) {
				this.problems.push(`unbekannte Option „${e.key}“ (erlaubt: ${Object.values(spec).map((n) => n[0]).join(", ")})`);
				continue;
			}
			if (multi.includes(canon)) {
				if (e.value !== "") this.lists.set(canon, [...(this.lists.get(canon) ?? []), e.value]);
				if (!this.values.has(canon)) this.values.set(canon, { name: e.key, value: e.value });
				continue;
			}
			const prev = this.values.get(canon);
			if (prev) this.problems.push(`„${e.key}“ steht doppelt (schon als „${prev.name}“), der erste Wert gilt`);
			else this.values.set(canon, { name: e.key, value: e.value });
		}
	}

	static knows(spec: OptionSpec): (key: string) => boolean {
		const all = new Set<string>();
		for (const [canon, names] of Object.entries(spec)) for (const n of [canon, ...names]) all.add(n.toLowerCase());
		return (key) => all.has(key.toLowerCase());
	}

	text(key: string): string | undefined {
		const v = this.values.get(key);
		return v && v.value !== "" ? v.value : undefined;
	}

	flag(key: string, def: boolean): boolean {
		const v = this.values.get(key);
		if (!v || v.value === "") return def;
		const s = v.value.toLowerCase();
		if (TRUE.includes(s)) return true;
		if (FALSE.includes(s)) return false;
		this.problems.push(`${v.name} muss ja oder nein sein, ist „${v.value}“`);
		return def;
	}

	int(key: string, def: number, min = 0): number {
		const v = this.values.get(key);
		if (!v || v.value === "") return def;
		if (/^\d+$/.test(v.value) && Number(v.value) >= min) return Number(v.value);
		this.problems.push(`${v.name} muss eine ganze Zahl ab ${min} sein, ist „${v.value}“`);
		return def;
	}

	/** One of a fixed set of values; `choices` maps every accepted spelling to its canonical value. */
	choice<T extends string>(key: string, choices: Record<string, T>, def: T, shown?: string[]): T {
		const v = this.values.get(key);
		if (!v || v.value === "") return def;
		const hit = choices[v.value.toLowerCase()];
		if (hit) return hit;
		const names = (shown ?? Array.from(new Set(Object.values(choices)))).join(", ");
		this.problems.push(`${v.name}: „${v.value}“ gibt es nicht (möglich: ${names})`);
		return def;
	}

	/** All values of an option that may repeat (see `multi`), in order. */
	list(key: string): string[] {
		return this.lists.get(key) ?? [];
	}

	/** A positive number with German or English decimal mark, e.g. `1,5` or `1.5`. */
	num(key: string): number | undefined {
		const v = this.values.get(key);
		if (!v || v.value === "") return undefined;
		const n = parseNumber(v.value);
		if (n === undefined) this.problems.push(`${v.name} muss eine Zahl sein, ist „${v.value}“`);
		return n;
	}

	has(key: string): boolean {
		return this.values.has(key);
	}
}

/**
 * Reads a number written the German way (`1.234,56`, `2,5`) or plainly (`2.5`, `1234`).
 * A single dot followed by exactly three digits is a thousands separator (`1.234`).
 * A dot behind the comma (`1,234.56`) is not German: no number rather than a wrong one.
 */
export function parseNumber(raw: string): number | undefined {
	let s = raw.trim().replace(/[\s\u00a0\u202f]/g, "").replace(/^\u2212/, "-");
	if (!/^[-+]?[\d.,]+$/.test(s) || !/\d/.test(s)) return undefined;
	if (/,.*\./.test(s)) return undefined;
	if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
	else if (/^[-+]?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
	if ((s.match(/[.,]/g) ?? []).length > 1) return undefined;
	const n = Number(s);
	return Number.isFinite(n) ? n : undefined;
}
