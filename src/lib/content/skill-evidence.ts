/**
 * Skill evidence — pure calculation (no I/O), tested in
 * tests/skill-evidence.test.ts.
 *
 * Skills are never rated by hand (decided 31 Dec 2026). Each skill's
 * standing is computed from:
 *   - work items it is tagged on, and the jobs those items belong to
 *     (roles, months of use with overlapping jobs counted once, recency)
 *   - public GitHub repos whose languages map to it
 * There is no 0–100 score. `weight` exists only to size the radar and
 * meters relative to the strongest entry; the UI labels it in years.
 */

import type {
	ExperienceEntry,
	Skill,
	SkillDomain,
	SkillEvidence,
} from "./types";

/** "2023-10" (or a full ISO date) → months since year 0. */
function monthIndex(ym: string): number {
	const [y, m] = ym.split("-").map(Number);
	return y * 12 + (m - 1);
}

function ymFromIndex(i: number): string {
	return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

/** "YYYY-MM" for a Date. */
export function ym(d: Date): string {
	return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Months covered by the union of [start, end] intervals, both ends
 * inclusive; a missing end means "to `now`". Overlaps count once.
 */
export function unionMonths(
	spans: { start: string; end?: string }[],
	now: string,
): number {
	const ranges = spans
		.map((s) => [monthIndex(s.start), monthIndex(s.end ?? now)] as const)
		.filter(([a, b]) => b >= a)
		.sort((x, y) => x[0] - y[0]);
	let total = 0;
	let cur: [number, number] | null = null;
	for (const [a, b] of ranges) {
		if (cur && a <= cur[1] + 1) {
			cur[1] = Math.max(cur[1], b);
		} else {
			if (cur) total += cur[1] - cur[0] + 1;
			cur = [a, b];
		}
	}
	if (cur) total += cur[1] - cur[0] + 1;
	return total;
}

/** Skill row as stored: identity, grouping and GitHub language aliases. */
export interface SkillRow {
	id: string;
	name: string;
	domain: string;
	githubLanguages: string[];
}

/** One public repo's languages (bytes) and last push. */
export interface RepoLanguages {
	repo: string;
	pushedAt: string;
	languages: { name: string; bytes: number }[];
}

/** Compute evidence for every skill row. Skills with no evidence are kept (zeros). */
export function computeSkills(
	rows: SkillRow[],
	experience: ExperienceEntry[],
	repos: RepoLanguages[],
	now: Date,
): Skill[] {
	const nowYm = ym(now);

	return rows.map((row) => {
		const jobs = experience.filter((e) =>
			e.work.some((w) => w.skills.includes(row.id)),
		);
		const workItems = experience.reduce(
			(n, e) => n + e.work.filter((w) => w.skills.includes(row.id)).length,
			0,
		);
		const months = unionMonths(
			jobs.map((e) => ({ start: e.start, end: e.end })),
			nowYm,
		);

		const aliases = new Set(
			[row.name, ...row.githubLanguages].map((s) => s.toLowerCase()),
		);
		let githubBytes = 0;
		let repoCount = 0;
		let lastRepo = -1;
		for (const r of repos) {
			const bytes = r.languages
				.filter((l) => aliases.has(l.name.toLowerCase()))
				.reduce((n, l) => n + l.bytes, 0);
			if (bytes > 0) {
				githubBytes += bytes;
				repoCount += 1;
				const pushed = Date.parse(r.pushedAt);
				if (!Number.isNaN(pushed))
					lastRepo = Math.max(lastRepo, monthIndex(ym(new Date(pushed))));
			}
		}

		const lastJob = jobs.length
			? Math.max(...jobs.map((e) => monthIndex(e.end ?? nowYm)))
			: -1;
		const last = Math.max(lastJob, lastRepo);
		const current = jobs.some((e) => !e.end);

		const evidence: SkillEvidence = {
			roles: jobs.length,
			months,
			workItems,
			repos: repoCount,
			githubBytes,
			lastUsed: current ? "now" : last >= 0 ? ymFromIndex(last) : undefined,
		};
		return {
			id: row.id,
			name: row.name,
			domain: row.domain,
			years: Math.round((months / 12) * 10) / 10,
			weight: 0,
			evidence,
		};
	});
}

/** Has any evidence at all — skills without it aren't shown. */
export const hasEvidence = (s: Skill) =>
	s.evidence.workItems > 0 || s.evidence.repos > 0;

/**
 * Fill `weight` (0–100, relative to the strongest) on skills and build
 * domain rollups. A domain's years are the union of its skills' jobs,
 * not a sum, so parallel skills in one job don't inflate it.
 */
export function rollup(
	skills: Skill[],
	domains: { id: string; label: string; summary: string }[],
	experience: ExperienceEntry[],
	now: Date,
): { skills: Skill[]; domains: SkillDomain[] } {
	const shown = skills.filter(hasEvidence);
	const maxMonths = Math.max(1, ...shown.map((s) => s.evidence.months));
	const weighted = shown
		.map((s) => ({
			...s,
			weight: Math.round((s.evidence.months / maxMonths) * 100),
		}))
		.sort(
			(a, b) =>
				b.evidence.months - a.evidence.months ||
				b.evidence.workItems - a.evidence.workItems ||
				b.evidence.githubBytes - a.evidence.githubBytes,
		);

	const nowYm = ym(now);
	const rolled = domains
		.map((d) => {
			const ids = new Set(
				weighted.filter((s) => s.domain === d.id).map((s) => s.id),
			);
			const jobs = experience.filter((e) =>
				e.work.some((w) => w.skills.some((id) => ids.has(id))),
			);
			const months = unionMonths(
				jobs.map((e) => ({ start: e.start, end: e.end })),
				nowYm,
			);
			return { ...d, months, size: ids.size };
		})
		.filter((d) => d.size > 0);
	const maxDomain = Math.max(1, ...rolled.map((d) => d.months));

	return {
		skills: weighted,
		domains: rolled.map((d) => ({
			id: d.id,
			label: d.label,
			summary: d.summary,
			years: Math.round((d.months / 12) * 10) / 10,
			weight: Math.round((d.months / maxDomain) * 100),
		})),
	};
}

/** 0.5 → "6 mo", 1 → "1 yr", 4.5 → "4.5 yrs". */
export function yrs(years: number): string {
	if (years < 1) return `${Math.round(years * 12)} mo`;
	return years === 1 ? "1 yr" : `${years} yrs`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "2 roles · 4.5 yrs · 12 work items · 3 repos · last used now". */
export function describeEvidence(s: Skill): string {
	const e = s.evidence;
	const parts: string[] = [];
	if (e.roles > 0) parts.push(plural(e.roles, "role"), yrs(s.years));
	if (e.workItems > 0) parts.push(plural(e.workItems, "work item"));
	if (e.repos > 0) parts.push(plural(e.repos, "repo"));
	if (e.lastUsed) parts.push(`last used ${e.lastUsed}`);
	return parts.join(" · ");
}
