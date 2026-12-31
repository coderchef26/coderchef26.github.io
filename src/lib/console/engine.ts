/**
 * Azmara Console — deterministic command engine.
 *
 * Pure functions only: no React, no DOM, no network, no LLM. Every
 * answer is assembled from the `ConsoleKnowledge` snapshot that the
 * `/azmara` server route builds from `@/lib/content/provider`, so the
 * console can never say anything the rest of the OS doesn't already
 * assert. (The legacy assistant this replaces answered from
 * `mockData.ts` fixtures — invented degrees and placeholder projects.)
 *
 * Input handling, in order:
 *   1. exact command  — `projects`, `project 2`, `open skills`
 *   2. aliases        — `ls`, `cd skills`, `about`, `?`
 *   3. plain English  — "what have you built?" → keyword intent table
 *   4. typo recovery  — Levenshtein ≤ 2 → "did you mean …?"
 */

import { describeEvidence, yrs } from "@/lib/content/skill-evidence";
import type {
	ExperienceEntry,
	Profile,
	Project,
	Skill,
	SkillDomain,
} from "@/lib/content/types";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type LineKind = "in" | "out" | "sys" | "err";

export type ConsoleLine = {
	kind: LineKind;
	/** Accented leading column (year, index, key). */
	head?: string;
	text: string;
	/** Optional external link — rendered as an anchor by the UI. */
	href?: string;
};

export type ConsoleResult = {
	lines: ConsoleLine[];
	/** In-app route to navigate to after printing. */
	navigate?: string;
	/** Wipe the scrollback before printing. */
	clear?: boolean;
};

export type ConsoleRoute = { href: string; label: string };

/** Serializable snapshot handed from the server route to the client island. */
export type ConsoleKnowledge = {
	profile: Profile;
	projects: Project[];
	experience: ExperienceEntry[];
	domains: SkillDomain[];
	skills: Skill[];
	educationCount: number;
	routes: ConsoleRoute[];
};

type CommandSpec = {
	name: string;
	aliases: string[];
	usage: string;
	summary: string;
	run: (args: string[], kb: ConsoleKnowledge) => ConsoleResult;
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const out = (text: string, head?: string, href?: string): ConsoleLine => ({
	kind: "out",
	text,
	head,
	href,
});
const sys = (text: string): ConsoleLine => ({ kind: "sys", text });
const err = (text: string): ConsoleLine => ({ kind: "err", text });

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Classic DP edit distance — inputs are short command words. */
export function levenshtein(a: string, b: string): number {
	if (a === b) return 0;
	if (!a.length) return b.length;
	if (!b.length) return a.length;
	let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const cur = [i];
		for (let j = 1; j <= b.length; j++) {
			cur[j] = Math.min(
				prev[j] + 1,
				cur[j - 1] + 1,
				prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
			);
		}
		prev = cur;
	}
	return prev[b.length];
}

function findProject(arg: string, kb: ConsoleKnowledge): Project | undefined {
	const n = Number.parseInt(arg, 10);
	if (Number.isFinite(n) && String(n) === arg) return kb.projects[n - 1];
	const q = arg.toLowerCase();
	return (
		kb.projects.find((p) => p.slug === q) ??
		kb.projects.find((p) => p.name.toLowerCase().includes(q))
	);
}

