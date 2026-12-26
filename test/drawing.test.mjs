// What a reader takes from a card: the right number next to the right name, the mark on what differs,
// the warning that was written. How a block is read has its own tests; this is about what is on the page.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { button, clipboard, draw as drawOn, notices, start } from "./app.mjs";

const { plugin } = await start();
const draw = (name, ...lines) => drawOn(plugin, name, lines);

/** The texts of the elements with this class, in the order of the page. */
const texts = (page, cls) => page.querySelectorAll(`.${cls}`).map((e) => e.textContent);
/** The texts below an element, empty ones left out. */
const parts = (e) => e.childNodes.flatMap((n) => (n.childNodes?.length ? parts(n) : [n.textContent])).filter(Boolean);
/** The rows of a table. */
const rows = (page) => page.all().filter((e) => e.tag === "tr" || e.getAttribute("role") === "row").map(parts);

describe("calculation", () => {
	const calc = (options, ...lines) => rows(draw("ablauf", "typ: rechenweg", ...options, "---", ...lines));

	test("an example shows what each step changes and the result that was calculated", () => {
		assert.deepEqual(calc(["beispiel: ja"], "Netto | 100", "− Nachlass = Zwischen | 10 %", "+ Porto", "Neu | 100", "+ MwSt. 19 % = Brutto | | 110"), [
			["Netto", "100,00"],
			["−", "Nachlass", "10 %", "10,00"],
			["=", "Zwischen", "90,00"],
			["+", "Porto", "–"],
			["Neu", "100,00"],
			["+", "MwSt. 19 %", "19,00"],
			["=", "Brutto", "119,00", "angegeben 110,00"],
		]);
	});

	test("without example only what was written", () => {
		assert.deepEqual(calc([], "Netto | 100", "− Nachlass = Zwischen | 10 %", "+ MwSt. 19 % = Brutto | | 110"), [["Netto", "100,00"], ["−", "Nachlass", "10 %"], ["=", "Zwischen"], ["+", "MwSt. 19 %"], ["=", "Brutto", "110,00"]]);
	});

	test("a differing result is marked, also when it has no name", () => {
		assert.match(calc(["beispiel: ja"], "Netto | 100", "+ MwSt. 19 % | | 120").join(), /120,00/);
	});
});

describe("steps", () => {
	const STEPS = ["Prüfung: abhaken [offen]", "  - Mengen", "  - Preise", "  ! erst zählen", "? Auftrag da", "  ja: weiter", "  nein: Rückfrage", "? Größer als 500", "  ja: Freigabe", "Scan"];

	test("number, text, status, points, warning and where a branch goes on", () => {
		const page = draw("ablauf", ...STEPS);
		assert.deepEqual(page.querySelectorAll(".wc-fl-step").map(parts), [
			["1", "Prüfung", "offen", "abhaken", "Mengen", "Preise", "erst zählen"],
			["?", "Auftrag da", "ja", "weiter mit Schritt 2", "nein", "Rückfrage"],
			["?", "Größer als 500", "ja", "Freigabe"],
			["2", "Scan"],
		]);
	});

	test("side by side: the same steps in the same order", () => {
		assert.deepEqual(draw("ablauf", "richtung: waagerecht", "---", ...STEPS.filter((l) => !l.startsWith("  - "))).querySelectorAll(".wc-fl-link").map(parts), [
			["1", "Prüfung", "offen", "abhaken", "erst zählen"],
			["?", "Auftrag da", "ja: weiter", "nein: Rückfrage"],
			["?", "Größer als 500", "ja: Freigabe"],
			["2", "Scan"],
		]);
	});

	test("side by side: the points of a step are there, too", () => {
		assert.match(draw("ablauf", "richtung: waagerecht", "---", ...STEPS).textContent, /Mengen/);
	});
});

