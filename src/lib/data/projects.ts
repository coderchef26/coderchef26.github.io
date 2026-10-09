/**
 * Project queue data (plan §4: Media Queue → Projects).
 * This is ALSO the fallback path: when the Supabase backend is unconfigured
 * or unreachable the provider serves these rows, so the site never goes dark.
 * See docs/AZMARA_DB_MIGRATION.md §6.
 *
 * Consume via `@/lib/content/provider` — workspaces must not import this
 * module directly (see the provider header for the rule).
 */
export type Project = {
	id: string;
	name: string;
	caption: string;
	year: string;
	stack: string[];
	highlights: string[];
	href?: string;
	/**
	 * Public GitHub repo backing this project. When present the queue shows
	 * a live build/deploy readout from the public GitHub REST API.
	 * Omit for private/non-GitHub work — the UI degrades silently.
	 */
	repo?: { owner: string; name: string };
};

export const PROJECTS: Project[] = [
	{
		id: "azmara-platform",
		name: "Azmara Platform",
		caption: "Data-first application runtime — nine published npm packages",
		year: "2026",
		stack: ["TypeScript", "pnpm", "Turborepo", "Vitest", "Biome"],
		highlights: [
			"Reactive Signal core with a chainable, type-safe query builder",
			"Pluggable persistence: SQLite and Supabase/PostgREST adapters",
			"Capability-scoped AI sandbox and OWASP policy engine",
		],
		href: "https://github.com/azmara-labs/platform",
		repo: { owner: "azmara-labs", name: "platform" },
	},
	{
		id: "coderchef-os",
		name: "CoderChef OS",
		caption: "This portfolio — a command-center web OS",
		year: "2026",
		stack: ["Next.js", "TypeScript", "Tailwind v4", "Prismic"],
		highlights: [
			"Single glass surface, fluid to any screen",
			"Server-first HUD design system",
			"Lighthouse 95+ budget",
		],
		href: "https://github.com/coderchef26/coderchef26.github.io",
		repo: { owner: "coderchef26", name: "coderchef26.github.io" },
	},
	{
		id: "atlas-assistant",
		name: "ATLAS Assistant",
		caption: "Voice-driven portfolio AI",
		year: "2025",
		stack: ["Web Speech API", "NLP", "React"],
		highlights: [
			"Speech synthesis + recognition",
			"Context-aware navigation",
		],
	},
	{
		id: "resume-engine",
		name: "Resume Engine",
		caption: "Role-targeted resume generation",
		year: "2026",
		stack: ["React PDF", "AI SDK", "Zod"],
		highlights: ["JD analysis → skills matching", "PDF + DOCX export"],
	},
	{
		id: "enterprise-payroll",
		name: "Enterprise Payroll",
		caption: "High-volume payroll platform",
		year: "2023",
		stack: ["C#", ".NET", "SQL Server"],
		highlights: ["100K+ records daily", "Audit-grade reporting"],
	},
];
