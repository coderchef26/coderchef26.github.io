/**
 * Capability matrix — radar axes + per-skill telemetry (plan §4: Skills
 * workspace, "skills radar — genuine data viz: categories around the sweep").
 *
 * These rows are the documented fallback path for the content provider, not a
 * placeholder to delete: `src/lib/content/provider.ts` reads them until the
 * Supabase adapter lands (docs/AZMARA_DB_MIGRATION.md §3 schema).
 *
 * `level` is a 0–100 self-assessed proficiency. Domain levels are NOT averages
 * of their skills — they are a deliberate rollup, so keep them hand-set.
 */

export type SkillDomainRow = {
	id: string;
	/** Radar axis label — keep ≤ 12 chars so labels don't collide. */
	label: string;
	level: number;
	summary: string;
};

/** Radar axes, clockwise from 12 o'clock. Order is the render order. */
export const SKILL_DOMAINS: SkillDomainRow[] = [
	{
		id: "frontend",
		label: "Frontend",
		level: 94,
		summary:
			"TypeScript, React 19 and the Next.js App Router as the default surface.",
	},
	{
		id: "interface",
		label: "UX / UI",
		level: 82,
		summary: "Design tokens, motion systems and accessible component kits.",
	},
	{
		id: "backend",
		label: "Backend",
		level: 88,
		summary: "C#/.NET and PHP services behind typed, versioned API contracts.",
	},
	{
		id: "data",
		label: "Data",
		level: 85,
		summary: "Relational modelling, query tuning and Python-driven mining.",
	},
	{
		id: "cloud",
		label: "Cloud / CI",
		level: 78,
		summary:
			"Vercel and Azure delivery with automated build and release gates.",
	},
	{
		id: "security",
		label: "Security",
		level: 72,
		summary:
			"Threat modelling, dependency hygiene and least-privilege data access.",
	},
	{
		id: "ai",
		label: "AI Systems",
		level: 76,
		summary:
			"LLM tooling, agents and retrieval wired into shipping product work.",
	},
	{
		id: "architecture",
		label: "Architecture",
		level: 86,
		summary: "System decomposition, migration seams and long-lived boundaries.",
	},
];

export type SkillRow = {
	id: string;
	name: string;
	/** SkillDomainRow["id"] this skill rolls up into. */
	domain: string;
	level: number;
	years: number;
};

export const SKILLS: SkillRow[] = [
	{
		id: "typescript",
		name: "TypeScript",
		domain: "frontend",
		level: 95,
		years: 8,
	},
	{ id: "react", name: "React", domain: "frontend", level: 93, years: 8 },
	{ id: "nextjs", name: "Next.js", domain: "frontend", level: 92, years: 5 },
	{
		id: "tailwind",
		name: "Tailwind CSS",
		domain: "interface",
		level: 88,
		years: 4,
	},
	{
		id: "motion",
		name: "Framer Motion",
		domain: "interface",
		level: 80,
		years: 3,
	},
	{
		id: "design-systems",
		name: "Design Systems",
		domain: "interface",
		level: 84,
		years: 6,
	},
	{ id: "csharp", name: "C# / .NET", domain: "backend", level: 90, years: 11 },
	{ id: "php", name: "PHP", domain: "backend", level: 82, years: 9 },
	{ id: "node", name: "Node.js", domain: "backend", level: 84, years: 6 },
	{
		id: "sql-server",
		name: "SQL Server",
		domain: "data",
		level: 90,
		years: 12,
	},
	{ id: "postgres", name: "PostgreSQL", domain: "data", level: 83, years: 5 },
	{ id: "python", name: "Python", domain: "data", level: 80, years: 6 },
	{ id: "etl", name: "ETL & Reporting", domain: "data", level: 78, years: 7 },
	{ id: "vercel", name: "Vercel", domain: "cloud", level: 82, years: 3 },
	{ id: "azure", name: "Azure", domain: "cloud", level: 76, years: 5 },
	{ id: "cicd", name: "CI/CD Pipelines", domain: "cloud", level: 79, years: 6 },
	{
		id: "threat-modelling",
		name: "Threat Modelling",
		domain: "security",
		level: 72,
		years: 4,
	},
	{
		id: "appsec",
		name: "App Hardening",
		domain: "security",
		level: 74,
		years: 5,
	},
	{
		id: "llm-integration",
		name: "LLM Integration",
		domain: "ai",
		level: 78,
		years: 2,
	},
	{
		id: "agent-tooling",
		name: "Agent Tooling",
		domain: "ai",
		level: 74,
		years: 2,
	},
	{
		id: "system-design",
		name: "System Design",
		domain: "architecture",
		level: 86,
		years: 7,
	},
	{
		id: "latex",
		name: "LaTeX / Specs",
		domain: "architecture",
		level: 84,
		years: 7,
	},
];
