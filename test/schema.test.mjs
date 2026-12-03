import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSchema, parsePattern } from "../build/test/core.mjs";

const D = { copy: true };
const names = (x, i) => x.examples[i].pieces.filter((p) => p.kind === "el").map((p) => `${p.key}=${p.text}`);
const gaps = (x, i) => x.examples[i].pieces.filter((p) => p.kind === "gap").map((p) => p.key);

const PLAN = `titel: Planblätter (PDF-Ausgabe)
muster: <PRJCODE> [BAUA] <PLANNR> <DATUM> <PLANNAME>
beispiel: HSA BAUA GP-01 261203 Lageplan
beispiel: HSA EP-03 261120 Grundriss EG
endung: .pdf
---
PRJCODE: Projektcode, 3–4 Zeichen | [A-Z0-9]{3,4} | HSA
BAUA: nur bei eingereichten Plänen
PLANNR: Phase und Blattnummer | (BP|EP|GP|AP)-\\d{2} | GP-01
DATUM: Erstellungsdatum JJMMTT | \\d{6} | 261203
PLANNAME: Layoutname, Klartext | .+ | Lageplan`;

test("pattern: placeholders, optional literal, separators", () => {
	const p = parsePattern("<PRJCODE> [BAUA] <PLANNR>_NA<NN>", []);
	assert.deepEqual(p.elements.map((e) => [e.type, e.key, e.optional]), [
		["placeholder", "PRJCODE", false],
		["literal", "BAUA", true],
		["placeholder", "PLANNR", false],
		["literal", "NA", false],
		["placeholder", "NN", false],
	]);
	assert.deepEqual(p.seps, ["", " ", " ", "_", ""]);
});

test("plan sheet example: parts with patterns, regex | inside is kept", () => {
	const x = parseSchema(PLAN, D);
	assert.deepEqual(x.problems, []);
	assert.equal(x.opts.examples.length, 2);
	assert.equal(x.legend.find((l) => l.key === "PLANNR").part.pattern, "(BP|EP|GP|AP)-\\d{2}");
	assert.deepEqual(names(x, 0), ["PRJCODE=HSA", "BAUA=BAUA", "PLANNR=GP-01", "DATUM=261203", "PLANNAME=Lageplan"]);
	assert.deepEqual(names(x, 1), ["PRJCODE=HSA", "PLANNR=EP-03", "DATUM=261120", "PLANNAME=Grundriss EG"]);
	assert.deepEqual(gaps(x, 1), ["BAUA"]);
	assert.equal(x.colors.PRJCODE, "blue");
	assert.equal(x.colors.BAUA, undefined);
	assert.equal(x.opts.ext, ".pdf");
});

test("two optional placeholders in a row are told apart by their patterns", () => {
	const src = `muster: <PROJEKT_CODE> [<PLANUNGS_PHASE>] [<ANTRAGSART>] <DATUM> <DOKUMENT_NAME>
beispiel: O12 GP BAUA 261120 in Bearbeitung
beispiel: O12 DENK 260526 Untersuchung
beispiel: H14 260512 Telefonnotiz
---
PLANUNGS_PHASE: Leistungsphase | BP|EP|GP|AP
ANTRAGSART: Art des Antrags | BAUA|BVA|ENTW|DENK|FÖR|ABBR|ABG
DATUM: JJMMTT | \\d{6}`;
	const x = parseSchema(src, D);
	assert.deepEqual(x.problems, []);
	assert.deepEqual(names(x, 0), ["PROJEKT_CODE=O12", "PLANUNGS_PHASE=GP", "ANTRAGSART=BAUA", "DATUM=261120", "DOKUMENT_NAME=in Bearbeitung"]);
	assert.deepEqual(names(x, 1), ["PROJEKT_CODE=O12", "ANTRAGSART=DENK", "DATUM=260526", "DOKUMENT_NAME=Untersuchung"]);
	assert.deepEqual(gaps(x, 2), ["PLANUNGS_PHASE", "ANTRAGSART"]);
	assert.deepEqual(names(x, 2), ["PROJEKT_CODE=H14", "DATUM=260512", "DOKUMENT_NAME=Telefonnotiz"]);
});

