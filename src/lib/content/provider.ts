/**
 * Content provider — the single seam between workspaces and the CMS.
 *
 * LIVE:     Supabase (read-only, anon key, public-read RLS) via
 *           `@azmr/db-supabase`. Configure with SUPABASE_URL and
 *           SUPABASE_ANON_KEY (server-only, no NEXT_PUBLIC_ prefix).
 * FALLBACK: logic, not data. When the env vars are unset OR a query fails,
 *           list accessors return [] and every workspace renders its
 *           designed "no records on file" state. There is deliberately no
 *           static content set: nothing about the owner's work is written
 *           into the code, so nothing invented can leak onto the site.
 *           The only constants are the identity fields in IDENTITY below.
 *
 * RULE: workspaces and routes read content only through this module.
 * Only import this module from server components.
 *
 * See docs/AZMARA_DB_MIGRATION.md.
 */

// Must load before the adapter: moves its audit log off the read-only disk.
import "./runtime-env";
import { SupabaseAdapter } from "@azmr/db-supabase";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { fetchGithubFeed } from "@/lib/github/feed";
import {
	mergeProjects,
	type ProjectOverride,
	rankLanguages,
	repoId,
} from "@/lib/github/feed-core";
import type { ResumeContent } from "@/lib/resume/model";
import { parseVersionRow } from "@/lib/resume/version-row";
import { parseArrangement, parseEmploymentType } from "./role-details";
import {
	computeSkills,
	type RepoLanguages,
	rollup,
	type SkillRow,
} from "./skill-evidence";
import type {
	EducationRecord,
	ExperienceEntry,
	Post,
	Profile,
	Project,
	ResumeStage,
	ResumeVersion,
	ResumeVersionRules,
	Skill,
	SkillDomain,
	StatusRow,
	WorkItem,
} from "./types";

// ---------------------------------------------------------------------------
// Backend plumbing
// ---------------------------------------------------------------------------

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;

/** null when unconfigured → every list accessor serves an empty list. */
const db = url && key ? new SupabaseAdapter(createClient(url, key)) : null;

type Row = Record<string, unknown>;

/** Try the backend; on ANY failure log and serve the fallback value. */
async function withFallback<T>(
	label: string,
	live: (db: SupabaseAdapter) => Promise<T>,
	fallback: () => T,
): Promise<T> {
	if (!db) return fallback();
	try {
		return await live(db);
	} catch (error) {
		console.error(`[content] ${label} failed; serving fallback`, error);
		return fallback();
	}
}

/** List fallback: no records rather than invented ones. */
const none = (): never[] => [];

const bySort = (a: Row, b: Row) =>
	Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0);

const str = (v: unknown): string | undefined =>
	typeof v === "string" && v.length > 0 ? v : undefined;

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

/** A `projects` row: an override for a GitHub repo, or a non-GitHub project. */
function toOverride(r: Row): ProjectOverride {
	return {
		id: r.id as string,
		repoOwner: str(r.repo_owner),
		repoName: str(r.repo_name),
		slug: str(r.slug),
		name: str(r.name),
		caption: str(r.caption),
		year: str(r.year),
		stack: (r.stack as string[]) ?? [],
		highlights: (r.highlights as string[]) ?? [],
		href: str(r.href),
		image: str(r.image),
		hidden: Boolean(r.hidden),
		pinned: Boolean(r.pinned),
		sortOrder: Number(r.sort_order ?? 0),
	};
}

/**
 * Public repos from GitHub (see `@/lib/github/feed`), merged with the
 * owner's overrides from the `projects` table. Either side can be
 * unavailable: no DB → repos with GitHub's own copy; no GitHub → only
 * hand-written projects; neither → [] and the empty state.
 */
export async function getProjects(): Promise<Project[]> {
	const [overrides, feed] = await Promise.all([
		withFallback(
			"getProjectOverrides",
			async (d) => (await d.getAll<Row>("projects")).map(toOverride),
			none,
		),
		fetchGithubFeed(),
	]);
	return mergeProjects(feed.repos, feed.signals, overrides);
}

