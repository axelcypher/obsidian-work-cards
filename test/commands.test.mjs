// The editor commands are the only part of the plugin that writes into notes. Whatever they insert or
// turn into a card: everything around it stays as it was, and the note gets one complete block.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { CARDS, edit, start } from "./app.mjs";
import { findFences, parseExcerpt, parseSchema, parseTree } from "../build/test/core.mjs";

const D = { copy: true, lines: 0 };
const { plugin, app } = await start();

/** Runs a command the way Obsidian does (asks first whether it fits here). Null if it is not offered. */
function run(id, marked, p = plugin) {
	const editor = edit(marked);
	const before = editor.getValue();
	const command = p.commands[id];
	if (command.editorCallback) command.editorCallback(editor);
	else {
		const offered = command.editorCheckCallback(true, editor);
		assert.equal(editor.getValue(), before, "asking whether the command fits must not write");
		if (!offered) return null;
		command.editorCheckCallback(false, editor);
	}
	return editor.marked();
}

/** The code blocks of a note as `[name, text]`, the way Obsidian hands them to the plugin. */
function blocks(note) {
	const lines = note.replace("‸", "").split("\n");
	return findFences(lines).map((f) => [f.info, lines.slice(f.start + 1, f.end).join("\n")]);
}

const BEFORE = "---\ntags: [a]\n---\n# Überschrift  \n\n- [ ] Aufgabe: $& und $1\n\n```js\nlet a;\n```\n";
const AFTER = "\nLetzte Zeile\t\n\n";

describe("inserting an empty block", () => {
	const names = CARDS.map((c) => c.blocks[0]);
	const inserts = Object.keys(plugin.commands).filter((id) => id.startsWith("insert-"));

	test("there is one command per card", () => {
		assert.deepEqual(inserts.map((id) => blocks(run(id, "‸"))[0][0]).sort(), [...names].sort());
	});

	for (const id of inserts)
		test(`${id}: takes an empty line, goes below a line with text, cursor inside`, () => {
			for (const [here, kept] of [["‸", ""], ["  ‸ ", ""], ["Text ‸mitten", "Text mitten\n"]]) {
				const note = run(id, BEFORE + here + AFTER);
				assert.ok(note.startsWith(BEFORE + kept), here);
				assert.ok(note.endsWith(AFTER), here);
				const block = note.slice(BEFORE.length + kept.length, -AFTER.length);
				assert.match(block, /^```\p{L}+\n[^]*‸[^]*\n```$/u);
				assert.equal(blocks(note).length, 2);
			}
		});

	test("the settings decide the name of the excerpt block", async () => {
		const english = (await start({ data: { excerptBlock: "excerpt" } })).plugin;
		assert.equal(blocks(run("insert-excerpt", "‸", english))[0][0], "excerpt");
		assert.equal(blocks(run("insert-excerpt", "«Text»", english))[0][0], "excerpt");
	});
});

describe("wrapping a selection in an excerpt", () => {
	/** The text the card shows for what was selected. */
	const shown = (selected, before = BEFORE, after = AFTER) => {
		const note = run("insert-excerpt", `${before}«${selected}»${after}`).replace("‸", "");
		assert.ok(note.startsWith(before) && note.endsWith(after), note);
		const found = blocks(note).slice(blocks(before).length);
		assert.equal(found.length, 1, note);
		assert.equal(found[0][0], "auszug");
		return parseExcerpt(found[0][1], D).plain;
	};

	test("inside a list item the whole block keeps the indentation of the item", () => {
		assert.equal(run("insert-excerpt", "- A\n  «eins\n  zwei»\n- B").replace("‸", ""), "- A\n  ```auszug\n  eins\n  zwei\n  ```\n- B");
	});

	test("the card shows exactly the selected lines", () => {
		for (const text of ["Eine Zeile", "Zwei\n\nAbsätze mit „Ümläuten“, $& und | Strich", "  eingerückt\n\tTab", "Von: Alice\nAn: Bob\n---\nHallo"]) assert.equal(shown(text), text);
	});

	test("code blocks inside the selection stay inside", () => {
		for (const text of ["```js\nx\n```", "````md\n```\nx\n```\n````", "~~~\nx\n~~~", "Text\n   ```\nx\n   ```\nText", "> ```\n> x\n> ```"]) assert.equal(shown(text), text);
	});

	test("the line break after the last selected line stays outside when a blank line follows", () => {
		assert.equal(shown("Absatz\n", BEFORE, "\nNächster Absatz\n"), "Absatz");
	});

	// A triple click and Shift+Down select a line with its line break.
	test("whole lines with the line break, text right below", () => {
		assert.equal(shown("Absatz\n", BEFORE, "Nächste Zeile\n"), "Absatz");
	});
	test("a sentence in the middle of a line", () => {
		assert.equal(shown("Dieser Satz.", `${BEFORE}Ein Satz. `, " Noch ein Satz.\n"), "Dieser Satz.");
	});
});

