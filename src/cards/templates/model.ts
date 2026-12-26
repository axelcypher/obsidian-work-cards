/**
 * Template card (`vorlagen` / `templates` code block): office templates as
 * tiles with program, prefix, status light, app, storage place and successor.
 */
import { CardColor, COLOR_NAMES } from "../../core/colors";
import { OptionReader, OptionSpec } from "../../core/options";
import { parseHeader, splitSource } from "../../core/source";
import { formatDate } from "../../core/text";

export type TemplateStatus = "fertig" | "weit" | "teilweise" | "anfang" | "alt";

export const TEMPLATE_STATUS: Record<TemplateStatus, { label: string; hint: string; color: CardColor }> = {
	fertig: { label: "fertig", hint: "fertig, in Gebrauch", color: "green" },
	weit: { label: "weit", hint: "weit fortgeschritten", color: "green" },
	teilweise: { label: "teilweise", hint: "teilweise fertig", color: "yellow" },
	anfang: { label: "Anfang", hint: "am Anfang", color: "red" },
	alt: { label: "alt", hint: "alte Vorlage", color: "gray" },
};

const STATUS_NAMES: Record<string, TemplateStatus> = {
	fertig: "fertig", done: "fertig", grün: "fertig",
	weit: "weit", "weit fortgeschritten": "weit", fortgeschritten: "weit",
	teilweise: "teilweise", teils: "teilweise", gelb: "teilweise", partial: "teilweise",
	anfang: "anfang", "am anfang": "anfang", begonnen: "anfang", rot: "anfang", start: "anfang",
	alt: "alt", veraltet: "alt", old: "alt", grau: "alt",
};

export interface ProgramInfo {
	name: string;
	/** Letter(s) in the program symbol. */
	mark: string;
	color: CardColor;
}

const PROGRAMS: [RegExp, ProgramInfo][] = [
	[/^(docx?|dot[xm]?|docm|rtf)$/, { name: "Word", mark: "W", color: "blue" }],
	[/^(xlsx?|xlt[xm]?|xlsm|xlsb|csv)$/, { name: "Excel", mark: "X", color: "green" }],
	[/^(pptx?|pot[xm]?|pptm)$/, { name: "PowerPoint", mark: "P", color: "orange" }],
	[/^(qgz|qgs)$/, { name: "QGIS", mark: "Q", color: "cyan" }],
	[/^(pln|tpl|pla|bpn|aat)$/, { name: "Archicad", mark: "A", color: "purple" }],
	[/^pdf$/, { name: "PDF", mark: "PDF", color: "red" }],
	[/^(msg|oft|eml)$/, { name: "Outlook", mark: "O", color: "cyan" }],
	[/^(dwg|dxf)$/, { name: "CAD", mark: "CAD", color: "pink" }],
];

const MACROS = /^(docm|dotm|xlsm|xltm|xlsb|pptm|potm)$/;

export interface Template {
	file: string;
	/** `VOR`, `TPL` or a lower-case abbreviation with a dot such as `abc.` (older templates). */
	prefix?: string;
	/** Name without prefix. */
	name: string;
	ext?: string;
	program?: ProgramInfo;
	macros: boolean;
	content?: string;
	app?: string;
	status?: TemplateStatus;
	place?: string;
	replaces?: string;
	replacedBy?: string;
	hint?: string;
	details?: string;
}

export type TemplateView = "tiles" | "table";
export type TemplateGroup = "none" | "status" | "program" | "app";

export interface TemplateOptions {
	title?: string;
	columns: number;
	view: TemplateView;
	group: TemplateGroup;
	filter: boolean;
	source?: string;
	hint?: string;
	since?: string;
	color: CardColor;
}

export interface TemplateCard {
	opts: TemplateOptions;
	problems: string[];
	items: Template[];
}

export const TEMPLATE_OPTIONS: OptionSpec = {
	title: ["titel", "title"],
	columns: ["spalten", "columns"],
	view: ["ansicht", "view"],
	group: ["gruppieren", "group", "gruppe"],
	filter: ["filter", "filtern"],
	source: ["quelle", "source"],
	hint: ["hinweis", "hint", "note"],
	since: ["seit", "since"],
	color: ["farbe", "color", "colour"],
};

