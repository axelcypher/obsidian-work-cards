// Options above, text below: which lines are which, also when a text looks like options.
import { test } from "node:test";
import assert from "node:assert/strict";
import { OptionReader, parseHeader, splitBlock, splitSource, trimBlankLines } from "../build/test/core.mjs";

const known = (key) => ["titel", "quelle"].includes(key);
const split = (...lines) => {
	const { header, body, bodyLine } = splitSource(lines.join("\n"), known);
	return [header, body, bodyLine];
};

test("one line that is no option makes everything above --- text", () => {
	assert.deepEqual(split("titel: A", "# Kommentar", "", "quelle: B", "---", "Text"), ["titel: A\n# Kommentar\n\nquelle: B", "Text", 6]);
	for (const line of ["Von: Bob", "titel", "titel:A", "Sehr geehrte Damen"]) assert.deepEqual(split("titel: A", line, "---", "Text"), [null, `titel: A\n${line}\n---\nText`, 1], line);
	assert.deepEqual(split("# nur ein Kommentar", "---", "Text")[0], null);
});

test("between two --- everything is an option, a single --- is part of the text", () => {
	assert.deepEqual(split("", "---", "Von: Bob", "---", "Text", "---"), ["Von: Bob", "Text\n---", 5]);
	assert.deepEqual(split("---", "Text")[0], null);
});

test("blank lines around a text go, those inside and the indentation stay", () => {
	assert.equal(trimBlankLines("\n  eins\n\nzwei\n \n"), "  eins\n\nzwei");
	assert.equal(trimBlankLines("eins\n"), "eins");
	assert.equal(trimBlankLines("\n \n"), "");
});

test("=== separates any number of parts, but not inside a code block", () => {
	const parts = (...lines) => splitBlock(lines.join("\n"), known, known).parts.map((p) => [p.header, p.body]);
	assert.deepEqual(parts("A", "===", "titel: X", "---", "B", "  ====  ", "C"), [[null, "A"], ["titel: X", "B"], [null, "C"]]);
	assert.deepEqual(parts("```", "===", "```", "===", "~~~~", "~~~", "===", "~~~~"), [[null, "```\n===\n```"], [null, "~~~~\n~~~\n===\n~~~~"]]);
});

test("an option given twice or misspelt is reported, the first value counts", () => {
	const { entries, problems } = parseHeader('titel: "A: B"\nTitle: C\ntitell: D\nohne Wert\nquelle:');
	const r = new OptionReader(entries, { title: ["titel", "title"], source: ["quelle"] });
	assert.deepEqual([r.text("title"), r.text("source"), r.has("source")], ["A: B", undefined, true]);
	assert.deepEqual(problems.map((p) => p.slice(0, 7)), ["Zeile 4"]);
	assert.deepEqual(r.problems.map((p) => p.split("“")[0]), ["„title", "unbekannte Option „titell"]);
});
