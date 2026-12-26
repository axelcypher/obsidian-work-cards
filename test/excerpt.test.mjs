import { test } from "node:test";
import assert from "node:assert/strict";
import { parseExcerpt, splitSource, formatDate, hostOf, EXCERPT_OPTIONS, OptionReader } from "../build/test/core.mjs";

const D = { copy: true, lines: 0 };
const known = OptionReader.knows(EXCERPT_OPTIONS);

test("block without options is all text", () => {
	const x = parseExcerpt("Erste Zeile\n\nDritte Zeile\n", D);
	assert.equal(x.body, "Erste Zeile\n\nDritte Zeile");
	assert.equal(x.opts.kind, "text");
	assert.equal(x.opts.format, "text");
	assert.equal(x.lineCount, 3);
	assert.deepEqual(x.problems, []);
});

test("short form: known keys above --- are options", () => {
	const x = parseExcerpt("titel: AW: Raumplanung\nautor: M. Beispiel\nart: mail\n---\nHallo zusammen", D);
	assert.equal(x.opts.title, "AW: Raumplanung");
	assert.equal(x.opts.author, "M. Beispiel");
	assert.equal(x.opts.kind, "mail");
	assert.equal(x.opts.color, "blue");
	assert.equal(x.body, "Hallo zusammen");
});

test("short form: e-mail header lines are text, not options", () => {
	const src = "Von: Max\nAn: Team\n---\nText";
	const s = splitSource(src, known);
	assert.equal(s.header, null);
	assert.equal(parseExcerpt(src, D).body, src);
});

test("--- inside the text stays text", () => {
	const x = parseExcerpt("Absatz eins\n---\nAbsatz zwei", D);
	assert.equal(x.body, "Absatz eins\n---\nAbsatz zwei");
});

test("explicit form reports unknown options", () => {
	const x = parseExcerpt("---\ntitel: Test\nfarbe: blau\nfoo: bar\n---\nText", D);
	assert.equal(x.opts.title, "Test");
	assert.equal(x.opts.color, "blue");
	assert.equal(x.problems.length, 1);
	assert.match(x.problems[0], /unbekannte Option „foo“/);
});

test("English spellings and quotes", () => {
	const x = parseExcerpt('title: "Quoted: yes"\nkind: quote\nsource: [[Leitfaden]]\n---\nZitat', D);
	assert.equal(x.opts.title, "Quoted: yes");
	assert.equal(x.opts.kind, "zitat");
	assert.equal(x.opts.source, "[[Leitfaden]]");
});

test("invalid values fall back and are reported", () => {
	const x = parseExcerpt("---\nart: brief\nzeilen: viele\nkopieren: vielleicht\nlink: example.org\n---\nText", D);
	assert.equal(x.opts.kind, "text");
	assert.equal(x.opts.lines, 0);
	assert.equal(x.opts.copy, true);
	assert.equal(x.opts.url, undefined);
	assert.equal(x.problems.length, 4);
});

test("kind sets format: code and log are monospace without wrapping", () => {
	const x = parseExcerpt("art: log\n---\na == b\n...", D);
	assert.equal(x.opts.format, "mono");
	assert.equal(x.opts.wrap, false);
	assert.deepEqual(x.lines[0], { gap: false, segments: [{ mark: false, text: "a == b" }] });
	assert.deepEqual(x.lines[1], { gap: true });
});

test("highlights and omissions in the text format", () => {
	const x = parseExcerpt("vorher ==wichtig== nachher\n[…]\n==ganz==", D);
	assert.deepEqual(x.lines[0], { gap: false, segments: [{ mark: false, text: "vorher " }, { mark: true, text: "wichtig" }, { mark: false, text: " nachher" }] });
	assert.deepEqual(x.lines[1], { gap: true });
	assert.deepEqual(x.lines[2], { gap: false, segments: [{ mark: true, text: "ganz" }] });
	assert.equal(x.plain, "vorher wichtig nachher\n[…]\nganz");
});

test("markdown format keeps the source for rendering and copying", () => {
	const x = parseExcerpt("format: markdown\n---\n**fett**\n- Punkt", D);
	assert.equal(x.opts.format, "markdown");
	assert.deepEqual(x.lines, []);
	assert.equal(x.plain, "**fett**\n- Punkt");
});

test("defaults from the settings, overridden per block", () => {
	assert.equal(parseExcerpt("Text", { copy: false, lines: 8 }).opts.copy, false);
	assert.equal(parseExcerpt("Text", { copy: false, lines: 8 }).opts.lines, 8);
	const x = parseExcerpt("kopieren: ja\nzeilen: 0\n---\nText", { copy: false, lines: 8 });
	assert.equal(x.opts.copy, true);
	assert.equal(x.opts.lines, 0);
});

test("dates and hosts", () => {
	assert.equal(formatDate("2026-12-03"), "03.12.2026");
	assert.equal(formatDate("2026-12-03 14:30"), "03.12.2026, 14:30");
	assert.equal(formatDate("Dezember 2026"), "Dezember 2026");
	assert.equal(hostOf("https://www.example.org/a/b"), "example.org");
});
