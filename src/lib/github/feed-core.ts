/**
 * GitHub project feed — pure core (no I/O).
 *
 * Turns raw GitHub/npm responses plus the owner's DB overrides into the
 * Project list that /projects renders. Kept free of fetch, env and path
 * aliases so it can be unit-tested with `node --test` (see tests/).
 *
 * Rules (decided 31 Dec 2026):
 * - Every public, non-fork, non-archived repo of the listed owners shows
 *   up automatically, except community-health (`.github`) and profile
 *   README (`<owner>/<owner>`) repos.
 * - A `projects` row matching a repo overrides its copy, can hide it or
 *   pin it. A row with no repo is a hand-written, non-GitHub project.
 * - "Rating" is a set of real signals, never a synthetic score.
 */

import type { BuildState, Project, ProjectStats } from "../content/types";

/** The subset of GitHub's repo payload the feed reads. */
export interface GhRepo {
	name: string;
	owner: { login: string };
	description: string | null;
	html_url: string;
	homepage: string | null;
	fork: boolean;
	archived: boolean;
	private: boolean;
	stargazers_count: number;
	forks_count: number;
	created_at: string;
	pushed_at: string;
	default_branch: string;
	topics?: string[];
}

/** Per-repo signals fetched after listing. Any of them may be missing. */
export interface RepoSignals {
	commits90d?: number;
	/** True when the commit count hit the page cap (shown as "100+"). */
	commits90dCapped?: boolean;
	build?: BuildState;
	release?: string;
	languages?: Record<string, number>;
	npmWeekly?: number;
	npmPackages?: number;
}

/** A `projects` table row, as the provider maps it. */
export interface ProjectOverride {
	id: string;
	repoOwner?: string;
	repoName?: string;
	slug?: string;
	name?: string;
	caption?: string;
	year?: string;
	stack: string[];
	highlights: string[];
	href?: string;
	image?: string;
	hidden: boolean;
	pinned: boolean;
	sortOrder: number;
}

export const repoId = (owner: string, name: string) =>
	`${owner}/${name}`.toLowerCase();

/** Should this repo appear in the feed at all? */
export function isListable(repo: GhRepo): boolean {
	if (repo.private || repo.fork || repo.archived) return false;
	if (repo.name === ".github") return false;
	// `<owner>/<owner>` is GitHub's profile-README convention.
	if (repo.name.toLowerCase() === repo.owner.login.toLowerCase()) return false;
	return true;
}

/** The subset of a GitHub check run the build state reads. */
export interface CheckRun {
	name: string;
	conclusion: string | null;
	started_at: string | null;
	app?: { slug?: string } | null;
}

/**
 * Housekeeping runs that aren't the build. Dependabot's update jobs run
 * on the default branch (as the `dependabot` app, or as an Actions job
 * named "Dependabot…") and fail for reasons unrelated to the code, e.g.
 * an unresolvable version bump.
 */
const NON_BUILD_APPS = new Set(["dependabot"]);
const NON_BUILD_NAME = /^dependabot\b/i;

/**
 * Conclusions of the runs that describe the build: non-build apps are
 * dropped and only the latest run of each check name counts, so an old
 * failure that was re-run green doesn't mark the build failing.
 */
export function latestBuildRuns(runs: CheckRun[]): (string | null)[] {
	const latest = new Map<string, CheckRun>();
	for (const r of runs) {
		if (r.app?.slug && NON_BUILD_APPS.has(r.app.slug)) continue;
		if (NON_BUILD_NAME.test(r.name)) continue;
		const seen = latest.get(r.name);
		if (
			!seen ||
			Date.parse(r.started_at ?? "") > Date.parse(seen.started_at ?? "")
		)
			latest.set(r.name, r);
	}
	return [...latest.values()].map((r) => r.conclusion);
}

/** Collapse check runs + commit statuses into one state. */
export function buildState(
	checkConclusions: (string | null)[],
	statusStates: string[],
): BuildState {
	const all = [...checkConclusions.map((c) => c ?? "pending"), ...statusStates];
	if (all.length === 0) return "unknown";
	const failed = ["failure", "error", "timed_out", "action_required"];
	if (all.some((s) => failed.includes(s))) return "failing";
	if (all.some((s) => s === "pending" || s === "queued" || s === "in_progress"))
		return "pending";
	if (all.some((s) => s === "success")) return "passing";
	// Only neutral/skipped/cancelled results: nothing to report.
	return "unknown";
}

