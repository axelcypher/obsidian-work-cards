// Numbers, dates, sizes and sums: what is written the German way is read right, what cannot be read
// is reported instead of being shown as something else.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { formatDate, formatNumber, formatShort, parseCalc, parseFlow, parseFormat, parseNumber, parsePage, parseSize, parseType } from "../build/test/core.mjs";

const D = { copy: true };
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what ?? ""} ${a} ≈ ${b}`);

describe("reading and writing numbers", () => {
	test("German and plain numbers, spaces and signs", () => {
		const good = { "10.000,00": 10000, "1.234.567,89": 1234567.89, "1.234": 1234, "2,5": 2.5, "2.5": 2.5, "0,125": 0.125, ",5": 0.5, "12": 12, "1 234,5": 1234.5, "1\u00a0234": 1234, "1\u202f234": 1234, "−3,5": -3.5, "-3,5": -3.5, "+7": 7 };
		for (const [text, n] of Object.entries(good)) assert.equal(parseNumber(text), n, text);
	});

	test("anything else is no number", () => {
		for (const text of ["", " ", "-", ",", "1,2,3", "1.2.3", "12.34.56", "1e5", "0x10", "Infinity", "NaN", "3 mm", "1'000", "2 %", "½"]) assert.equal(parseNumber(text), undefined, text);
	});

	test("an English amount is not taken for a German one", () => {
		const { parts, problems } = parseFlow("typ: rechenweg\n---\nNetto | 1,234.56", D);
		assert.ok(parts[0].calc[0].amount === 1234.56 || problems.length === 1, `amount ${parts[0].calc[0].amount}, ${problems.length} problems`);
	});

	test("output: thousands, rounding, minus sign, no negative zero", () => {
		const cases = [[1234567.891, 2, "1.234.567,89"], [999.995, 2, "1.000,00"], [0, 2, "0,00"], [-0.001, 2, "0,00"], [-1234.5, 1, "−1.234,5"], [100, 0, "100"], [1234, 0, "1.234"]];
		for (const [n, digits, text] of cases) assert.equal(formatNumber(n, digits), text);
		for (const [n, text, digits] of [[1.5, "1,5"], [100, "100"], [1000, "1.000"], [0.004, "0"], [20.1, "20,1"], [1.25, "1,25"], [100, "100", 0]]) assert.equal(formatShort(n, digits), text);
	});

	test("what is written can be read again", () => {
		for (const n of [0, 0.01, 1, 999.99, 1000, 12345.6, 1234567.89, -0.05, -1000]) assert.equal(parseNumber(formatNumber(n)), n);
	});

	test("dates: ISO is shown German, everything else stays as written", () => {
		const cases = { "2026-12-03": "03.12.2026", "2028-02-29": "29.02.2028", "2026-12-31 23:59": "31.12.2026, 23:59", "2026-12-03T00:00": "03.12.2026, 00:00" };
		for (const [iso, text] of Object.entries(cases)) assert.equal(formatDate(iso), text);
		for (const text of ["03.12.2026", "2026-12", "26-12-03", "2026-12-3", "ab 2026-12-03", "Ende 2026", "2026-12-03 14:30 Uhr"]) assert.equal(formatDate(text), text);
		assert.equal(formatDate(""), undefined);
	});

	test("sizes and paper formats", () => {
		for (const [text, mm] of [["10 mm", 10], ["1,5 cm", 15], ["72 pt", 25.4], ["72", 25.4], ["96 px", 25.4], ["72PT", 25.4]]) near(parseSize(text).mm, mm, text);
		for (const text of ["", "mm", "10 in", "-1 mm", "1 2 3", "groß"]) assert.equal(parseSize(text), undefined, text);
		for (const [text, size] of [["a4", [210, 297]], ["A4 Querformat", [297, 210]], ["A3 landscape", [420, 297]], ["10,5x14,8", [105, 148]], ["10 * 20", [100, 200]]]) assert.deepEqual(parseFormat(text, "cm"), size, text);
		assert.deepEqual(parseFormat("210 × 297", "mm"), [210, 297]);
		for (const text of ["", "A9", "A4 schräg", "10", "0 × 5", "10 × 20 × 30"]) assert.equal(parseFormat(text, "cm"), undefined, text);
	});
});

describe("calculations", () => {
	/** A calculation with these lines, recomputed. */
	const calc = (lines, options = "") => {
		const x = parseFlow(`typ: rechenweg\nbeispiel: ja\n${options}---\n${lines.join("\n")}`, D);
		return { ...x, lines: x.parts[0].calc, totals: x.parts[0].calc.map((l) => l.total) };
	};

	test("every operator and its spellings; percent refers to the running total", () => {
		assert.deepEqual(calc(["Netto | 200", "+ Zuschlag | 50", "- Abzug | 10", "− Abzug | 10", "– Abzug | 10", "× 2 = Doppelt", "* 2", "· 2", "÷ 4", "/ 4", ": 2"]).totals, [200, 250, 240, 230, 220, 440, 880, 1760, 440, 110, 55]);
		assert.deepEqual(calc(["Netto | 200", "+ Zuschlag | 10 %", "− Nachlass 5,5 %", "× 50 %", "÷ 25 %"]).totals, [200, 220, 207.9, 103.95, 415.8]);
	});

	test("percent of every amount to the cent, except exact halves", () => {
		for (const rate of [19, 7, 2, 0.5])
			for (let cents = 1; cents < 30000; cents += 7) {
				const [part, whole] = [cents * rate * 10, 1000];
				if (part % whole === whole / 2) continue;
				const [, line] = calc([`Netto | ${formatNumber(cents / 100)}`, `+ Satz | ${formatShort(rate)} %`]).lines;
				assert.equal(Math.round(line.delta * 100), Math.round(part / whole), `${rate} % von ${cents / 100}`);
			}
	});

	test("exact halves of a cent are rounded up", () => {
		assert.deepEqual(calc(["Netto | 42,50", "+ MwSt. 19 % = Brutto | | 50,58"]).lines.map((l) => [l.delta, l.total, l.mismatch]), [[undefined, 42.5, undefined], [8.08, 50.58, undefined]]);
	});

	test("rounding per step with runden, at most 6 decimals", () => {
		assert.deepEqual(calc(["Netto | 10", "÷ 3", "× 3"]).totals, [10, 3.33, 9.99]);
		assert.deepEqual(calc(["Netto | 10", "÷ 3", "× 3"], "runden: 0\n").totals, [10, 3, 9]);
		assert.deepEqual(calc(["Netto | 10", "÷ 3"], "runden: 4\n").totals, [10, 3.3333]);
		assert.equal(calc(["Netto | 1"], "runden: 99\n").opts.digits, 6);
	});

	test("an unknown value stops the sum instead of guessing, a line without operator starts again", () => {
		assert.deepEqual(calc(["Netto | 100", "− Skonto = Rest", "− Abzug | 5", "Neu | 7", "+ Rest | 1", "Zwischensumme"]).totals, [100, undefined, undefined, 7, 8, 8]);
		assert.deepEqual(calc(["+ Rest | 1"]).totals, [undefined]);
	});

	test("dividing by zero is reported and stops the sum", () => {
		const x = calc(["Netto | 100", "÷ 0 = Unsinn", "+ 1"]);
		assert.deepEqual(x.totals, [100, undefined, undefined]);
		assert.equal(x.problems.length, 1);
		assert.match(x.problems[0], /Teilung durch 0/);
	});

	test("an expected result counts to half of the last decimal", () => {
		const mismatch = (expected, options) => calc(["Netto | 100", `+ 19 % = Brutto | | ${expected}`], options).lines[1].mismatch === true;
		assert.deepEqual(["119", "119,00", "119,01", "118,99", "11.900"].map((e) => mismatch(e)), [false, false, true, true, true]);
		assert.equal(mismatch("119,4", "runden: 0\n"), false);
		assert.equal(mismatch("120", "runden: 0\n"), true);
	});

	test("cells that are no amount are reported with their part", () => {
		const x = parseFlow("typ: rechenweg\n---\nNetto | hundert\n===\n+ MwSt. | 19 % | zwanzig", D);
		assert.deepEqual(x.problems.map((p) => p.slice(0, 16)), ["Teil 1: „hundert", "Teil 2: „zwanzig"]);
	});

	test("currency signs, labels with digits and a named result", () => {
		const lines = parseCalc("  Netto (Los 2) | 1.000,00 €\n+ MwSt. 19 % = Brutto\n− Rest = | EUR 5\n− 3 % = Netto", []);
		assert.deepEqual(lines.map((l) => [l.label, l.amount, l.rate, l.result, l.final]), [
			["Netto (Los 2)", 1000, undefined, undefined, undefined],
			["MwSt. 19 %", undefined, 19, "Brutto", undefined],
			["Rest", 5, undefined, "Ergebnis", undefined],
			["3 %", undefined, 3, "Netto", true],
		]);
	});

	test("the copied text shows amounts, results and the operator", () => {
		assert.equal(calc(["Netto | 10.000,00", "− Nachlass = Summe | 2 %", "+ MwSt. 19 % = Brutto"]).plain, "  Netto 10.000,00\n− Nachlass (2 %) 200,00 = Summe 9.800,00\n+ MwSt. 19 % 1.862,00 = Brutto 11.662,00");
		assert.equal(parseFlow("typ: rechenweg\n---\nNetto | 100\n+ MwSt. 19 % = Brutto", D).plain, "  Netto 100,00\n+ MwSt. 19 % = Brutto");
	});
});

describe("measures on a page and in a type list", () => {
	const page = (elements, options = "") => parsePage(`titel: T\n${options}---\n${elements.join("\n")}`);

	test("cm and mm, from every page edge, with and without margins", () => {
		const cm = page(["text: a | links 2 | grundlinie 3 | 8 pt", "text: b | rechts 2 | unten 3 | 8 pt", "text: c | mitte | grundlinie 1 | 8 pt", "text: d | links | grundlinie 1 | 8 pt", "box: e | rechts 1 | unten 2 | 4 × 3", "box: f | links 1 | oben 2 | 4 × 3", "balken: g | von 9 bis 8 | blau", "linie: unten 1 | Fuß"], "raender: 2 / 1 / 3 / 4\n");
		assert.deepEqual(cm.problems, []);
		const at = cm.variants[0].elements.map((e) => [e.x, e.y]);
		assert.deepEqual(at, [[20, 30], [190, 267], [110, 10], [20, 10], [160, 247], [10, 20], [20, 80], [0, 287]]);
		assert.deepEqual(cm.variants[0].elements.slice(4, 7).map((e) => [e.w, e.h]), [[40, 30], [40, 30], [180, 10]]);
		const mm = page(["text: a | links 2 | grundlinie 3 | 8 pt", "text: d | rechts | grundlinie 1 | 8 pt"], "einheit: mm\nraender: 5\n");
		assert.deepEqual(mm.variants[0].elements.map((e) => [e.x, e.y]), [[2, 3], [205, 1]]);
		assert.deepEqual(mm.variants[0].margins, [5, 5, 5, 5]);
	});

	test("a measure with its unit or a misspelt word is reported", () => {
		for (const cell of ["links 1,81 cm", "linsk 1,81"]) {
			const x = page([`text: a | ${cell} | grundlinie 3 | 12 pt`, "linie: 1"]);
			assert.ok(x.problems.length === 1 || Math.abs(x.variants[0].elements[0].x - 18.1) < 0.01, cell);
		}
	});

	test("elements that cannot be read are named, the others stay", () => {
		const bad = ["text: a | links 1", "text: a | rechts ca. 2 | grundlinie 1", "text: a | links 1 | grundlinie x", "box: a | rechts 1 cm | 2 × 2", "box: a | 0 × 2", "logo: a", "balken: a | rot", "balken: a | von 5 bis 5", "linie: Name", "kreis: a", "ohne Doppelpunkt"];
		const x = page(["linie: 1", ...bad, "linie: 2"]);
		assert.equal(x.problems.length, bad.length);
		assert.deepEqual(x.variants[0].elements.map((e) => e.y), [10, 20]);
	});

	test("the visible part and the tolerance of a comparison", () => {
		assert.deepEqual(page(["linie: 1"], "ausschnitt: 2,5 - 9\neinheit: mm\n").opts.crop, [2.5, 9]);
		for (const crop of ["oben 9 bis 2", "oben 3 bis 3", "alles"]) assert.match(page(["linie: 1"], `ausschnitt: ${crop}\n`).problems.join(), /ausschnitt/, crop);
		for (const [text, mm] of [["2", 2], ["2 mm", 2], ["0,2 cm", 2], ["0,5", 0.5]]) assert.equal(page(["linie: 1"], `toleranz: ${text}\n`).opts.tolerance, mm, text);
		const moved = (by, tolerance) => page(["box: a | links 0 | oben 1 | 2 × 2", "===", `box: a | links ${by} | oben 1 | 2 × 2`], `einheit: mm\ntoleranz: ${tolerance}\n`).diffs[0].over;
		assert.deepEqual([moved("1", 1), moved("1,1", 1), moved("1", 2)], [false, true, false]);
	});

	test("elements with the same name are compared in their order", () => {
		const x = page(["text: a | links 1 | grundlinie 1 | 8 pt", "text: a | links 1 | grundlinie 5 | 8 pt", "===", "text: a | links 1 | grundlinie 1 | 8 pt", "text: a | links 1 | grundlinie 7 | 8 pt", "text: a | links 1 | grundlinie 9 | 8 pt"]);
		assert.deepEqual(x.diffs.map((d) => [d.missing, d.dy]), [[undefined, 0], [undefined, 20], [0, undefined]]);
	});

	test("height in the model at the scale of the drawing", () => {
		const scale = (text) => parseType(`massstab: ${text}\n---\nStandard | 2 mm | |`).opts.scale;
		for (const [text, n] of [["1:100", 100], ["1 : 50", 50], ["M 1:200", 200], ["1:2,5", 2.5], ["1:1000", 1000]]) assert.equal(scale(text), n, text);
		for (const text of ["100", "2:1", "1:groß"]) assert.equal(parseType(`massstab: ${text}\n---\nStandard | 2 mm | |`).problems.length, 1, text);
	});

	test("a scale with a thousands separator", () => {
		assert.equal(parseType("massstab: 1:1.000\n---\nStandard | 2 mm | |").opts.scale, 1000);
	});

	test("two type lists: the order of the style words does not matter", () => {
		const x = parseType("titel: V\n---\nKopf | 2 mm | fett kursiv |\n===\nKopf | 2 mm | kursiv, fett |");
		assert.deepEqual(x.rows.map((r) => r.over), [false]);
	});
});
