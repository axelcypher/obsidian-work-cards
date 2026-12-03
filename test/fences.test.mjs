import { test } from "node:test";
import assert from "node:assert/strict";
import { findFences, fenceAt, fenceFor, wrapExcerpt, convertedOpening, isExcerptFence, excerptTemplate, parseExcerpt } from "../build/test/core.mjs";

test("finds fenced blocks, also with tildes and longer fences", () => {
	const lines = ["Text", "```js", "a()", "```", "", "~~~~", "```", "~~~~", "````auszug", "x", "````"];
	const f = findFences(lines);
	assert.equal(f.length, 3);
	assert.deepEqual([f[0].start, f[0].end, f[0].info], [1, 3, "js"]);
	assert.deepEqual([f[1].start, f[1].end], [5, 7]);
	assert.ok(isExcerptFence(f[2]));
	assert.equal(fenceAt(lines, 2).start, 1);
	assert.equal(fenceAt(lines, 0), null);
});

test("wrapping picks a longer fence when the text contains one", () => {
	assert.equal(fenceFor("kein Codeblock"), "```");
	assert.equal(fenceFor("```js\nx\n```"), "````");
	assert.equal(wrapExcerpt("Zeile\n", "auszug"), "```auszug\nZeile\n```");
	assert.equal(wrapExcerpt("```\nx\n```", "auszug"), "````auszug\n```\nx\n```\n````");
});

test("converting: text blocks get the new name, code keeps monospace", () => {
	const [plain] = findFences(["```", "x", "```"]);
	assert.deepEqual(convertedOpening(plain, "auszug"), ["```auszug"]);
	const [js] = findFences(["```js", "x", "```"]);
	assert.deepEqual(convertedOpening(js, "auszug"), ["```auszug", "art: code", "---"]);
});

test("the template's empty options are harmless", () => {
	const t = excerptTemplate("auszug");
	const inner = t.text.split("\n").slice(1, -1).join("\n");
	const x = parseExcerpt(inner + "Text", { copy: true, lines: 0 });
	assert.equal(x.opts.title, undefined);
	assert.deepEqual(x.problems, []);
	assert.equal(x.body, "Text");
	assert.equal(t.text.split("\n")[t.cursorLine], "");
});

test("schema template and conversion take the line with <…> as pattern", async () => {
	const { schemaTemplate, schemaFromFence, parseSchema } = await import("../build/test/core.mjs");
	const t = schemaTemplate("<PRJCODE> <DATUM> <NAME>\nHSA 261203 Lageplan");
	assert.match(t.text, /muster: <PRJCODE> <DATUM> <NAME>\nbeispiel: HSA 261203 Lageplan/);
	const lines = ["```", "<PRJCODE> <DATUM> <NAME>", "HSA 261203 Lageplan", "```"];
	const out = schemaFromFence(lines, findFences(lines)[0]);
	assert.deepEqual(out, ["```schema", "muster: <PRJCODE> <DATUM> <NAME>", "beispiel: HSA 261203 Lageplan", "---", "", "```"]);
	const x = parseSchema(out.slice(1, -1).join("\n"), { copy: true });
	assert.equal(x.examples[0].pieces.length > 0, true);
});
