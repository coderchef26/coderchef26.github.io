/**
 * GitHub project feed — server-side fetching.
 *
 * Lists the public repos of FEED_OWNERS, then fetches each listable repo's
 * signals (commit activity, CI, latest release, languages) and npm reach.
 * The pure merge/filter logic lives in `feed-core.ts`.
 *
 * Server-only: reads GITHUB_TOKEN (optional, fine-grained, public read).
 * Without it requests are unauthenticated (60/hr per IP), which is why
 * every response is cached by Next for an hour.
 *
 * Every failure degrades to "missing": a repo whose signals fail still
 * lists with its basic stats, and a failed listing yields no repos. Never
 * throws — /projects must not go dark because GitHub is slow.
 */

import {
	buildState,
	type CheckRun,
	type GhRepo,
	isListable,
	latestBuildRuns,
	type RepoSignals,
	repoFromUrl,
	repoId,
} from "./feed-core";

/** Accounts whose public repos make up the feed. */
export const FEED_OWNERS = [
	{ login: "coderchef26", kind: "users" },
	{ login: "azmara-labs", kind: "orgs" },
] as const;

/** npm scopes whose packages count towards a repo's npm reach. */
const NPM_SCOPES = ["azmr"];

const API = "https://api.github.com";
const REVALIDATE = 3600;
const DAY = 86_400;
const COMMIT_PAGE = 100;

function ghHeaders(): HeadersInit {
	const token = process.env.GITHUB_TOKEN;
	return {
		Accept: "application/vnd.github+json",
		"X-GitHub-Api-Version": "2022-11-28",
		...(token ? { Authorization: `Bearer ${token}` } : {}),
	};
}

/** GET JSON; null on any non-2xx or network error. */
async function getJson<T>(
	url: string,
	init: { github?: boolean; revalidate?: number } = {},
): Promise<T | null> {
	try {
		const res = await fetch(url, {
			headers: init.github === false ? undefined : ghHeaders(),
			next: {
				revalidate: init.revalidate ?? REVALIDATE,
				tags: ["github-feed"],
			},
		});
		if (!res.ok) return null;
		return (await res.json()) as T;
	} catch {
		return null;
	}
}

async function listRepos(): Promise<GhRepo[]> {
	const lists = await Promise.all(
		FEED_OWNERS.map(({ login, kind }) =>
			getJson<GhRepo[]>(
				`${API}/${kind}/${login}/repos?per_page=100&sort=pushed${kind === "users" ? "&type=owner" : "&type=public"}`,
			),
		),
	);
	return lists.flatMap((l) => l ?? []);
}

/** Start of the 90-day window, rounded to the day so the URL caches. */
function since90d(): string {
	const d = new Date(Date.now() - 90 * DAY * 1000);
	return `${d.toISOString().slice(0, 10)}T00:00:00Z`;
}

async function repoSignals(repo: GhRepo): Promise<RepoSignals> {
	const base = `${API}/repos/${repo.owner.login}/${repo.name}`;
	const ref = encodeURIComponent(repo.default_branch);

	const [commits, checks, status, release, languages] = await Promise.all([
		getJson<unknown[]>(
			`${base}/commits?sha=${ref}&since=${since90d()}&per_page=${COMMIT_PAGE}`,
		),
		getJson<{ check_runs: CheckRun[] }>(
			`${base}/commits/${ref}/check-runs?per_page=100`,
		),
		getJson<{ statuses: { state: string }[] }>(`${base}/commits/${ref}/status`),
		getJson<{ tag_name: string }>(`${base}/releases/latest`),
		getJson<Record<string, number>>(`${base}/languages`),
	]);

	let tag = release?.tag_name;
	if (!tag) {
		const tags = await getJson<{ name: string }[]>(`${base}/tags?per_page=1`);
		tag = tags?.[0]?.name;
	}

	return {
		commits90d: commits ? commits.length : undefined,
		commits90dCapped: commits ? commits.length >= COMMIT_PAGE : undefined,
		build:
			checks || status
				? buildState(
						latestBuildRuns(checks?.check_runs ?? []),
						(status?.statuses ?? []).map((s) => s.state),
					)
				: undefined,
		release: tag,
		languages: languages ?? undefined,
	};
}

/** repo id → { weekly downloads, package count } for the npm scopes. */
async function npmReach(): Promise<
	Map<string, { weekly: number; packages: number }>
> {
	const reach = new Map<string, { weekly: number; packages: number }>();
	type Search = {
		objects: { package: { name: string; links?: { repository?: string } } }[];
	};

	// The `scope:` qualifier returns nothing for this scope; a plain
	// "@scope" text search does, so search that and filter by prefix.
	const found = await Promise.all(
		NPM_SCOPES.map(async (scope) => {
			const res = await getJson<Search>(
				`https://registry.npmjs.org/-/v1/search?text=%40${scope}&size=100`,
				{ github: false, revalidate: DAY },
			);
			return (res?.objects ?? []).filter((o) =>
				o.package.name.startsWith(`@${scope}/`),
			);
		}),
	);
	const packages = found
		.flat()
		.map((o) => ({
			name: o.package.name,
			repo: repoFromUrl(o.package.links?.repository),
		}))
		.filter((p): p is { name: string; repo: string } => Boolean(p.repo));

	// The bulk downloads endpoint doesn't accept scoped names: one call each.
	const counts = await Promise.all(
		packages.map((p) =>
			getJson<{ downloads: number }>(
				`https://api.npmjs.org/downloads/point/last-week/${p.name}`,
				{ github: false, revalidate: DAY },
			),
		),
	);
	packages.forEach((p, i) => {
		const n = counts[i]?.downloads;
		if (typeof n !== "number") return;
		const cur = reach.get(p.repo) ?? { weekly: 0, packages: 0 };
		reach.set(p.repo, { weekly: cur.weekly + n, packages: cur.packages + 1 });
	});
	return reach;
}

/** All listable repos plus their signals, keyed by `owner/name` (lower). */
export async function fetchGithubFeed(): Promise<{
	repos: GhRepo[];
	signals: Map<string, RepoSignals>;
}> {
	const [all, reach] = await Promise.all([listRepos(), npmReach()]);
	const repos = all.filter(isListable);
	const fetched = await Promise.all(repos.map(repoSignals));

	const signals = new Map<string, RepoSignals>();
	repos.forEach((repo, i) => {
		const id = repoId(repo.owner.login, repo.name);
		const npm = reach.get(id);
		signals.set(id, {
			...fetched[i],
			npmWeekly: npm?.weekly,
			npmPackages: npm?.packages,
		});
	});
	return { repos, signals };
}