describe("schema", () => {
	const HEAD = ["muster: <CODE> {R|RB}<NR> [BAUA] <NAME>", "endung: .pdf"];
	const PARTS = ["CODE: Projekt | \\w{3} | MSA", "NR: Nummer", "BAUA: nur Eingereichtes"];

	test("an example is taken apart, one that does not fit says from where on", () => {
		const page = draw("schema", ...HEAD, "beispiel: MSA RB12 Plan A", "beispiel: MSA X12 Plan", "---", ...PARTS);
		const [good, bad] = page.querySelectorAll(".wc-sc-example");
		assert.deepEqual(parts(good), ["MSA", " ", "RB", "12", "–", " ", "Plan A", ".pdf"]);
		assert.deepEqual(parts(bad), ["MSA X12 Plan", "passt nicht zum Muster ab ‚X12 Plan‘"]);
	});

	test("the legend says what is needed, what it means and which values there are", () => {
		assert.deepEqual(rows(draw("schema", "muster: <CODE> [<TEIL>] {R|RB} [BAUA] fest-<TEIL>", "---", "CODE: Projekt | \\w{3} | MSA", "ART: R = Rechnung; RB = Rechnungsblatt")), [
			["Baustein", "Art", "Beschreibung", "Beispiel"],
			["<CODE>", "Pflicht", "Projekt", "MSA"],
			["<TEIL>", "Pflicht", "keine Beschreibung"],
			["ART", "Pflicht", "R", "Rechnung", "RB", "Rechnungsblatt"],
			["BAUA", "fest, optional", "keine Beschreibung"],
			["fest", "fest", "keine Beschreibung"],
		]);
		assert.deepEqual(rows(draw("schema", "muster: <A> [<B>]", "---"))[2], ["<B>", "optional", "keine Beschreibung"]);
	});

	test("the pattern shows its spaces, trenner: aus hides them but no other separator", () => {
		const pattern = (...options) => parts(draw("schema", "muster: <A> <B>_<C>", ...options, "---").querySelector(".wc-sc-pattern"));
		assert.deepEqual(pattern(), ["A", "␣", "B", "_", "C"]);
		assert.deepEqual(pattern("trenner: aus"), ["A", "B", "_", "C"]);
	});

	test("fixed text counts letter by letter", () => {
		const fits = (pattern, example) => !draw("schema", `muster: ${pattern}`, `beispiel: ${example}`, "---").querySelector(".is-bad");
		assert.deepEqual([["<NR> A+B", "1 A+B"], ["<NR> A+B", "1 AAB"], ["<NR>.<NR>", "1.2"], ["<NR>.<NR>", "1x2"], ["<NR> (alt)", "1 (alt)"], ["<NR> BAUA", "1 baua"]].map((c) => fits(...c)), [true, false, true, false, true, false]);
	});

	test("an example value that does not fit its own check pattern is named", () => {
		const says = (line) => notices(draw("schema", "muster: <A>", "---", line)).length;
		assert.deepEqual(["A: Phase | BP|EP | EP", "A: Phase | BP|EP | XEP", "A: Phase | BP|EP | BPX"].map(says), [0, 1, 1]);
	});

	test("a previous pattern is crossed out", () => {
		const page = draw("schema", "muster: <A>", "ersetzt: <ALT>", "---");
		assert.deepEqual(page.querySelectorAll("s").map((e) => e.textContent), ["<ALT>"]);
	});
});

