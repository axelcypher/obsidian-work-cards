import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRule, parseColors, parseColor, splitCells, parseNumber, formatNumber, splitBlock } from "../build/test/core.mjs";

const D = { copy: true };

test("rule: status, repeated options, colour follows status", () => {
	const x = parseRule("titel: BAUA\nstatus: zu prüfen\nseit: 2026-12-03\noffen: a\noffen: b\nrichtig: X\nfalsch: Y\n---\nText `code`", D);
	assert.equal(x.opts.status, "pruefen");
	assert.equal(x.opts.since, "03.12.2026");
	assert.deepEqual(x.opts.open, ["a", "b"]);
	assert.deepEqual([x.opts.right, x.opts.wrong], [["X"], ["Y"]]);
	assert.equal(x.opts.color, "orange");
	assert.equal(x.body, "Text `code`");
	assert.deepEqual(x.problems, []);
});

test("rule: defaults, unknown status reported, compact view", () => {
	assert.equal(parseRule("Nur Text", D).opts.status, "festgelegt");
	const x = parseRule("---\nstatus: vielleicht\nansicht: zeile\n---\nText", D);
	assert.equal(x.opts.status, "festgelegt");
	assert.equal(x.opts.view, "line");
	assert.match(x.problems[0], /vielleicht/);
});

test("colors: hex with and without #, rgb(), comparison with ≈", () => {
	const x = parseColors("titel: Grau\n---\n#767171 | Projektcode Word | Kopfzeile\nA6A6A6 | Excel\nrgb(242, 242, 242)\n#767171 ≈ A6A6A6 | Projektcode grau | [[a|b]] und c", D);
	assert.deepEqual(x.problems, []);
	assert.equal(x.swatches.length, 4);
	assert.equal(x.swatches[1].values[0].hex, "#A6A6A6");
	assert.deepEqual(x.swatches[2].values[0].rgb, [242, 242, 242]);
	assert.equal(x.swatches[3].values.length, 2);
	assert.equal(x.swatches[3].use, "[[a|b]] und c");
	assert.equal(x.swatches[0].values[0].ink, "light");
	assert.equal(x.swatches[2].values[0].ink, "dark");
});

test("colors: contrast values and bad values", () => {
	const w = parseColor("#FFFFFF");
	assert.equal(Math.round(w.vsBlack * 10) / 10, 21);
	assert.equal(w.vsWhite, 1);
	const x = parseColors("#12345G | kaputt", D);
	assert.equal(x.swatches.length, 0);
	assert.match(x.problems[0], /kein Farbwert/);
});

test("cells, numbers, blocks with parts", () => {
	assert.deepEqual(splitCells("a | [[b|c]] | `x|y` | d\\|e"), ["a", "[[b|c]]", "`x|y`", "d|e"]);
	assert.equal(parseNumber("10.000,00"), 10000);
	assert.equal(parseNumber("1,73"), 1.73);
	assert.equal(parseNumber("2.5"), 2.5);
	assert.equal(parseNumber("1.234"), 1234);
	assert.equal(parseNumber("abc"), undefined);
	assert.equal(formatNumber(11662.4), "11.662,40");
	assert.equal(formatNumber(-3.5, 1), "−3,5");
	const keys = (k) => ["titel", "status"].includes(k);
	const b = splitBlock("titel: Sammel\n---\nstatus: richtig\n---\nA/\n  B/\n===\nstatus: falsch\n---\nC/", keys, keys);
	assert.equal(b.header, "titel: Sammel");
	assert.equal(b.parts.length, 2);
	assert.equal(b.parts[0].header, "status: richtig");
	assert.equal(b.parts[0].body, "A/\n  B/");
	assert.equal(b.parts[1].header, "status: falsch");
	const one = splitBlock("titel: X\n---\nA/", keys, keys);
	assert.deepEqual(one.parts, [{ header: null, body: "A/" }]);
});
