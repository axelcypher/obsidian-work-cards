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

import { parseFlow } from "../build/test/core.mjs";

test("flow steps: titles, points, decision with branches, notes, status, arrow chain", () => {
	const x = parseFlow("titel: Rechnung\n---\nAuftrag: Bauleistungsauftrag\nPrüfung: abhaken\n  - Mengen\n? Ohne Auftrag\n  ja: Stempel direkt\n  nein: weiter\nFreigabe: Blatt je Freigabe\n! kumuliert rechnen\nStempel: von Hand [zu bestätigen]", { copy: true });
	assert.deepEqual(x.problems, []);
	const s = x.parts[0].steps;
	assert.deepEqual(s.map((t) => [t.kind, t.number, t.title]), [["step", 1, "Auftrag"], ["step", 2, "Prüfung"], ["decision", undefined, "Ohne Auftrag"], ["step", 3, "Freigabe"], ["step", 4, "Stempel"]]);
	assert.deepEqual(s[1].points, ["Mengen"]);
	assert.deepEqual(s[2].branches.map((b) => [b.label, b.next]), [["ja", false], ["nein", true]]);
	assert.deepEqual(s[3].notes, ["kumuliert rechnen"]);
	assert.equal(s[4].status, "bestaetigen");
	const c = parseFlow("richtung: waagerecht\n---\nA → B -> C", { copy: true });
	assert.deepEqual(c.parts[0].steps.map((t) => t.title), ["A", "B", "C"]);
	assert.equal(c.opts.direction, "horizontal");
});

test("flow calculation: rates from value column and label, results, final line", () => {
	const src = `typ: rechenweg
beispiel: ja
---
  Netto-Forderung | 10.000,00
− Nachlass = 1. Zwischensumme | 2 %
+ MwSt. 19 % = Brutto
− Umlage 0,5 % = 2. Zwischensumme
− Sicherheitseinbehalt = 3. Zwischensumme
− bereits freigegeben = Zahlung | 1.000,00`;
	const x = parseFlow(src, { copy: true });
	assert.deepEqual(x.problems, []);
	const l = x.parts[0].calc;
	assert.equal(l[0].total, 10000);
	assert.deepEqual([l[1].delta, l[1].total], [200, 9800]);
	assert.deepEqual([l[2].rate, l[2].rateInLabel, l[2].delta, l[2].total], [19, true, 1862, 11662]);
	assert.deepEqual([l[3].delta, l[3].total], [58.31, 11603.69]);
	assert.equal(l[4].total, undefined);
	assert.equal(l[5].total, undefined);
	assert.equal(l[5].final, true);
	assert.equal(l[1].final, undefined);
});

test("flow calculation: expected result mismatch and parts side by side", () => {
	const x = parseFlow("typ: rechenweg\nbeispiel: ja\n---\ntitel: Brutto\n---\n  Netto | 100\n+ MwSt. 19 % = Brutto | | 120\n===\ntitel: Netto\n---\n  Netto | 100\n× 2 = Doppelt | | 200", { copy: true });
	assert.deepEqual(x.problems, []);
	assert.equal(x.parts.length, 2);
	assert.deepEqual([x.parts[0].title, x.parts[1].title], ["Brutto", "Netto"]);
	assert.equal(x.parts[0].calc[1].mismatch, true);
	assert.equal(x.parts[1].calc[1].total, 200);
	assert.equal(x.parts[1].calc[1].mismatch, undefined);
});

import { parsePage, parseMargins, pageDiff, parseType, parseSize, parseFormat, PT_MM, fontStack } from "../build/test/core.mjs";

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test("units: sizes, paper formats, margins", () => {
	near(parseSize("48 pt").mm, 48 * PT_MM);
	near(parseSize("11").mm, 11 * PT_MM);
	assert.deepEqual(parseSize("1,8 mm"), { mm: 1.8, unit: "mm" });
	near(parseSize("0,3 cm").mm, 3);
	assert.equal(parseSize("groß"), undefined);
	assert.deepEqual(parseFormat("A4 hoch", "cm"), [210, 297]);
	assert.deepEqual(parseFormat("A3 quer", "cm"), [420, 297]);
	assert.deepEqual(parseFormat("21 × 29,7", "cm"), [210, 297]);
	assert.equal(parseFormat("B7", "cm"), undefined);
	assert.deepEqual(parseMargins("1,73 / 1,51 / 4,23 / 2,00"), [1.73, 1.51, 4.23, 2]);
	assert.deepEqual(parseMargins("2,5 / 3"), [2.5, 2.5, 3, 3]);
	assert.deepEqual(parseMargins("2"), [2, 2, 2, 2]);
	assert.equal(parseMargins("1 / 2 / 3"), undefined);
	assert.ok(fontStack("Arial").startsWith("Arial, \"Liberation Sans\""));
	assert.ok(fontStack("Times New Roman").endsWith("serif"));
});