describe("rule", () => {
	test("what is right stands under richtig, what is wrong under falsch", () => {
		const page = draw("regel", "titel: T", "richtig: BAUA", "richtig: BAUA 2", "falsch: GP", "---", "Text");
		assert.deepEqual(page.querySelectorAll(".wc-rule-col").map(parts), [["richtig", "BAUA", "BAUA 2"], ["falsch", "GP"]]);
	});

	test("open points, the previous rule and references are on the card", () => {
		const page = draw("regel", "titel: T", "offen: Wer prüft?", "offen: Ab wann?", "ersetzt: alte Regel", "quelle: Handbuch", "bezug: [[A]]", "seit: 2026-12-03", "---", "Text");
		assert.deepEqual(parts(page.querySelector(".wc-rule-open")), ["Offene Punkte", "Wer prüft?", "Ab wann?"]);
		assert.deepEqual(parts(page.querySelector(".wc-foot")), ["Quelle", "Handbuch", "siehe auch", "[[A]]", "statt bisher", "alte Regel"]);
		assert.match(page.querySelector(".wc-rule-head").textContent, /03\.12\.2026/);
	});

	test("a status that forbids or restricts stands on the card in words", () => {
		const says = (name, status, ...body) => {
			const page = draw(name, `status: ${status}`, "---", ...body);
			return [texts(page, "wc-badge")[0], texts(page, name === "regel" ? "wc-rule-hint" : "wc-status-line")[0]];
		};
		assert.deepEqual(says("regel", "veraltet", "Text"), ["veraltet", "Nicht mehr verwenden"]);
		assert.deepEqual(says("regel", "offen", "Text"), ["offen", "Klärung nötig"]);
		assert.deepEqual(says("schema", "veraltet"), ["veraltet", "Nicht mehr verwenden"]);
		assert.deepEqual(says("farben", "entwurf", "#fff"), ["Entwurf", "Noch nicht festgelegt"]);
		assert.deepEqual(says("ordner", "falsch", "A/"), ["falsch", "Nicht zulässig"]);
		assert.deepEqual(says("ablauf", "zu bestätigen", "A"), ["zu bestätigen", "Noch nicht bestätigt"]);
		assert.deepEqual(says("seite", "gemessen", "linie: 1"), ["gemessen", "Gemessen, nicht festgelegt"]);
	});
});

describe("colours", () => {
	test("every swatch has its own colour and the values next to it", () => {
		const page = draw("farben", "kontrast: ja", "---", "#C00000 ≈ rgb(0, 0, 255) | Rot | Fehler", "#767171");
		assert.deepEqual(page.querySelectorAll(".wc-co-fill").map((e) => [e.style.background, ...parts(e).slice(1)]), [
			["#C00000", "W 6,5", "S 3,2"],
			["#0000FF", "W 8,6", "S 2,4"],
			["#767171", "W 4,8", "S 4,4"],
		]);
		assert.deepEqual(page.querySelectorAll(".wc-co-info").map(parts), [
			["Rot", "uneinheitlich", "#C00000", "·", "RGB 192 0 0", "#0000FF", "·", "RGB 0 0 255", "Fehler"],
			["#767171", "#767171", "·", "RGB 118 113 113"],
		]);
	});

	test("a value that is no colour is named instead of drawn", () => {
		const page = draw("farben", "rgb(300, 0, 0) | A", "#12 | B", "#abc | C");
		assert.equal(notices(page).length, 1);
		assert.deepEqual(parts(page.querySelector(".wc-notice")).map((p) => p.split("“")[0]), ["„rgb(300, 0, 0)", "„#12"]);
		assert.deepEqual(texts(page, "wc-co-name"), ["C"]);
	});
});

