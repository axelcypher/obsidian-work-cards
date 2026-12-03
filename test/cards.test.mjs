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

import { parseTree, parseNodes, pathList, parseTemplates, listAt, treeFromList } from "../build/test/core.mjs";

test("tree: indentation, comments, markers, files, archive, gaps", () => {
	const nodes = parseNodes("Planung/\n  01 Grundlagen/\n    _archiv/\n    Bestand/        -- Fremdunterlagen, `Aufmaß`\n    Plan.pdf [opt]\n  Alt.xlsx [alt]\n  Server.lnk\n  …");
	assert.equal(nodes.length, 1);
	const p = nodes[0];
	assert.equal(p.name, "Planung");
	assert.equal(p.children.length, 4);
	const g = p.children[0];
	assert.deepEqual(g.children.map((c) => [c.name, c.kind, c.archive]), [["_archiv", "folder", true], ["Bestand", "folder", false], ["Plan.pdf", "file", false]]);
	assert.equal(g.children[1].comment, "Fremdunterlagen, `Aufmaß`");
	assert.equal(g.children[2].optional, true);
	assert.equal(g.children[2].ext, "pdf");
	assert.equal(p.children[1].old, true);
	assert.equal(p.children[2].link, true);
	assert.equal(p.children[3].kind, "gap");
	assert.equal(g.children[0].depth, 3);
});

test("tree: drawings and lists give the same structure", () => {
	const draw = parseNodes("Ausschnitte/\n├── 01 Details/\n│   ├── Dach.pln\n│   └── Sockel.pln\n└── 02 Schnitte/");
	const list = parseNodes("- 📁 Ausschnitte\n  - 📁 01 Details\n    - Dach.pln\n    - Sockel.pln\n  - 02 Schnitte");
	const shape = (ns) => ns.map((n) => [n.name, shape(n.children)]);
	assert.deepEqual(shape(draw), shape(list));
	assert.deepEqual(shape(draw), [["Ausschnitte", [["01 Details", [["Dach.pln", []], ["Sockel.pln", []]]], ["02 Schnitte", []]]]]);
});

test("tree: parts with own options, placeholders coloured, path list", () => {
	const x = parseTree("titel: Sammel\n---\nstatus: richtig\n---\nZ:\\Projekte/\n  JJ/\n===\nstatus: falsch\n---\nZ:\\Projekte\\JJ H24/", { copy: true });
	assert.deepEqual(x.problems, []);
	assert.equal(x.parts.length, 2);
	assert.equal(x.parts[0].opts.status, "richtig");
	assert.equal(x.parts[1].opts.status, "falsch");
	assert.equal(pathList(x.parts[0]), "Z:\\Projekte\\\nZ:\\Projekte\\JJ\\");
	const y = parseTree("wurzel: <KÜRZEL> <Name>\\\nabschliessend: ja\nspalten: 2\n---\n<KÜRZEL> Plan/\nA/", { copy: true });
	assert.equal(y.parts[0].opts.closed, true);
	assert.equal(y.parts[0].opts.columns, 2);
	assert.deepEqual(Object.keys(y.colors), ["KÜRZEL", "Name"]);
	assert.equal(pathList(y.parts[0]).split("\n")[0], "<KÜRZEL> <Name>\\<KÜRZEL> Plan\\");
});

test("tree: list conversion", () => {
	const lines = ["Text", "- A", "  - B", "- C", "", "weiter"];
	assert.deepEqual(listAt(lines, 2), { start: 1, end: 3 });
	assert.equal(listAt(lines, 0), null);
	assert.deepEqual(treeFromList(lines, { start: 1, end: 3 }), ["```ordner", "titel: ", "---", "- A", "  - B", "- C", "```"]);
});

test("templates: sections, prefix, program, macros, status, unknown field", () => {
	const x = parseTemplates("titel: Bestand\n---\nVOR 26-11 Zeiterfassung.xltm\ninhalt: Stundenliste\nstatus: weit\ndetails: [[Vorlagen#4.2]]\nersetzt: akh. Zeiterfassung.xltx\n\nTPL 26-11 GRZ.xlsm\napp: TERRIO\nstatus: Anfang\nfarbe: rot\n\nakh. Brief.dotx\nstatus: alt\nersetzt_durch: VOR 26-11 Brief.dotx\n\nProjekt.qgz");
	assert.equal(x.items.length, 4);
	const [a, b, c, d] = x.items;
	assert.deepEqual([a.prefix, a.name, a.program.name, a.macros, a.status], ["VOR", "26-11 Zeiterfassung.xltm", "Excel", true, "weit"]);
	assert.equal(a.replaces, "akh. Zeiterfassung.xltx");
	assert.deepEqual([b.prefix, b.app, b.status], ["TPL", "TERRIO", "anfang"]);
	assert.deepEqual([c.prefix, c.program.name, c.macros, c.replacedBy], ["akh.", "Word", false, "VOR 26-11 Brief.dotx"]);
	assert.deepEqual([d.prefix, d.program.name], [undefined, "QGIS"]);
	assert.equal(x.problems.length, 1);
	assert.match(x.problems[0], /farbe: rot/);
});