describe("making a schema card from a selection", () => {
	const make = (selected, before = BEFORE, after = AFTER) => run("insert-schema", `${before}«${selected}»${after}`);

	test("the card takes the place of the selected lines, cursor below the options", () => {
		assert.equal(make("MSA 261203 Lageplan\n  <PRJCODE> <DATUM> <NAME>"), `${BEFORE}\`\`\`schema\ntitel: \nmuster: <PRJCODE> <DATUM> <NAME>\nbeispiel: MSA 261203 Lageplan\n---\n‸\n\`\`\`${AFTER}`);
		assert.equal(make("MSA 261203 Lageplan"), `${BEFORE}\`\`\`schema\ntitel: \nmuster: ‸\nbeispiel: MSA 261203 Lageplan\n---\n\n\`\`\`${AFTER}`);
	});

	test("whole lines with the line break, text right below", () => {
		assert.deepEqual(blocks(make("<A> <B>\n", "", "Nächste Zeile\n")), [["schema", "titel: \nmuster: <A> <B>\nbeispiel: \n---\n"]]);
	});
});

describe("turning an existing code block into a card", () => {
	const note = (block) => `${BEFORE}${block}\n${AFTER}`;
	/** What a conversion does to a block; the rest of the note must stay. Null if it is not offered. */
	const convert = (id, block) => {
		const out = run(id, note(block))?.replace("‸", "");
		if (out === undefined) return null;
		assert.ok(out.startsWith(BEFORE) && out.endsWith(`\n${AFTER}`), out);
		return out.slice(BEFORE.length, -`\n${AFTER}`.length);
	};

	test("excerpt: only the opening line changes, code stays monospaced", () => {
		assert.equal(convert("convert-code-block", "```\nHallo ‸$&\n\n---\nTschüss\n```"), "```auszug\nHallo $&\n\n---\nTschüss\n```");
		assert.equal(convert("convert-code-block", "~~~~Text\n```\nx‸\n```\n~~~~"), "~~~~auszug\n```\nx\n```\n~~~~");
		const js = convert("convert-code-block", "  ```js {1,2}\n  titel: 1\n  ---‸\n  ```");
		assert.equal(js, "  ```auszug\n  art: code\n  ---\n  titel: 1\n  ---\n  ```");
		const x = parseExcerpt("art: code\n---\ntitel: 1\n---", D);
		assert.deepEqual([x.opts.format, x.plain], ["mono", "titel: 1\n---"]);
	});

	test("the cursor may stand on either fence", () => {
		assert.equal(convert("convert-code-block", "‸```\nx\n```"), "```auszug\nx\n```");
		assert.equal(convert("convert-code-block", "```\nx\n```‸"), "```auszug\nx\n```");
	});

	test("outside of a code block and inside a card of the same kind nothing is offered", () => {
		for (const id of ["convert-code-block", "convert-schema", "convert-tree"]) {
			assert.equal(run(id, `${BEFORE}Te‸xt${AFTER}`), null, id);
			assert.equal(run(id, "‸"), null, id);
			assert.equal(run(id, "```Code``` ist kein ‸Block\n"), null, id);
		}
		for (const name of ["auszug", "excerpt", "Auszug"]) assert.equal(convert("convert-code-block", `\`\`\`${name}\n‸x\n\`\`\``), null, name);
		for (const name of ["ordner", "tree"]) assert.equal(convert("convert-tree", `\`\`\`${name}\n‸x\n\`\`\``), null, name);
		assert.equal(convert("convert-schema", "```schema\n‸x\n```"), null);
	});

	test("schema: also a card with the English name is left alone", () => {
		assert.equal(convert("convert-schema", "```naming\nmuster: <A> <B>\n---\nA: ‸eins\n```"), null);
	});

	test("schema: the line with <…> is the pattern, all other lines become examples", () => {
		const out = convert("convert-schema", "````text\nMSA 261203 Lageplan\n<PRJCODE> <DATUM> <NAME>\n\nM14 261204 Schnitt $&‸\n````");
		const [[name, source]] = blocks(out);
		assert.equal(name, "schema");
		const x = parseSchema(source, D);
		assert.deepEqual([x.opts.pattern, x.opts.examples], ["<PRJCODE> <DATUM> <NAME>", ["MSA 261203 Lageplan", "M14 261204 Schnitt $&"]]);
		assert.deepEqual(x.problems, []);
		assert.equal(out, "````schema\nmuster: <PRJCODE> <DATUM> <NAME>\nbeispiel: MSA 261203 Lageplan\nbeispiel: M14 261204 Schnitt $&\n---\n\n````");
	});

	test("schema: a block without its closing fence loses no line", () => {
		const out = run("convert-schema", "```\n<A> <B>\nx ‸y\n\nLetzter Absatz").replace("‸", "");
		assert.match(out, /Letzter Absatz/);
	});

	test("schema: a block in a list item keeps its indentation", () => {
		const out = convert("convert-schema", "- Punkt\n  ```\n  <A> <B>\n  x ‸y\n  ```");
		assert.deepEqual(out.split("\n").filter((l) => l.trim() && !/^(- | {2})/.test(l)), []);
	});

	test("tree: a code block only gets the new name", () => {
		assert.equal(convert("convert-tree", "```text\nA/\n  ‸B/\n```"), "```ordner\nA/\n  B/\n```");
		assert.equal(convert("convert-tree", "  ~~~~\n  A/\n```\n  ‸B/\n  ~~~~"), "  ~~~~ordner\n  A/\n```\n  B/\n  ~~~~");
	});

	test("tree: a list is wrapped with all its levels, neighbouring text stays outside", () => {
		const out = run("convert-tree", "Text\n- A\n  * B.pdf\n\t+ ‸C/ D\n- E\n\n- F\nText").replace("‸", "");
		assert.equal(out, "Text\n```ordner\ntitel: \n---\n- A\n  * B.pdf\n\t+ C/ D\n- E\n```\n\n- F\nText");
		const names = (nodes) => nodes.map((n) => [n.name, ...names(n.children)]);
		assert.deepEqual(names(parseTree(blocks(out)[0][1], D).parts[0].nodes), [["A", ["B.pdf"], ["C/ D"]], ["E"]]);
	});
});

describe("context menu", () => {
	/** Opens the menu and picks the only entry of the plugin. */
	const menu = (marked) => {
		const editor = edit(marked);
		const items = [];
		const item = { setTitle: (title) => ((item.title = title), item), setIcon: () => item, setSection: () => item, onClick: (pick) => ((item.pick = pick), item) };
		app.workspace.trigger("editor-menu", { addItem: (fill) => void items.push(fill(item)) }, editor);
		if (!items.length) return null;
		assert.equal(items.length, 1);
		item.pick();
		return [item.title, editor.getValue()];
	};

	test("wraps a selection, converts a block, offers nothing in plain text or in an excerpt", () => {
		assert.deepEqual(menu("a\n«b»\nc"), ["Als Textauszug einpacken", "a\n```auszug\nb\n```\nc"]);
		assert.deepEqual(menu("```\nb‸\n```"), ["In Textauszug umwandeln", "```auszug\nb\n```"]);
		assert.equal(menu("a‸"), null);
		assert.equal(menu("```auszug\n‸b\n```"), null);
	});
});
