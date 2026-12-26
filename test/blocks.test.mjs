// The code blocks as the plugin draws them in a note: the documented examples work, a broken line stays
// the problem of that line, text from a note stays text, and clicks do what the card says.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Setting, button, clipboard, draw as drawOn, notices, start } from "./app.mjs";
import { findFences } from "../build/test/core.mjs";

const { app, plugin } = await start();

const draw = (name, source, { on = plugin } = {}) => drawOn(on, name, source);
const visible = (e) => !e || (!e.hidden && visible(e.parentNode));
const settled = () => new Promise((done) => setImmediate(done));

/** Every card block of the README, as `[name, lines, line in the README]`. */
const EXAMPLES = (() => {
	const lines = fs.readFileSync(new URL("../README.md", import.meta.url), "utf8").split(/\r?\n/);
	const inside = findFences(lines).filter((f) => f.info === "markdown").flatMap((f) => {
		const own = lines.slice(f.start + 1, f.end);
		return findFences(own).map((g) => [g.info, own.slice(g.start + 1, g.end), f.start + g.start + 2]);
	});
	return inside.filter(([name]) => plugin.blocks[name]);
})();

describe("documented examples", () => {
	test("the README shows every card", () => {
		assert.deepEqual([...new Set(EXAMPLES.map(([name]) => name))].sort(), ["ablauf", "auszug", "farben", "ordner", "regel", "schema", "schrift", "seite", "vorlagen"]);
	});

	for (const [name, lines, at] of EXAMPLES)
		test(`README line ${at}: ${name} without a problem, also with Windows line ends`, () => {
			const page = draw(name, lines);
			assert.deepEqual(notices(page), []);
			assert.doesNotMatch(page.textContent, /passt nicht|angegeben|fehlgeschlagen/);
			assert.equal(draw(name, lines.join("\r\n")).textContent, page.textContent);
		});
});