describe("folders", () => {
	test("the marks of an entry stand at that entry", () => {
		const page = draw("ordner", "A/ [immer] -- Grund [alt]", "  B.pdf [opt]", "  …", "  _archiv/", "C");
		assert.deepEqual(page.querySelectorAll(".wc-tr-row").map((e) => parts(e)), [["A", "/", "immer", "alt", "Grund"], ["pdf", "B.pdf", "optional"], ["…"], ["_archiv"], ["C", "/"]]);
	});

	test("abschliessend: the level that must not grow says so", () => {
		const closed = (...lines) => draw("ordner", "abschliessend: ja", "---", ...lines).querySelector(".wc-tr-closed");
		assert.match(closed("A/", "B/").textContent, /nicht zulässig/);
		assert.equal(closed("A/", "B/").parentNode.children.length, 3);
		assert.equal(closed("Projekt/", "  A/", "  B/").parentNode.children.length, 3, "one root folder: the level below it");
		assert.equal(draw("ordner", "A/").querySelector(".wc-tr-closed"), null);
	});

	test("right and wrong side by side keep their titles and signs", () => {
		const page = draw("ordner", "titel: Beispiel", "---", "titel: So", "status: richtig", "---", "A/", "===", "titel: Nicht so", "status: falsch", "---", "B/", "===", "C/");
		assert.deepEqual(texts(page, "wc-tr-caption"), ["Sorichtig", "Nicht sofalsch · nicht zulässig"]);
		assert.deepEqual(page.querySelectorAll(".wc-tr-part").map((p) => texts(p, "wc-tr-name")), [["A/"], ["B/"], ["C/"]]);
	});

	test("several marks on one entry, the copied paths use the separator of the root", async () => {
		const page = draw("ordner", "wurzel: smb://nas/Büro", "---", "A/ [alt] [opt]", "  B.pdf");
		assert.deepEqual(parts(page.querySelector(".wc-tr-row")), ["A", "/", "optional", "alt"]);
		clipboard.length = 0;
		button(page, "Pfade kopieren").fire("click");
		assert.deepEqual(clipboard, ["smb://nas/Büro/A/\nsmb://nas/Büro/A/B.pdf"]);
	});

	test("more than three columns are reported", () => {
		assert.match(notices(draw("ordner", "spalten: 5", "---", "A/"))[0], /höchstens 3/);
		assert.match(notices(draw("ordner", "spalten: 0", "---", "A/"))[0], /ab 1/);
	});
});

describe("templates", () => {
	const ITEMS = ["VOR Brief.dotm", "inhalt: Kopf", "app: Planwerk", "status: teilweise", "ablage: P:\\Vorlagen", "ersetzt_durch: VOR Brief 2.dotx", "hinweis: Datum fehlt", "", "Liste.xltx", "ersetzt: Alt.xlt"];

	test("a tile shows program, macros, status, place, successor and what is wrong", () => {
		assert.deepEqual(draw("vorlagen", ...ITEMS).querySelectorAll(".wc-vl-tile").map(parts), [
			["W", "VOR", "Brief.dotm", "Word", "mit Makros", "teilweise", "Kopf", "Planwerk", "P:\\Vorlagen", "VOR Brief 2.dotx", "Datum fehlt"],
			["X", "Liste.xltx", "Excel", "ersetzt ", "Alt.xlt"],
		]);
	});

	test("a table row shows the same", () => {
		const [, first] = rows(draw("vorlagen", "ansicht: tabelle", "---", ...ITEMS));
		assert.deepEqual(first, ["W", "VOR", "Brief.dotm", "Kopf", "Datum fehlt", "→ VOR Brief 2.dotx", "Planwerk", "teilweise", "P:\\Vorlagen"]);
	});

	test("a table row also names the predecessor", () => {
		assert.match(draw("vorlagen", "ansicht: tabelle", "---", ...ITEMS).textContent, /Alt\.xlt/);
	});

	test("names that only begin like a prefix stay whole", () => {
		assert.deepEqual(texts(draw("vorlagen", "Vorlage Brief.dotx", "", "Vorentwurf.pln"), "wc-vl-name"), ["Vorlage Brief.dotx", "Vorentwurf.pln"]);
	});

	test("a block without options and with Windows line ends", () => {
		assert.deepEqual(texts(drawOn(plugin, "vorlagen", "a.dotx\r\n\r\nb.dotx\r\nstatus: alt"), "wc-vl-file"), ["a.dotx", "b.dotx"]);
	});
});

