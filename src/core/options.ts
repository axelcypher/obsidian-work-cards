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

	constructor(entries: HeaderEntry[], spec: OptionSpec) {
		const byName = new Map<string, string>();
		for (const [canon, names] of Object.entries(spec)) for (const n of [canon, ...names]) byName.set(n.toLowerCase(), canon);
		for (const e of entries) {
			const canon = byName.get(e.key);
			if (!canon) {
				this.problems.push(`unbekannte Option „${e.key}“ (erlaubt: ${Object.values(spec).map((n) => n[0]).join(", ")})`);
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
	choice<T extends string>(key: string, choices: Record<string, T>, def: T): T {
		const v = this.values.get(key);
		if (!v || v.value === "") return def;
		const hit = choices[v.value.toLowerCase()];
		if (hit) return hit;
		const shown = Array.from(new Set(Object.values(choices))).join(", ");
		this.problems.push(`${v.name}: „${v.value}“ gibt es nicht (möglich: ${shown})`);
		return def;
	}

	has(key: string): boolean {
		return this.values.has(key);
	}
}
