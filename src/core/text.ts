/** Small text helpers shared by the cards. */

/** `2026-12-03` → `03.12.2026`, `2026-12-03 14:30` → `03.12.2026, 14:30`; anything else stays as written. */
export function formatDate(value: string | undefined): string | undefined {
	if (!value) return undefined;
	const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?$/.exec(value);
	if (!m) return value;
	return `${m[3]}.${m[2]}.${m[1]}${m[4] ? `, ${m[4]}` : ""}`;
}

/** German number format: `1234.5` → `1.234,50` (with `digits` decimals). */
export function formatNumber(n: number, digits = 2): string {
	const neg = n < 0 || Object.is(n, -0);
	const [int, frac] = Math.abs(n).toFixed(digits).split(".");
	const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
	return `${neg && Number(Math.abs(n).toFixed(digits)) !== 0 ? "−" : ""}${grouped}${frac ? `,${frac}` : ""}`;
}

/** Up to `max` decimals, without trailing zeros: `1.50` → `1,5`. */
export function formatShort(n: number, max = 2): string {
	const s = formatNumber(n, max);
	return s.includes(",") ? s.replace(/,?0+$/, "") : s;
}

/**
 * Splits a table-like line at `|`. A `|` inside `[[link|alias]]`, inside
 * backticks or escaped as `\|` does not split. Cells are trimmed.
 */
export function splitCells(line: string): string[] {
	const out: string[] = [];
	let cur = "";
	let link = 0;
	let code = false;
	for (let i = 0; i < line.length; i++) {
		const c = line[i];
		if (c === "\\" && line[i + 1] === "|") {
			cur += "|";
			i++;
			continue;
		}
		if (!code && c === "[" && line[i + 1] === "[") {
			link++;
			cur += "[[";
			i++;
			continue;
		}
		if (!code && link > 0 && c === "]" && line[i + 1] === "]") {
			link--;
			cur += "]]";
			i++;
			continue;
		}
		if (c === "`") code = !code;
		if (c === "|" && !link && !code) {
			out.push(cur.trim());
			cur = "";
			continue;
		}
		cur += c;
	}
	out.push(cur.trim());
	return out;
}