describe("excerpt", () => {
	const meta = (...options) => parts(draw("auszug", ...options, "---", "Text").querySelector(".wc-meta"));

	test("author, source, date and link in every combination", () => {
		assert.deepEqual(meta("autor: Bob"), ["Bob"]);
		assert.deepEqual(meta("autor: Bob", "quelle: Akte 7", "datum: 2026-12-03"), ["Bob", "·", "Akte 7", "·", "03.12.2026"]);
		assert.deepEqual(meta("autor: Bob", "link: https://www.example.test/a"), ["Bob", "·", "example.test"]);
		assert.deepEqual(meta("datum: Ende 2026"), ["Ende 2026"]);
	});

	test("gaps and highlights are shown as such, code stays as it is", () => {
		const body = (...options) => draw("auszug", ...options, "---", "a ==b== c = d", "[...]").querySelector(".wc-body");
		assert.deepEqual([parts(body("titel: T")), body("titel: T").querySelectorAll("mark").map((e) => e.textContent)], [["a ", "b", " c = d", "[…]"], ["b"]]);
		assert.deepEqual([parts(body("art: code")), body("art: code").querySelectorAll("mark").length], [["a ==b== c = d", "[…]"], 0]);
	});
});

describe("page", () => {
	/** The numbers of an SVG element. */
	const at = (e, ...names) => names.map((n) => Math.round(Number(e.getAttribute(n)) * 100) / 100);
	const svg = (page) => page.querySelector(".wc-pg-svg");
	const PAGE = ["raender: 2,5 / 2 / 3 / 1", "---", "text: Titel | links | grundlinie 3 | 72 pt fett", "text: Seite | rechts 1,5 | unten 2 | 36 pt", "box: Logo | rechts 1 | oben 2 | 4 × 3", "linie: unten 1 | Fuß"];

	test("texts, boxes and lines are drawn where the measures say, in millimetres", () => {
		const page = draw("seite", ...PAGE);
		assert.equal(svg(page).getAttribute("viewBox"), "0 0 210 297");
		assert.deepEqual(at(page.querySelector(".wc-pg-area"), "x", "y", "width", "height"), [25, 30, 165, 257]);
		assert.deepEqual(page.querySelectorAll(".wc-pg-text").map((e) => [e.textContent, ...at(e, "x", "y", "font-size"), e.getAttribute("text-anchor")]), [["Titel", 25, 30, 25.4, "start"], ["Seite", 195, 277, 12.7, "end"]]);
		assert.deepEqual(at(page.querySelector(".wc-pg-box"), "x", "y", "width", "height"), [160, 20, 40, 30]);
		assert.deepEqual(at(page.querySelector(".wc-pg-line"), "x1", "x2", "y1", "y2"), [0, 210, 287, 287]);
	});

	test("ausschnitt shows that part of the page", () => {
		assert.equal(svg(draw("seite", "ausschnitt: 2 bis 9", "---", "linie: 3")).getAttribute("viewBox"), "0 20 210 70");
		assert.equal(svg(draw("seite", "ausschnitt: 20 bis 90", "---", "linie: 25")).getAttribute("viewBox"), "0 200 210 97");
		assert.equal(svg(draw("seite", "format: A3 quer", "---", "linie: 3")).getAttribute("viewBox"), "0 0 420 297");
	});

	test("the table and the line below the drawing give the measures as written", () => {
		const page = draw("seite", ...PAGE);
		assert.deepEqual(rows(page).slice(1), [
			["Titel", "links 2,50 cm (Rand)", "Grundlinie 3,00 cm", "72 pt fett"],
			["Seite", "rechts 1,50 cm", "Grundlinie 2,00 cm von unten", "36 pt"],
			["Logo", "rechts 1,00 cm", "oben 2,00 cm", "4,00 × 3,00 cm"],
			["Fuß", "–", "unten 1,00 cm", "–"],
		]);
		const info = () => page.querySelector(".wc-pg-info-text").textContent;
		assert.match(info(), /^Ränder links 2,50 · rechts 2,00 · oben 3,00 · unten 1,00 cm/);
		page.querySelectorAll("tr")[3].fire("mouseenter");
		assert.equal(info(), "Logorechts 1,00 cm · oben 2,00 cm · 4,00 × 3,00 cm");
	});

	test("measure lines go to the edge the measure refers to", () => {
		const page = draw("seite", ...PAGE);
		const dims = () => page.querySelector(".wc-pg-overlay").querySelectorAll("text").map((e) => e.textContent);
		assert.deepEqual(dims(), ["2,50", "2,00", "3,00", "1,00"]);
		const of = (row) => {
			page.querySelectorAll("tr")[row].fire("mouseenter");
			return dims();
		};
		assert.deepEqual([1, 2, 3, 4].map(of), [["2,50", "3,00"], ["1,50", "2,00"], ["1,00", "2,00", "4,00"], ["1,00"]]);
	});

	test("a comparison lists by how much and in which direction the second page differs", () => {
		const page = draw("seite", "titel: V", "---", "titel: Alt", "---", "text: A | links 2 | grundlinie 3 | 10 pt", "text: B | links 2 | grundlinie 3 | 10 pt", "box: C | links 1 | oben 1 | 4 × 3", "text: nur alt | links 1 | grundlinie 1", "===", "titel: Neu", "---", "text: A | links 2,5 | grundlinie 2 | 12,5 pt", "text: B | links 2 | grundlinie 3 | 9,5 pt", "box: C | links 1 | oben 1 | 4,5 × 2", "text: nur neu | links 1 | grundlinie 1");
		assert.deepEqual(rows(page).slice(1), [["A", "+5,0 mm", "−10,0 mm", "+2,5 pt"], ["B", "gleich", "gleich", "−0,5 pt"], ["C", "gleich", "gleich", "B +5,0 · H −10,0 mm"], ["nur alt", "nur in Alt, fehlt in Neu"], ["nur neu", "nur in Neu, fehlt in Alt"]]);
		assert.deepEqual(page.querySelectorAll("tr").slice(1).map((e) => e.classes.has("is-over")), [true, true, true, true, true]);
		assert.match(page.querySelector(".wc-pg-table-cap").textContent, /^Abweichung Neu gegenüber Alt in mm/);
		const same = draw("seite", "titel: V", "---", "linie: 1 | Falz", "===", "linie: 1,05 | Falz");
		assert.match(same.textContent, /alles innerhalb der Toleranz/);
	});
});