export async function getProject(slug: string): Promise<Project | null> {
	const projects = await getProjects();
	return projects.find((p) => p.slug === slug) ?? null;
}

// ---------------------------------------------------------------------------
// Experience
// ---------------------------------------------------------------------------

/** "2023-10-01" (Postgres date) → "2023-10". */
const ymOf = (v: unknown): string | undefined =>
	typeof v === "string" && v.length >= 7 ? v.slice(0, 7) : undefined;

/**
 * Jobs, newest first, each with the work done in it and the skills each
 * work item used. `year` and `state` are derived from the dates.
 * Cached per request: /skills reads it again to compute evidence.
 */
export const getExperience = cache(
	async (): Promise<ExperienceEntry[]> =>
		withFallback(
			"getExperience",
			async (d) => {
				const [jobs, items, links] = await Promise.all([
					d.getAll<Row>("experience"),
					d.getAll<Row>("work_items"),
					d.getAll<Row>("work_item_skills"),
				]);

				const skillsByItem = new Map<string, string[]>();
				for (const l of links) {
					const id = l.work_item_id as string;
					skillsByItem.set(id, [
						...(skillsByItem.get(id) ?? []),
						l.skill_id as string,
					]);
				}
				const workByJob = new Map<string, WorkItem[]>();
				for (const i of [...items].sort(bySort)) {
					const job = i.experience_id as string;
					workByJob.set(job, [
						...(workByJob.get(job) ?? []),
						{
							id: i.id as string,
							description: i.description as string,
							skills: skillsByItem.get(i.id as string) ?? [],
						},
					]);
				}

				return jobs
					.map((r): ExperienceEntry => {
						const start = ymOf(r.start_date) ?? "";
						const end = ymOf(r.end_date);
						return {
							id: r.id as string,
							slug: r.slug as string,
							org: r.org as string,
							role: r.role as string,
							start,
							end,
							year: start.slice(0, 4),
							state: end ? "ESTABLISHED" : "ACTIVE",
							description: str(r.description),
							work: workByJob.get(r.id as string) ?? [],
							employmentType: parseEmploymentType(r.employment_type),
							arrangement: parseArrangement(r.arrangement),
							location: str(r.location),
							kind: str(r.kind),
						};
					})
					.sort(
						(a, b) =>
							b.start.localeCompare(a.start) ||
							(Number(jobs.find((j) => j.id === a.id)?.sort_order) || 0) -
								(Number(jobs.find((j) => j.id === b.id)?.sort_order) || 0),
					);
			},
			none,
		),
);

// ---------------------------------------------------------------------------
// Profile (singleton)
// ---------------------------------------------------------------------------

/**
 * Identity constants — the only content kept in code, so the shell can
 * still say whose site this is when the backend is down. No bio, history
 * or claims here: those live in the `profile` row and nowhere else.
 */
const IDENTITY: Profile = {
	name: "Alshafaraz Gazi",
	role: "Full-Stack Developer",
	location: "Auckland, New Zealand",
	availability: true,
	email: "alshafaraz.gazi@gmail.com",
	social: {
		github: "https://github.com/coderchef26",
		linkedin: "https://www.linkedin.com/in/gazi-ah/",
		instagram: "https://www.instagram.com/coderchef26/",
	},
};

export async function getProfile(): Promise<Profile> {
	return withFallback(
		"getProfile",
		async (d) => {
			const [r] = await d.findWhere<Row>("profile", [
				{ column: "id", operator: "eq", value: 1 },
			]);
			if (!r) throw new Error("profile row missing");
			return {
				name: r.name as string,
				role: r.role as string,
				location: str(r.location) ?? IDENTITY.location,
				availability: Boolean(r.availability),
				email: str(r.email) ?? IDENTITY.email,
				bio: str(r.bio),
				social: {
					github: str(r.github) ?? IDENTITY.social?.github,
					linkedin: str(r.linkedin) ?? IDENTITY.social?.linkedin,
					instagram: str(r.instagram) ?? IDENTITY.social?.instagram,
					twitter: str(r.twitter),
				},
			};
		},
		() => IDENTITY,
	);
}

