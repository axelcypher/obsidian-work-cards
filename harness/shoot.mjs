// Screenshots of the harness: light and dark side by side, each theme alone and
// phone width. Usage: node harness/shoot.mjs [outDir]
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(process.argv[2] ?? path.join(here, "out", "shots"));
fs.mkdirSync(outDir, { recursive: true });
const page = pathToFileURL(path.join(here, "out", "index.html")).href;

const jobs = [
	{ name: "both", query: "theme=both", width: 1500 },
	{ name: "light", query: "theme=light", width: 800 },
	{ name: "dark", query: "theme=dark", width: 800 },
	{ name: "light-phone", query: "theme=light&phone=1", width: 390 },
	{ name: "dark-phone", query: "theme=dark&phone=1", width: 390 },
];

const browser = await chromium.launch();
const context = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 900, height: 800 } });
const tab = await context.newPage();
const errors = [];
tab.on("pageerror", (e) => errors.push(e.message));
tab.on("console", (m) => m.type() === "error" && errors.push(m.text()));

for (const job of jobs) {
	await tab.setViewportSize({ width: job.width, height: 800 });
	await tab.goto(`${page}?${job.query}`);
	await tab.waitForSelector("body[data-ready]");
	const file = path.join(outDir, `${job.name}.png`);
	await tab.screenshot({ path: file, fullPage: true });
	console.log(file);
}
await browser.close();
if (errors.length) {
	console.error("page errors:\n" + errors.join("\n"));
	process.exit(1);
}