describe("broken blocks", () => {
	const JUNK = ["", "---", "===", "| | | |", "x:", "<", "[[", "`", "{", "\\", "0", "-1", "÷ 0", "100 %", "<img src=x onerror=alert(1)>", `${"\t".repeat(9)}x`, "zeilen: viele", "spalten: 0", "muster: <A><A>[<B>]", "format: 0 × 0", "massstab: 1:0", "text: x | links | grundlinie 1 | 0 pt", "[[a]]: b"];

	test("whatever stands in one line, the card is drawn and says nothing senseless", { timeout: 120_000 }, () => {
		for (const [name, lines, at] of EXAMPLES)
			for (let i = 0; i < lines.length; i++) {
				if (/^muster:/.test(lines[i])) continue; // see the next test
				for (const junk of JUNK) {
					const { textContent } = draw(name, lines.toSpliced(i, 1, junk));
					assert.doesNotMatch(textContent, /fehlgeschlagen|undefined|NaN|Infinity|\[object/, `README line ${at + 1 + i}: ${junk}`);
				}
			}
	});

	test("a schema without its pattern says so once and not for every example", () => {
		const page = draw("schema", ["titel: Neu", "beispiel: MSA 261203", "---"]);
		assert.match(notices(page)[0], /muster fehlt/);
		assert.doesNotMatch(page.textContent, /undefined/);
	});

	test("an empty block of every kind draws a card", () => {
		for (const name of Object.keys(plugin.blocks)) {
			const page = draw(name, "");
			assert.equal(page.childNodes.length, 1, name);
			assert.doesNotMatch(page.textContent, /fehlgeschlagen/, name);
		}
	});

	test("a misspelt option is named, the rest of the card stays", () => {
		for (const [name, lines, at] of EXAMPLES) {
			const own = lines.indexOf("---");
			const [head, body] = own < 0 ? [[], lines] : [lines.slice(0, own), lines.slice(own + 1)];
			const page = draw(name, ["---", ...head, "titell: Tippfehler", "---", ...body]);
			const [notice, ...more] = notices(page);
			assert.match(notice, /„titell“/, `README line ${at}`);
			assert.deepEqual(more, []);
			assert.equal(page.textContent.replace(notice, ""), draw(name, lines).textContent, `README line ${at}`);
		}
	});
});

describe("text from a note stays text", () => {
	const HTML = "<img src=x onerror=alert(1)>";

	test("HTML in any line is shown as written", () => {
		// The page of the tests throws when anything sets HTML; the card would then say "fehlgeschlagen".
		for (const [name, lines] of EXAMPLES) {
			const page = draw(name, lines.map((l) => (/^(---|===|\s*…|)$/.test(l) ? l : `${l} ${HTML}`)));
			assert.doesNotMatch(page.textContent, /fehlgeschlagen/, name);
			assert.match(page.textContent, /img src=x onerror=alert\(1\)/, name);
		}
	});

	test("an excerpt links only to web addresses", () => {
		const links = (link) => draw("auszug", [`link: ${link}`, "---", "Text"]).querySelectorAll("a").map((a) => [a.getAttribute("href"), a.textContent]);
		assert.deepEqual(links("https://www.example.test/a?b#c"), [["https://www.example.test/a?b#c", "example.test"]]);
		for (const link of ["javascript:alert(1)", " JavaScript:alert(1)", "file:///etc/passwd", "www.example.test", "//example.test"]) assert.deepEqual(links(link), [], link);
	});
});

describe("clicks on a card", () => {
	/** What a click puts on the clipboard. */
	const copied = async (element, details) => {
		clipboard.length = 0;
		element.fire("click", details);
		await settled();
		return clipboard.join();
	};

	test("the copy button copies the text of the card, not its marks", async () => {
		const example = (name) => EXAMPLES.findLast(([n]) => n === name)[1];
		const copy = (name, label, lines = example(name)) => copied(button(draw(name, lines), label));
		assert.equal(await copy("auszug", "Text kopieren"), "Hallo zusammen,\n\nder Besprechungsraum 2 ist ab dem 12.01. nur noch vormittags frei.\n[…]\nViele Grüße");
		assert.equal(await copy("schema", "Muster kopieren"), "<PRJCODE> [BAUA] <PLANNR> <DATUM> <PLANNAME>");
		assert.equal(await copy("regel", "Regel kopieren"), "Alles Eingereichte bekommt BAUA\n\nAlles, was eingereicht wird, erhält im Dateinamen einheitlich `BAUA`, nicht `GP`.");
		assert.equal(await copy("farben", "Farbwerte kopieren", ["#abc | Grau | [[a|b]]", "rgb(1, 2, 3) ≈ 010203"]), "#AABBCC | Grau | [[a|b]]\n#010203 ≈ #010203");
		assert.equal(await copy("ordner", "Pfade kopieren"), ["Planung\\", "Planung\\01 Grundlagenermittlung\\", "Planung\\01 Grundlagenermittlung\\_archiv\\", "Planung\\01 Grundlagenermittlung\\Bestand\\", "Planung\\01 Grundlagenermittlung\\pdf\\", "Planung\\<KÜRZEL> GRZ GFZ.xlsm", "Planung\\Wohnflächen.xlsx"].map((p) => `<KÜRZEL> <Kurzbeschreibung>\\${p}`).join("\n"));
		assert.equal(await copy("ablauf", "Als Text kopieren", ["Prüfung: abhaken", "  - Mengen", "? Ohne Auftrag", "  ja: Stempel", "  nein: weiter", "! kumuliert", "Scan"]), "1. Prüfung: abhaken\n   - Mengen\n? Ohne Auftrag\n  ja: Stempel\n  nein: weiter\n   ! kumuliert\n2. Scan");
	});

	test("the explanation of a decision is copied, too", async () => {
		const page = draw("ablauf", ["? Mit Auftrag", "  Gilt ab 500 Euro", "  ja: Stempel"]);
		assert.match(page.textContent, /Gilt ab 500 Euro/);
		assert.match(await copied(button(page, "Als Text kopieren")), /Gilt ab 500 Euro/);
	});

	test("a colour value copies as hex, with Shift and from the RGB value as rgb()", async () => {
		const page = draw("farben", "#767171 | Grau");
		assert.equal(await copied(button(page, "#767171")), "#767171");
		assert.equal(await copied(button(page, "#767171"), { shiftKey: true }), "rgb(118, 113, 113)");
		assert.equal(await copied(button(page, "RGB 118 113 113")), "rgb(118, 113, 113)");
	});

	test("folders close and open, einklappen decides how they start", () => {
		const tree = ["A/", "  B/", "    C.pdf", "  D/"];
		const states = (page) => page.querySelectorAll("[aria-expanded]").map((e) => e.getAttribute("aria-expanded"));
		const page = draw("ordner", tree);
		assert.deepEqual(states(page), ["true", "true"]);
		button(page, "auf- oder zuklappen").fire("click");
		assert.deepEqual(states(page), ["false", "true"]);
		page.block.render(); // a changed setting draws the card again
		assert.deepEqual(states(page), ["false", "true"]);
		button(page, "auf- oder zuklappen").fire("click");
		assert.deepEqual(states(page), ["true", "true"]);
		assert.deepEqual(["1", "2", "3"].map((n) => states(draw("ordner", [`einklappen: ${n}`, "---", ...tree]))), [["false", "false"], ["true", "false"], ["true", "true"]]);
	});

	test("a rule in one line opens and closes", () => {
		const page = draw("regel", ["titel: Kurz", "ansicht: zeile", "---", "Text"]);
		const head = page.querySelector("[aria-expanded]");
		const open = () => head.getAttribute("aria-expanded");
		assert.equal(open(), "false");
		head.fire("click");
		assert.equal(open(), "true");
		page.block.render();
		assert.equal(page.querySelector("[aria-expanded]").getAttribute("aria-expanded"), "true");
	});

	test("a link in a card opens from the note it stands in, with Ctrl in a new tab", () => {
		app.workspace.opened.length = 0;
		const link = draw("vorlagen", ["VOR Brief.dotx", "details: [[Ordner/Vorlagen#4.2 Brief|hier]]"]).querySelector("a");
		link.fire("click");
		link.fire("click", { ctrlKey: true });
		assert.deepEqual(app.workspace.opened, [["Ordner/Vorlagen#4.2 Brief", "Ordner/Notiz.md", false], ["Ordner/Vorlagen#4.2 Brief", "Ordner/Notiz.md", true]]);
	});
});

describe("template card", () => {
	const TEMPLATES = ["a.dotx|fertig|Alpha", "b.dotx|alt|Alpha", "c.xltx|fertig|Beta", "d.xltx||", "e.pdf|weit|Beta", "f.dotx|fertig|", "g.zip||Alpha"].map((t) => t.split("|"));
	const source = (list, options = []) => [...options, "titel: T", "---", ...list.flatMap(([file, status, app]) => [file, `status: ${status}`, `app: ${app}`, ""])];
	const files = (page) => page.all().filter((e) => TEMPLATES.some(([file]) => e.title === file) && visible(e)).map((e) => e.title);

	test("the filter combines status, program and app; a second click takes it back", () => {
		const page = draw("vorlagen", source(TEMPLATES));
		assert.equal(files(page).length, 7);
		button(page, "fertig").fire("click");
		assert.deepEqual(files(page), ["a.dotx", "c.xltx", "f.dotx"]);
		button(page, "Word").fire("click");
		assert.deepEqual(files(page), ["a.dotx", "f.dotx"]);
		button(page, "Alpha").fire("click");
		assert.deepEqual(files(page), ["a.dotx"]);
		page.block.render();
		assert.deepEqual(files(page), ["a.dotx"], "the filter survives drawing again");
		button(page, "Beta").fire("click");
		assert.deepEqual(files(page), []);
		for (const chip of ["Beta", "Word", "fertig"]) button(page, chip).fire("click");
		assert.equal(files(page).length, 7);
	});

	test("the filter bar appears from seven templates on and can be switched off", () => {
		assert.ok(button(draw("vorlagen", source(TEMPLATES)), "Word"));
		assert.equal(button(draw("vorlagen", source(TEMPLATES.slice(1))), "Word"), undefined);
		assert.equal(button(draw("vorlagen", source(TEMPLATES, ["filter: nein"])), "Word"), undefined);
	});

	test("groups keep every template once, those without a value last", () => {
		const order = (by, view) => files(draw("vorlagen", source(TEMPLATES, [`gruppieren: ${by}`, `ansicht: ${view}`])));
		for (const view of ["kacheln", "tabelle"]) {
			assert.deepEqual(order("status", view), ["a.dotx", "c.xltx", "f.dotx", "e.pdf", "b.dotx", "d.xltx", "g.zip"]);
			assert.deepEqual(order("programm", view), ["a.dotx", "b.dotx", "f.dotx", "c.xltx", "d.xltx", "e.pdf", "g.zip"]);
			assert.deepEqual(order("app", view), ["a.dotx", "b.dotx", "g.zip", "c.xltx", "e.pdf", "d.xltx", "f.dotx"]);
		}
	});
});

describe("settings", () => {
	const TEXT = ["1", "2", "3", "4"];
	const cut = "Ganzen Text zeigen · 4 Zeilen";

	test("a change is saved and redraws the open cards; what stands in a block goes first", async () => {
		const { plugin: own } = await start({ data: { collapseLines: 3 } });
		own.settingTab.display();
		const change = (name, value) => Setting.rows[name].change(value);
		const plain = draw("auszug", TEXT, { on: own });
		const set = draw("auszug", ["kopieren: ja", "zeilen: 0", "---", ...TEXT], { on: own });
		const closed = draw("auszug", TEXT, { on: own });
		closed.block.onunload();
		assert.ok(button(plain, "Text kopieren") && button(plain, cut));
		assert.equal(button(set, cut), undefined);

		await change("Kopierknopf zeigen", false);
		await change("Lange Auszüge kürzen ab", " 4 ");
		assert.deepEqual([own.data.copyButton, own.data.collapseLines, own.data.excerptBlock], [false, 4, "auszug"]);
		assert.deepEqual([button(plain, "Text kopieren"), button(plain, cut)], [undefined, undefined]);
		assert.ok(button(set, "Text kopieren"));
		assert.ok(button(closed, "Text kopieren"), "a closed card is not drawn any more");
	});

	test("every setting is saved under its own name", async () => {
		const { plugin: own } = await start();
		own.settingTab.display();
		const before = { ...own.settings };
		const NEW = { "Kopierknopf zeigen": ["copyButton", false], "Lange Auszüge kürzen ab": ["collapseLines", 7, "7"], "Name beim Einfügen": ["excerptBlock", "excerpt"], "Doku-Navigation zeigen": ["docNav", false], "Set folgt der Notiz": ["docNavFollow", false] };
		assert.deepEqual(Object.keys(Setting.rows).filter((name) => Setting.rows[name].change).sort(), Object.keys(NEW).sort());
		for (const [name, [key, value, typed = value]] of Object.entries(NEW)) {
			await Setting.rows[name].change(typed);
			before[key] = value;
			assert.deepEqual(own.data, before, name);
		}
	});

	test("a number that is none leaves the setting alone", async () => {
		const { plugin: own } = await start({ data: { collapseLines: 3 } });
		own.settingTab.display();
		for (const bad of ["-1", "2,5", "viele", "1.5"]) await Setting.rows["Lange Auszüge kürzen ab"].change(bad);
		assert.equal(own.settings.collapseLines, 3);
		await Setting.rows["Lange Auszüge kürzen ab"].change("");
		assert.equal(own.data.collapseLines, 0);
	});

	test("a long excerpt opens and stays open when it is drawn again", async () => {
		const { plugin: own } = await start({ data: { collapseLines: 3 } });
		const page = draw("auszug", TEXT, { on: own });
		button(page, cut).fire("click");
		assert.ok(button(page, "Weniger zeigen"));
		page.block.render();
		assert.ok(button(page, "Weniger zeigen"));
	});
});