test("same placeholder twice keeps one colour; separator - between placeholders", () => {
	const x = parseSchema("muster: <KÜRZEL> <PHASE> <YYMMDD> <PHASE>-<NN> <Blattinhalt>\nbeispiel: H14 GP 261023 GP-01 Lageplan\nstatus: veraltet\n---\n", D);
	assert.deepEqual(names(x, 0), ["KÜRZEL=H14", "PHASE=GP", "YYMMDD=261023", "PHASE=GP", "NN=01", "Blattinhalt=Lageplan"]);
	assert.equal(x.legend.filter((l) => l.key === "PHASE").length, 1);
	assert.equal(x.opts.status, "veraltet");
});

test("literals von/an and adjacent placeholders", () => {
	const x = parseSchema("muster: <PROJEKT_CODE> von <ABSENDER> <DATUM> <KURZBESCHREIBUNG>\nbeispiel: WKH von Küpper 250912 Am Wiesenkirchhof 3\n---\nDATUM: | \\d{6}", D);
	assert.deepEqual(names(x, 0), ["PROJEKT_CODE=WKH", "von=von", "ABSENDER=Küpper", "DATUM=250912", "KURZBESCHREIBUNG=Am Wiesenkirchhof 3"]);
	const p = parseSchema("muster: <PROJECT_CODE> <SUBSETID> <YEARSHORT><MONTHNUMBER><DAYOFMONTH> <SourceID> <SourceItemName>\nbeispiel: HSA 01 261203 A-01 Lageplan\n---\nYEARSHORT: | \\d{2}\nMONTHNUMBER: | \\d{2}\nDAYOFMONTH: | \\d{2}", D);
	assert.deepEqual(p.seps.slice(2, 5), [" ", "", ""]);
	assert.deepEqual(names(p, 0).slice(2, 5), ["YEARSHORT=26", "MONTHNUMBER=12", "DAYOFMONTH=03"]);
});

test("choice: values from the explaining line, unnamed choice takes its name", () => {
	const x = parseSchema("muster: <PROJEKT_CODE> <RECHNUNGS_NUMMER> <DATUM> {R\\|AB\\|SR} <RECHNUNGS_NAME>\nbeispiel: WKH R014 261203 AB 2. Abschlag Rohbau\n---\nCODE: R = Rechnung; AB = Abschlagsrechnung; SR = Schlussrechnung", D);
	assert.deepEqual(x.problems, []);
	const c = x.legend.find((l) => l.type === "choice");
	assert.equal(c.key, "CODE");
	assert.deepEqual(c.part.values.map((v) => v.code), ["R", "AB", "SR"]);
	assert.deepEqual(names(x, 0), ["PROJEKT_CODE=WKH", "RECHNUNGS_NUMMER=R014", "DATUM=261203", "CODE=AB", "RECHNUNGS_NAME=2. Abschlag Rohbau"]);
});

test("a non-matching example is reported where it stops fitting", () => {
	const x = parseSchema(PLAN.replace("beispiel: HSA EP-03 261120 Grundriss EG", "beispiel: HSA XX-03 261120 Grundriss"), D);
	assert.equal(x.examples[1].pieces, null);
	assert.equal(x.examples[1].failAt, "XX-03 261120 Grundriss");
});

test("problems: unknown part, bad regex, example value not matching", () => {
	const x = parseSchema("muster: <A> <B>\n---\nC: gibt es nicht\nA: x | ([ | 1\nB: y | \\d+ | abc", D);
	assert.equal(x.problems.length, 3);
	assert.match(x.problems.join("\n"), /„C“ kommt im Muster nicht vor/);
	assert.match(x.problems.join("\n"), /kein gültiger regulärer Ausdruck/);
	assert.match(x.problems.join("\n"), /„abc“ von B passt nicht/);
});

test("missing pattern is reported, card still renders", () => {
	const x = parseSchema("titel: Leer\n---\n", D);
	assert.equal(x.elements.length, 0);
	assert.match(x.problems[0], /muster fehlt/);
});