describe("type list", () => {
	test("each level with both units, style and its height in the model", () => {
		const page = draw("schrift", "massstab: 1:100", "---", "Raumname | 2 mm | fett | Küche", "Titel | 36 pt | | ", "Schild | 10 mm | |");
		assert.deepEqual(page.querySelectorAll(".wc-ty-row").map(parts), [
			["Raumname", "2 mm", "≈ 5,7 pt", "fett", "≙ 20 cm im Modell", "Küche"],
			["Titel", "36 pt", "≈ 12,7 mm", "≙ 1,27 m im Modell", "Titel"],
			["Schild", "10 mm", "≈ 28,3 pt", "≙ 1 m im Modell", "Schild"],
		]);
		assert.match(page.textContent, /Maßstab 1:100/);
	});

	test("a comparison names the difference of every level", () => {
		const page = draw("schrift", "titel: V", "---", "titel: Alt", "---", "A | 2 mm | fett |", "B | 10 pt | |", "C | 3 mm | |", "D | 2 mm | kursiv |", "E | 2 mm | |", "===", "titel: Neu", "---", "A | 2,5 mm | |", "B | 8 pt | |", "C | 3 mm | |", "D | 2 mm | fett |", "F | 2 mm | |");
		const levels = page.querySelectorAll(".wc-ty-crow").slice(1);
		assert.deepEqual(levels.map((e) => [parts(e)[0], parts(e).at(-1), e.classes.has("is-over")]), [
			["A", "+0,5 mm · fett ↔ normal", true],
			["B", "−2 pt", true],
			["C", "gleich", false],
			["D", "kursiv ↔ fett", true],
			["E", "nur in Alt", true],
			["F", "nur in Neu", true],
		]);
	});
});

test("a card that cannot be drawn says why", (t) => {
	t.mock.method(console, "error", () => {});
	const page = drawOn(plugin, "regel", "Text");
	page.block.card = { render: () => { throw new Error("kaputt"); } };
	page.block.render();
	assert.equal(page.textContent, "Darstellung fehlgeschlagen: kaputt");
	assert.equal(button(page, "Regel kopieren"), undefined);
});