// ---------------------------------------------------------------------------
// Education / training ledger
// ---------------------------------------------------------------------------

function sortEducation(list: EducationRecord[]): EducationRecord[] {
	return [...list].sort((a, b) => {
		// In-progress records (no endYear) sort to the top.
		if (!a.endYear && b.endYear) return -1;
		if (a.endYear && !b.endYear) return 1;
		return (b.endYear ?? b.startYear).localeCompare(a.endYear ?? a.startYear);
	});
}

/**
 * Qualifications and certifications, newest first. May be empty —
 * credentials are not invented. Consumers must render an empty state.
 */
export async function getEducation(): Promise<EducationRecord[]> {
	return withFallback(
		"getEducation",
		async (d) =>
			sortEducation(
				(await d.getAll<Row>("education")).map((r) => ({
					id: r.id as string,
					institution: r.institution as string,
					credential: r.credential as string,
					kind: r.kind as EducationRecord["kind"],
					startYear: String(r.start_year),
					endYear: r.end_year == null ? undefined : String(r.end_year),
					field: str(r.field),
					location: str(r.location),
					notes: (r.notes as string[]) ?? [],
				})),
			),
		none,
	);
}

// ---------------------------------------------------------------------------
// HUD status rows
// ---------------------------------------------------------------------------

async function statusRows(
	d: SupabaseAdapter,
	scope: "system" | "resume",
): Promise<StatusRow[]> {
	const rows = await d.findWhere<Row>("status_rows", [
		{ column: "scope", operator: "eq", value: scope },
	]);
	return rows.sort(bySort).map((r) => ({
		label: r.label as string,
		values: (r.values as string[]) ?? [],
	}));
}

/** System status rows for the HUD StatusTable (home + experience readouts). */
export async function getSystemStatus(): Promise<StatusRow[]> {
	return withFallback("getSystemStatus", (d) => statusRows(d, "system"), none);
}

// ---------------------------------------------------------------------------
// Resume engine
// ---------------------------------------------------------------------------

/** Pipeline stage copy: SCANNING → MATCHING → BUILDING → EXPORTING. */
export async function getResumeStages(): Promise<ResumeStage[]> {
	return withFallback(
		"getResumeStages",
		async (d) =>
			(await d.getAll<Row>("resume_stages")).sort(bySort).map((r) => ({
				key: r.key as ResumeStage["key"],
				title: r.title as string,
				subtitle: r.subtitle as string,
			})),
		none,
	);
}

/** Generator readout rows (target role, formats, vault size, source). */
export async function getResumeStatus(): Promise<StatusRow[]> {
	return withFallback("getResumeStatus", (d) => statusRows(d, "resume"), none);
}

/** Versioned resume vault, newest first. */
export async function getResumeVault(): Promise<ResumeVersion[]> {
	return withFallback(
		"getResumeVault",
		async (d) =>
			(await d.getAll<Row>("resume_versions"))
				.sort((a, b) => String(b.issued_at).localeCompare(String(a.issued_at)))
				.map((r) => ({
					label: r.label as string,
					values: [r.target_role as string, String(r.issued_at)],
				})),
		none,
	);
}