/** Languages by bytes, largest first. */
export function rankLanguages(
	bytes: Record<string, number> | undefined,
): { name: string; bytes: number }[] {
	return Object.entries(bytes ?? {})
		.map(([name, n]) => ({ name, bytes: n }))
		.sort((a, b) => b.bytes - a.bytes);
}

/** "https://github.com/Org/Repo.git" / "git+https://…" → "org/repo". */
export function repoFromUrl(url: string | undefined): string | undefined {
	const m = url?.match(
		/github\.com[/:]([^/]+)\/([^/#?]+?)(?:\.git)?(?:[/#?]|$)/i,
	);
	return m ? repoId(m[1], m[2]) : undefined;
}

function toStats(repo: GhRepo, s: RepoSignals | undefined): ProjectStats {
	return {
		stars: repo.stargazers_count,
		forks: repo.forks_count,
		pushedAt: repo.pushed_at,
		commits90d: s?.commits90d,
		commits90dCapped: s?.commits90dCapped,
		build: s?.build ?? "unknown",
		release: s?.release,
		npmWeekly: s?.npmWeekly,
		npmPackages: s?.npmPackages,
		languages: rankLanguages(s?.languages),
	};
}

function fromRepo(
	repo: GhRepo,
	signals: RepoSignals | undefined,
	o: ProjectOverride | undefined,
	slug: string,
): Project {
	const stats = toStats(repo, signals);
	const languageStack = stats.languages.slice(0, 4).map((l) => l.name);
	return {
		id: repoId(repo.owner.login, repo.name),
		slug: o?.slug ?? slug,
		name: o?.name ?? repo.name,
		caption: o?.caption ?? repo.description ?? "",
		year: o?.year ?? repo.created_at.slice(0, 4),
		stack: o && o.stack.length > 0 ? o.stack : languageStack,
		highlights: o?.highlights ?? [],
		href: o?.href ?? (repo.homepage || undefined) ?? repo.html_url,
		image: o?.image,
		repo: { owner: repo.owner.login, name: repo.name },
		stats,
	};
}

function fromOverride(o: ProjectOverride): Project | null {
	// A hand-written project needs its own copy; skip incomplete rows.
	if (!o.slug || !o.name || !o.caption || !o.year) return null;
	return {
		id: o.id,
		slug: o.slug,
		name: o.name,
		caption: o.caption,
		year: o.year,
		stack: o.stack,
		highlights: o.highlights,
		href: o.href,
		image: o.image,
	};
}

/**
 * Merge listable repos with overrides. Order: pinned rows by sort order,
 * then everything else by most recent push (hand-written projects, which
 * have no push date, go last in sort order).
 */
export function mergeProjects(
	repos: GhRepo[],
	signals: Map<string, RepoSignals>,
	overrides: ProjectOverride[],
): Project[] {
	const byRepo = new Map<string, ProjectOverride>();
	const standalone: ProjectOverride[] = [];
	for (const o of overrides) {
		if (o.repoOwner && o.repoName)
			byRepo.set(repoId(o.repoOwner, o.repoName), o);
		else standalone.push(o);
	}

	// Repo names are the default slug; prefix the owner only on a clash.
	const listable = repos.filter(isListable);
	const nameCount = new Map<string, number>();
	for (const r of listable) {
		const k = r.name.toLowerCase();
		nameCount.set(k, (nameCount.get(k) ?? 0) + 1);
	}

	type Ranked = {
		project: Project;
		pinned: boolean;
		order: number;
		at: number;
	};
	const ranked: Ranked[] = [];

	for (const repo of listable) {
		const id = repoId(repo.owner.login, repo.name);
		const o = byRepo.get(id);
		if (o?.hidden) continue;
		const clash = (nameCount.get(repo.name.toLowerCase()) ?? 0) > 1;
		const slug = (
			clash ? `${repo.owner.login}-${repo.name}` : repo.name
		).toLowerCase();
		ranked.push({
			project: fromRepo(repo, signals.get(id), o, slug),
			pinned: o?.pinned ?? false,
			order: o?.sortOrder ?? 0,
			at: Date.parse(repo.pushed_at) || 0,
		});
	}

	for (const o of standalone) {
		if (o.hidden) continue;
		const project = fromOverride(o);
		if (project)
			ranked.push({ project, pinned: o.pinned, order: o.sortOrder, at: 0 });
	}

	return ranked
		.sort((a, b) => {
			if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
			if (a.pinned) return a.order - b.order;
			if (a.at !== b.at) return b.at - a.at;
			return a.order - b.order;
		})
		.map((r) => r.project);
}