const FIELDS: Record<string, keyof Template | "program"> = {
	inhalt: "content", content: "content", beschreibung: "content",
	programm: "program", program: "program",
	app: "app",
	status: "status", stand: "status",
	ablage: "place", ablageort: "place", ort: "place", place: "place",
	ersetzt: "replaces", replaces: "replaces", vorgänger: "replaces",
	ersetzt_durch: "replacedBy", "ersetzt durch": "replacedBy", nachfolger: "replacedBy", replaced_by: "replacedBy",
	hinweis: "hint", hint: "hint", mangel: "hint",
	details: "details", link: "details",
};

const VIEWS: Record<string, TemplateView> = { kacheln: "tiles", kachel: "tiles", tiles: "tiles", tabelle: "table", table: "table", liste: "table" };
const GROUPS: Record<string, TemplateGroup> = { nein: "none", aus: "none", none: "none", status: "status", programm: "program", program: "program", app: "app" };

export function parseTemplates(source: string): TemplateCard {
	const split = splitSource(source, OptionReader.knows(TEMPLATE_OPTIONS));
	const header = parseHeader(split.header);
	const r = new OptionReader(header.entries, TEMPLATE_OPTIONS);
	const cols = r.text("columns");
	let columns = 0;
	if (cols && cols.toLowerCase() !== "auto") {
		if (/^[1-9]$/.test(cols)) columns = Number(cols);
		else r.problems.push(`spalten muss auto oder eine Zahl sein, ist „${cols}“`);
	}
	const opts: TemplateOptions = {
		title: r.text("title"),
		columns,
		view: r.choice("view", VIEWS, "tiles", ["kacheln", "tabelle"]),
		group: r.choice("group", GROUPS, "none", ["status", "programm", "app"]),
		filter: r.flag("filter", true),
		source: r.text("source"),
		hint: r.text("hint"),
		since: formatDate(r.text("since")),
		color: r.choice("color", COLOR_NAMES, "accent"),
	};
	const problems = [...header.problems, ...r.problems];
	const items: Template[] = [];
	for (const chunk of split.body.split(/\r?\n\s*\r?\n/)) {
		const lines = chunk.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^#\s/.test(l));
		if (!lines.length) continue;
		const t = template(lines[0]);
		for (const l of lines.slice(1)) {
			const m = /^([\p{L}_][\p{L}\p{N}_ -]*?)\s*:\s*(.*)$/u.exec(l);
			const field = m && FIELDS[m[1].toLowerCase()];
			if (!m || !field) {
				problems.push(`${t.file}: „${l}“ ist kein bekanntes Feld (inhalt, programm, app, status, ablage, ersetzt, ersetzt_durch, hinweis, details)`);
				continue;
			}
			const v = m[2].trim();
			if (!v) continue;
			if (field === "status") {
				const s = STATUS_NAMES[v.toLowerCase()];
				if (s) t.status = s;
				else problems.push(`${t.file}: status „${v}“ gibt es nicht (fertig, weit, teilweise, anfang, alt)`);
			} else if (field === "program") t.program = PROGRAMS.find(([, p]) => p.name.toLowerCase() === v.toLowerCase())?.[1] ?? { name: v, mark: v.slice(0, 1).toUpperCase(), color: "gray" };
			else (t as unknown as Record<string, string>)[field] = v;
		}
		items.push(t);
	}
	if (!items.length) problems.push("Noch keine Vorlagen. Je Vorlage: Dateiname, darunter inhalt:, status: …, Vorlagen durch Leerzeilen trennen");
	return { opts, problems, items };
}

function template(file: string): Template {
	const pre = /^((?:VOR|TPL)(?!\p{L})|\p{Ll}{2,5}\.(?=\s))\s*/u.exec(file);
	const ext = /\.([A-Za-z0-9]{2,5})$/.exec(file)?.[1].toLowerCase();
	return {
		file,
		prefix: pre?.[1],
		name: pre ? file.slice(pre[0].length) : file,
		ext,
		program: ext ? PROGRAMS.find(([re]) => re.test(ext))?.[1] : undefined,
		macros: !!ext && MACROS.test(ext),
	};
}