/** Published resume versions (RLS hides the rest), in display order. */
export async function getResumeVersions(): Promise<ResumeVersionRules[]> {
	return withFallback(
		"getResumeVersions",
		async (d) =>
			(await d.getAll<Row>("resume_versions"))
				.sort(bySort)
				.map(parseVersionRow)
				.filter((v): v is ResumeVersionRules => v !== null),
		none,
	);
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://coderchef26.dev";

/**
 * Everything a resume can draw on. Projects are fetched only when the
 * version asks for them (they pull in the GitHub feed).
 */
export async function getResumeContent(
	withProjects: boolean,
): Promise<ResumeContent> {
	const [profile, experience, skills, domains, education, projects] =
		await Promise.all([
			getProfile(),
			getExperience(),
			getSkills(),
			getSkillDomains(),
			getEducation(),
			withProjects ? getProjects() : Promise.resolve([]),
		]);
	return {
		profile,
		experience,
		skills: skills.map(({ id, name, domain }) => ({ id, name, domain })),
		domains: domains.map(({ id, label }) => ({ id, label })),
		education,
		projects,
		siteUrl: SITE_URL,
	};
}

/** True when the database answers. List accessors hide outages behind []. */
export async function isContentBackendUp(): Promise<boolean> {
	if (!db) return false;
	try {
		await db.getAll<Row>("profile");
		return true;
	} catch {
		return false;
	}
}

// ---------------------------------------------------------------------------
// Skills / capability matrix
// ---------------------------------------------------------------------------

/**
 * Skills and domains computed from evidence (work items + public repos)
 * by `skill-evidence.ts`. Nothing here is self-rated; skills and domains
 * without evidence are left out. Cached per request.
 */
const getSkillMatrix = cache(async () => {
	const [rows, domainRows, experience, feed] = await Promise.all([
		withFallback(
			"getSkills",
			async (d) =>
				(await d.getAll<Row>("skills")).map(
					(r): SkillRow => ({
						id: r.id as string,
						name: r.name as string,
						domain: r.domain as string,
						githubLanguages: (r.github_languages as string[]) ?? [],
					}),
				),
			none,
		),
		withFallback(
			"getSkillDomains",
			async (d) =>
				(await d.getAll<Row>("skill_domains")).sort(bySort).map((r) => ({
					id: r.id as string,
					label: r.label as string,
					summary: r.summary as string,
				})),
			none,
		),
		getExperience(),
		fetchGithubFeed(),
	]);

	const repos: RepoLanguages[] = feed.repos.map((r) => {
		const id = repoId(r.owner.login, r.name);
		return {
			repo: id,
			pushedAt: r.pushed_at,
			languages: rankLanguages(feed.signals.get(id)?.languages),
		};
	});
	const now = new Date();
	return rollup(
		computeSkills(rows, experience, repos, now),
		domainRows,
		experience,
		now,
	);
});

/** Radar axes in render order (clockwise from 12 o'clock), with evidence. */
export async function getSkillDomains(): Promise<SkillDomain[]> {
	return (await getSkillMatrix()).domains;
}

/** Skills with evidence, strongest first. Callers group by `domain`. */
export async function getSkills(): Promise<Skill[]> {
	return (await getSkillMatrix()).skills;
}

// ---------------------------------------------------------------------------
// Blog posts — Supabase-only, no static fallback (there is no content to
// fall back to; this is new, not migrated). Unconfigured or erroring
// Supabase means an empty list, never a crash.
// ---------------------------------------------------------------------------

/** ~200 wpm, matching common blog-UI convention. Never stored — always derived. */
function readingTime(body: string): number {
	const words = body.trim().split(/\s+/).filter(Boolean).length;
	return Math.max(1, Math.round(words / 200));
}

function toPost(r: Row, withBody: boolean): Post {
	return {
		id: r.id as string,
		slug: r.slug as string,
		title: r.title as string,
		excerpt: r.excerpt as string,
		publishedAt: r.published_at as string,
		readingTimeMin: readingTime(r.body as string),
		tags: (r.tags as string[]) ?? [],
		image: str(r.cover_image),
		content: withBody ? (r.body as string) : undefined,
	};
}

/** Published posts, newest first. The anon-key RLS policy already excludes drafts. */
export async function getPosts(): Promise<Post[]> {
	return withFallback(
		"getPosts",
		async (d) =>
			(await d.getAll<Row>("posts"))
				.filter((r) => r.published_at != null)
				.sort((a, b) =>
					String(b.published_at).localeCompare(String(a.published_at)),
				)
				.map((r) => toPost(r, false)),
		() => [],
	);
}

export async function getPost(slug: string): Promise<Post | null> {
	return withFallback(
		"getPost",
		async (d) => {
			const [r] = await d.findWhere<Row>("posts", [
				{ column: "slug", operator: "eq", value: slug },
			]);
			return r && r.published_at != null ? toPost(r, true) : null;
		},
		() => null,
	);
}