function findRoute(
	arg: string,
	kb: ConsoleKnowledge,
): ConsoleRoute | undefined {
	const q = arg.toLowerCase().replace(/^\//, "");
	if (q === "" || q === "home" || q === "~") {
		return kb.routes.find((r) => r.href === "/");
	}
	return kb.routes.find(
		(r) => r.href.slice(1) === q || r.label.toLowerCase() === q,
	);
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

const COMMANDS: CommandSpec[] = [
	{
		name: "help",
		aliases: ["?", "commands", "man"],
		usage: "help",
		summary: "list commands",
		run: () => ({
			lines: [
				sys("AVAILABLE COMMANDS"),
				...COMMANDS.map((c) => out(c.summary, c.usage)),
				sys("Plain questions work too — try “what have you built?”"),
			],
		}),
	},
	{
		name: "whoami",
		aliases: ["about", "profile", "who"],
		usage: "whoami",
		summary: "operator profile",
		run: (_a, kb) => {
			const p = kb.profile;
			const lines = [
				out(p.name, "NAME"),
				out(p.role, "ROLE"),
				out(p.location, "BASE"),
				out(p.availability ? "OPEN TO NEW WORK" : "NOT TAKING WORK", "STAT"),
			];
			if (p.bio) lines.push(out(p.bio, "BIO"));
			return { lines };
		},
	},
	{
		name: "projects",
		aliases: ["ls", "work", "portfolio"],
		usage: "projects",
		summary: "list the project queue",
		run: (_a, kb) =>
			kb.projects.length === 0
				? { lines: [sys("Project queue is empty.")] }
				: {
						lines: [
							...kb.projects.map((p, i) =>
								out(`${p.name} · ${p.year} — ${p.caption}`, pad2(i + 1)),
							),
							sys("`project <n>` for detail · `open projects` for the queue"),
						],
					},
	},
	{
		name: "project",
		aliases: ["cat", "show"],
		usage: "project <n|name>",
		summary: "inspect one project",
		run: (args, kb) => {
			const arg = args.join(" ").trim();
			if (!arg) return { lines: [err("usage: project <n|name>")] };
			const p = findProject(arg, kb);
			if (!p) return { lines: [err(`no project matches “${arg}”`)] };
			return {
				lines: [
					out(p.name, "NAME"),
					out(p.caption, "INFO"),
					out(p.stack.join(" · "), "STACK"),
					...p.highlights.map((h) => out(h, "•")),
					...(p.href ? [out(p.href, "LINK", p.href)] : []),
				],
			};
		},
	},
	{
		name: "experience",
		aliases: ["career", "history", "log"],
		usage: "experience",
		summary: "career connection log",
		run: (_a, kb) =>
			kb.experience.length === 0
				? { lines: [sys("Career log is empty.")] }
				: {
						lines: kb.experience.map((e) =>
							out(`${e.org} — ${e.role} [${e.state}]`, e.year),
						),
					},
	},
	{
		name: "skills",
		aliases: ["stack", "capabilities", "matrix"],
		usage: "skills [domain]",
		summary: "capability matrix",
		run: (args, kb) => {
			const q = args.join(" ").trim().toLowerCase();
			if (!q) {
				return {
					lines: [
						...[...kb.domains]
							.sort((a, b) => b.years - a.years)
							.map((d) =>
								out(
									`${d.label} ${yrs(d.years)} — ${d.summary}`,
									d.id.toUpperCase(),
								),
							),
						sys("`skills <domain>` to drill in"),
					],
				};
			}
			const domain = kb.domains.find(
				(d) => d.id.toLowerCase() === q || d.label.toLowerCase() === q,
			);
			const pool = domain
				? kb.skills.filter((s) => s.domain === domain.id)
				: kb.skills.filter((s) => s.name.toLowerCase().includes(q));
			if (pool.length === 0) {
				return { lines: [err(`no capability matches “${q}”`)] };
			}
			return {
				lines: pool.map((s) =>
					out(`${s.name} · ${describeEvidence(s)}`, s.domain.toUpperCase()),
				),
			};
		},
	},
	{
		name: "education",
		aliases: ["training", "credentials"],
		usage: "education",
		summary: "training ledger summary",
		run: (_a, kb) => ({
			lines: [
				kb.educationCount === 0
					? sys("Training ledger: no records on file.")
					: out(`${kb.educationCount} record(s) on file`, "LEDGER"),
				sys("`open education` for the full ledger"),
			],
		}),
	},
	{
		name: "contact",
		aliases: ["hire", "email", "github"],
		usage: "contact",
		summary: "public channels",
		run: (_a, kb) => {
			const s = kb.profile.social ?? {};
			const lines: ConsoleLine[] = [];
			if (s.github) lines.push(out(s.github, "GITHUB", s.github));
			if (s.linkedin) lines.push(out(s.linkedin, "LINKEDIN", s.linkedin));
			if (s.twitter) lines.push(out(s.twitter, "X", s.twitter));
			if (lines.length === 0) lines.push(sys("No public channels listed."));
			return { lines };
		},
	},
	{
		name: "open",
		aliases: ["cd", "goto", "go"],
		usage: "open <route>",
		summary: "switch workspace",
		run: (args, kb) => {
			const arg = args.join(" ").trim();
			if (!arg) {
				return {
					lines: [
						err("usage: open <route>"),
						sys(
							`routes: ${kb.routes.map((r) => r.label.toLowerCase()).join(" · ")}`,
						),
					],
				};
			}
			const route = findRoute(arg, kb);
			if (!route) return { lines: [err(`no workspace “${arg}”`)] };
			return {
				lines: [sys(`Switching to ${route.label.toUpperCase()} …`)],
				navigate: route.href,
			};
		},
	},
	{
		name: "clear",
		aliases: ["cls", "reset"],
		usage: "clear",
		summary: "wipe scrollback",
		run: () => ({ lines: [], clear: true }),
	},
];

/** Public command table (name/usage/summary) for UI chips + docs. */
export const COMMAND_LIST = COMMANDS.map(({ name, usage, summary }) => ({
	name,
	usage,
	summary,
}));

const BY_WORD = new Map<string, CommandSpec>();
for (const c of COMMANDS) {
	BY_WORD.set(c.name, c);
	for (const a of c.aliases) BY_WORD.set(a, c);
}

// ---------------------------------------------------------------------------
// Plain-English intent table (step 3). Ordered: first match wins.
// ---------------------------------------------------------------------------

const INTENTS: { test: RegExp; command: string }[] = [
	{ test: /\b(help|what can you do|how does this work)\b/, command: "help" },
	{
		test: /\b(contact|hire|reach|email|available|availability)\b/,
		command: "contact",
	},
	{
		test: /\b(degree|study|studied|education|qualif|certif|universit)/,
		command: "education",
	},
	{
		test: /\b(skills?|stack|languages?|tech|good at|know)\b/,
		command: "skills",
	},
	{
		test: /\b(experience|career|worked|employ|jobs?|roles?)\b/,
		command: "experience",
	},
	{ test: /\b(project|built|build|made|portfolio|ship)/, command: "projects" },
	{ test: /\b(who|about|yourself|bio)\b/, command: "whoami" },
];

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

export function runCommand(raw: string, kb: ConsoleKnowledge): ConsoleResult {
	const input = raw.trim();
	if (!input) return { lines: [] };

	const [head = "", ...rest] = input.split(/\s+/);
	const word = head.toLowerCase();

	// 1 + 2: command or alias.
	const direct = BY_WORD.get(word);
	if (direct) return direct.run(rest, kb);

	// 3: plain English (only for multi-word input — a lone typo goes to 4).
	const lower = input.toLowerCase();
	const intent =
		rest.length > 0 ? INTENTS.find((i) => i.test.test(lower)) : undefined;
	if (intent) {
		const spec = BY_WORD.get(intent.command);
		if (spec) {
			const res = spec.run([], kb);
			return { ...res, lines: [sys(`→ ${intent.command}`), ...res.lines] };
		}
	}

	// 4: typo recovery.
	// Short words get a tighter threshold so "hi" doesn't suggest "go".
	const maxD = word.length <= 3 ? 1 : 2;
	let best: { name: string; d: number } | null = null;
	for (const key of BY_WORD.keys()) {
		if (key.length < 2) continue;
		const d = levenshtein(word, key);
		if (d <= maxD && (!best || d < best.d)) best = { name: key, d };
	}
	return {
		lines: [
			err(`command not found: ${head}`),
			sys(best ? `did you mean “${best.name}”?` : "type `help` for commands"),
		],
	};
}

/**
 * Tab-completion: completes the command word, then (for `open`,
 * `project`, `skills`) the argument. Returns null when the prefix is
 * not unique.
 */
export function complete(raw: string, kb: ConsoleKnowledge): string | null {
	const m = raw.match(/^(\S*)(\s+(.*))?$/);
	if (!m) return null;
	const [, head = "", spaced, arg] = m;

	/** Unique hit, else the longest common prefix of all hits (shell-style). */
	const uniq = (cands: string[], prefix: string) => {
		const hits = Array.from(new Set(cands.filter((c) => c.startsWith(prefix))));
		if (hits.length === 0) return null;
		if (hits.length === 1) return hits[0];
		let lcp = hits[0];
		for (const h of hits) {
			while (!h.startsWith(lcp)) lcp = lcp.slice(0, -1);
		}
		return lcp.length > prefix.length ? lcp : null;
	};

	if (!spaced) {
		const names = COMMANDS.map((c) => c.name);
		const hit = uniq(names, head.toLowerCase());
		if (!hit) return null;
		// Trailing space only when the completion is a whole, unambiguous verb.
		const ambiguous = names.filter((n) => n.startsWith(hit)).length > 1;
		return ambiguous ? hit : `${hit} `;
	}

	const spec = BY_WORD.get(head.toLowerCase());
	const prefix = (arg ?? "").toLowerCase();
	let cands: string[] = [];
	if (spec?.name === "open")
		cands = kb.routes.map((r) => r.label.toLowerCase());
	else if (spec?.name === "project") cands = kb.projects.map((p) => p.slug);
	else if (spec?.name === "skills")
		cands = kb.domains.map((d) => d.id.toLowerCase());
	const hit = uniq(cands, prefix);
	return hit ? `${head} ${hit}` : null;
}