test("page: elements in mm from the top left corner", () => {
	const x = parsePage(`titel: Anlagenkopf Excel
format: A4 hoch
raender: 1,73 / 1,51 / 4,23 / 2,00
einheit: cm
ausschnitt: oben 0 bis 9
---
logo: Logo | rechts 1,50 | oben 1,10 | 7,79 × 1,32
text: <PROJEKTCODE> | links | grundlinie 2,97 | 48 pt fett grau
text: Seite | rechts | unten 1,2 | 8 pt
balken: Leistungsphase | von 6,83 bis 7,70 | grau
linie: oben 8,65 | erste Zeile`);
	assert.deepEqual(x.problems, []);
	const [v] = x.variants;
	assert.deepEqual([v.width, v.height], [210, 297]);
	near(v.margins[0], 17.3);
	assert.deepEqual(x.opts.crop, [0, 90]);
	const [logo, code, page, bar, line] = v.elements;
	near(logo.x, 210 - 15 - 77.9);
	near(logo.y, 11);
	near(logo.w, 77.9);
	assert.equal(logo.fromRight, true);
	assert.equal(logo.mx, "rechts 1,50 cm");
	near(code.x, 17.3);
	near(code.y, 29.7);
	near(code.size, 48 * PT_MM);
	assert.deepEqual([code.bold, code.gray, code.msize], [true, true, "48 pt fett grau"]);
	assert.equal(page.anchor, "end");
	near(page.x, 210 - 15.1);
	near(page.y, 297 - 12);
	assert.equal(page.my, "Grundlinie 1,20 cm von unten");
	near(bar.y, 68.3);
	near(bar.h, 8.7);
	near(bar.w, 210 - 17.3 - 15.1);
	near(line.y, 86.5);
	assert.equal(line.label, "erste Zeile");
});

test("page: problems for missing measures and unknown lines", () => {
	const x = parsePage("format: B7\n---\ntext: Ohne | links\nbox: Kaputt | rechts 1\nkreis: x");
	assert.equal(x.problems.length, 5);
	assert.match(x.problems[0], /format „B7“/);
	assert.match(x.problems[1], /grundlinie fehlt/);
	assert.match(x.problems[2], /Größe fehlt/);
	assert.match(x.problems[3], /erwartet text:/);
	assert.match(x.problems[4], /Noch keine Elemente/);
});

test("page: two variants compared with tolerance", () => {
	const x = parsePage(`einheit: cm
toleranz: 1 mm
vergleich: ja
---
titel: Word
---
logo: Logo | rechts 1,73 | oben 1,30 | 7,26 × 1,36
text: <PROJEKTCODE> | links 2,50 | grundlinie 3,19 | 48 pt fett
text: Stand | links 2,50 | grundlinie 5,73 | 10 pt
===
titel: Excel
---
logo: Logo | rechts 1,50 | oben 1,10 | 7,79 × 1,32
text: <PROJEKTCODE> | links 2,45 | grundlinie 3,15 | 48 pt fett
text: Stand | links 1,81 | grundlinie 6,27 | 11 pt
balken: Leistungsphase | von 6,83 bis 7,70`);
	assert.deepEqual(x.problems, []);
	assert.deepEqual(x.variants.map((v) => v.title), ["Word", "Excel"]);
	const [logo, code, stand, bar] = x.diffs;
	near(logo.dx, 2.3);
	near(logo.dy, -2);
	near(logo.dw, 5.3);
	assert.equal(logo.over, true);
	assert.equal(code.over, false);
	near(stand.dx, -6.9);
	near(stand.dsize, PT_MM);
	assert.deepEqual([stand.overX, stand.overY, stand.overSize], [true, true, true]);
	assert.equal(bar.missing, 0);
	const same = pageDiff(x.variants[0], x.variants[0], 1);
	assert.ok(same.every((d) => !d.over));
});

test("type: levels with sizes, styles, sample from use, scale", () => {
	const x = parseType(`titel: Schriftgrößen in Plänen
schrift: Arial
massstab: 1:100
---
Große Texte | 5 mm | | Petrikirchhof
Plantitel | 3 mm | fett | Grundriss EG
Fließtext | 11 | kursiv grau |
# Kommentar`);
	assert.deepEqual(x.problems, []);
	assert.equal(x.opts.scale, 100);
	assert.equal(x.opts.font, "Arial");
	const [a, b, c] = x.parts[0].levels;
	assert.deepEqual([a.size, a.unit, a.sizeText, a.sample, a.weight], [5, "mm", "5 mm", "Petrikirchhof", 400]);
	assert.deepEqual([b.weight, b.style], [700, "fett"]);
	assert.deepEqual([c.unit, c.sizeText, c.italic, c.gray, c.sample, c.sampleFromUse], ["pt", "11 pt", true, true, "Fließtext", true]);
	near(c.size, 11 * PT_MM);
});

test("type: problems and comparison of two variants", () => {
	const bad = parseType("massstab: 100\n---\nFehler | groß | |\nX | 2 mm | dick | y");
	assert.equal(bad.problems.length, 3);
	const x = parseType("titel: Word ↔ Excel\nvergleich: ja\n---\ntitel: Word\n---\nBauvorhaben | 11 pt | fett |\nStand | 10 pt | |\nFußzeile | 8 pt | |\n===\ntitel: Excel\n---\nBauvorhaben | 12 pt | fett |\nStand | 10 pt | |\nFußzeile | 10 pt | grau |\nLeistungsphase | 11 pt | fett |");
	assert.deepEqual(x.problems, []);
	assert.deepEqual(x.rows.map((r) => [r.use, r.over]), [["Bauvorhaben", true], ["Stand", false], ["Fußzeile", true], ["Leistungsphase", true]]);
	near(x.rows[0].dsize / PT_MM, 1);
	assert.equal(x.rows[2].styleDiff, true);
	assert.equal(x.rows[3].a, undefined);
});
