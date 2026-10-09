#!/usr/bin/env node
/**
 * Brand guard — CoderChef OS ships ORIGINAL branding only.
 *
 * Flags third-party franchise names (and franchise-specific terms) that could
 * reach shipped UI: JSX text, string literals, metadata, SVG/JSON in public/.
 * Code identifiers (e.g. `StarkBackground`, `ArcReactorLoader`) and CSS class
 * hooks (`stark-text`) are NOT shipped UI and are ignored; so are comments.
 *
 * Usage:  node scripts/check-brand.mjs          # exit 1 on violations
 *         node scripts/check-brand.mjs --all    # also list legacy (warn-only) hits
 *
 * No dependencies; no package.json change required.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SCAN = ["src", "public"];
const EXT = /\.(tsx?|jsx?|mjs|css|json|svg|webmanifest|txt|md)$/;
const SKIP_DIRS = new Set(["node_modules", ".next", ".git"]);

/** Terms that must never appear in shipped UI copy. */
const TERMS = /\b(stark|jarvis|tony|marvel|avengers|iron ?man|friday|vibranium|arc[ -]?reactor)\b/i;

/**
 * Legacy trees on the do-not-touch list. Hits there are reported as warnings
 * (so they stay visible) but do not fail the check.
 */
const LEGACY = [
	"src/components/atlas/",
	"src/components/effects/",
	"src/components/navigation/",
	"src/slices/",
	"src/app/[uid]/",
	"src/app/api/",
];

function walk(dir, out) {
	for (const name of readdirSync(dir)) {
		if (SKIP_DIRS.has(name)) continue;
		const p = join(dir, name);
		const st = statSync(p);
		if (st.isDirectory()) walk(p, out);
		else if (EXT.test(name)) out.push(p);
	}
	return out;
}

/** Strip things that are code, not copy, before testing the line. */
function copyOnly(line) {
	return (
		line
			// comments
			.replace(/\{\/\*.*?\*\/\}/g, "")
			.replace(/\/\*.*?\*\//g, "")
			.replace(/<!--.*?-->/g, "")
			.replace(/(^|[^:])\/\/.*$/, "$1")
			// import/export plumbing
			.replace(/^\s*(import|export)\b.*from\s+["'].*["'];?\s*$/, "")
			// PascalCase / camelCase identifiers containing a term (StarkBackground, EnhancedArcReactor, isStark)
			.replace(/\b\w*(Stark|Jarvis|ArcReactor|Reactor)\w*\b/g, (m) =>
				/^[A-Za-z]+[A-Z]|^[A-Z][a-z]+[A-Z]/.test(m) ? "" : m,
			)
			// CSS class hooks / custom properties / selectors / file paths
			.replace(/[\w.-]*\b(stark|jarvis|arc-reactor)-[\w-]*/gi, "")
			.replace(/[\w./-]*arc-?reactor[\w./-]*\.(tsx?|css|svg)/gi, "")
	);
}

function isCommentLine(line) {
	const t = line.trim();
	return t.startsWith("//") || t.startsWith("*") || t.startsWith("/*") || t.startsWith("<!--");
}

const fails = [];
const warns = [];
for (const base of SCAN) {
	let files = [];
	try {
		files = walk(join(ROOT, base), []);
	} catch {
		continue;
	}
	for (const file of files) {
		const rel = relative(ROOT, file).split(sep).join("/");
		const lines = readFileSync(file, "utf8").split(/\r?\n/);
		let inBlock = false;
		lines.forEach((line, i) => {
			// Track multi-line /* ... */ and <!-- ... --> comments.
			if (inBlock) {
				if (/\*\/|-->/.test(line)) inBlock = false;
				return;
			}
			if (/\/\*(?!.*\*\/)|<!--(?!.*-->)/.test(line)) {
				inBlock = true;
				line = line.replace(/\/\*.*$|<!--.*$/, "");
			}
			if (isCommentLine(line)) return;
			const copy = copyOnly(line);
			const m = copy.match(TERMS);
			if (!m) return;
			const hit = `${rel}:${i + 1}  "${m[0]}"  ${line.trim().slice(0, 100)}`;
			(LEGACY.some((l) => rel.startsWith(l)) ? warns : fails).push(hit);
		});
	}
}

const showAll = process.argv.includes("--all");
if (showAll && warns.length) {
	console.log(`\n⚠ ${warns.length} legacy hit(s) (do-not-touch trees, warn only):`);
	for (const w of warns) console.log(`  ${w}`);
}
if (fails.length) {
	console.error(`\n✖ ${fails.length} brand violation(s) — replace with original CoderChef OS copy:`);
	for (const f of fails) console.error(`  ${f}`);
	process.exit(1);
}
console.log(`✔ brand check clean${warns.length ? ` (${warns.length} legacy warning(s); run with --all)` : ""}`);
