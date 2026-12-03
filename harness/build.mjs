// Builds the visual test harness into harness/out/: the fixture notes (headings,
// paragraphs and card code blocks) + renderers bundled with esbuild + plugin styles.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const out = path.join(here, "out");
fs.mkdirSync(out, { recursive: true });

const fixtures = path.join(here, "fixtures");
const notes = fs
	.readdirSync(fixtures)
	.filter((f) => f.endsWith(".md"))
	.sort()
	.map((f) => ({ path: f, text: fs.readFileSync(path.join(fixtures, f), "utf8") }));

await esbuild.build({
	entryPoints: [path.join(here, "harness.ts")],
	bundle: true,
	format: "iife",
	target: "es2020",
	outfile: path.join(out, "harness.js"),
	define: { __NOTES__: JSON.stringify(notes) },
	logLevel: "warning",
});

fs.copyFileSync(path.join(root, "styles.css"), path.join(out, "styles.css"));
fs.copyFileSync(path.join(here, "obsidian.css"), path.join(out, "obsidian.css"));
fs.writeFileSync(
	path.join(out, "index.html"),
	`<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Work Cards – Harness</title>
<link rel="stylesheet" href="obsidian.css">
<link rel="stylesheet" href="styles.css">
<style>
#page { display: flex; min-height: 100vh; }
#page > .column { flex: 1 1 0; min-width: 0; background: var(--background-primary); color: var(--text-normal); }
.markdown-rendered h1 { font-size: 1.85em; margin: 4px 0 14px; letter-spacing: -0.015em; }
.markdown-rendered ul { margin: 0 0 14px; }
.markdown-rendered strong { font-weight: 700; }
.markdown-rendered mark { background: rgba(var(--color-yellow-rgb), 0.35); color: inherit; }
.markdown-rendered code { font-family: var(--font-monospace); font-size: 0.875em; background: var(--background-primary-alt); padding: 1px 4px; border-radius: 4px; }
a.internal-link, a.external-link { color: var(--link-color); text-decoration: underline; text-underline-offset: 2px; }
a.external-link::after { content: "↗"; display: inline-block; margin-left: 2px; font-size: 0.9em; text-decoration: none; }
</style>
</head>
<body>
<div id="page"></div>
<script src="harness.js"></script>
</body>
</html>
`,
);
console.log(`harness: ${notes.length} notes → ${path.relative(root, out)}/index.html`);
