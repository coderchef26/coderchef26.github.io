/**
 * Live build/deploy status from the PUBLIC GitHub REST API.
 *
 * Why client-side: GitHub's public GET endpoints send permissive CORS
 * headers, so the browser can call them directly — no `app/api` proxy
 * and no token. Unauthenticated requests are rate-limited (60/hr/IP),
 * so every result is memoised for 5 minutes and requests only fire for
 * the project the user is actually looking at.
 *
 * Every failure path returns `null`: the UI must degrade silently rather
 * than claim a status it does not have (plan §4 screen C — "nothing is
 * decoration pretending to be data").
 */

import type { BuildState, Repo } from "@/lib/content/types";
import { ago, BUILD_LABEL } from "./stats-format";

export type DeployState = BuildState;

export type DeployStatus = {
	state: DeployState;
	/** Short human label, e.g. "PASSING". */
	stateLabel: string;
	/** Relative push time, e.g. "pushed 2d ago". */
	detail: string;
	branch: string;
	url: string;
};

const TTL_MS = 5 * 60 * 1000;
const API = "https://api.github.com";

const cache = new Map<string, { at: number; value: DeployStatus | null }>();

export function repoKey(repo: Repo): string {
	return `${repo.owner}/${repo.name}`;
}

function toState(combined: string, checkCount: number): DeployState {
	if (checkCount === 0) return "unknown";
	if (combined === "success") return "passing";
	if (combined === "pending") return "pending";
	if (combined === "failure" || combined === "error") return "failing";
	return "unknown";
}

/**
 * Fetch combined commit status for a repo's default branch.
 * Returns `null` when the repo is missing, private, rate-limited or the
 * request was aborted — callers should render nothing in that case.
 */
export async function fetchDeployStatus(
	repo: Repo,
	signal?: AbortSignal,
): Promise<DeployStatus | null> {
	const key = repoKey(repo);
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

	const headers = { Accept: "application/vnd.github+json" };

	try {
		const repoRes = await fetch(`${API}/repos/${key}`, { headers, signal });
		if (!repoRes.ok) {
			cache.set(key, { at: Date.now(), value: null });
			return null;
		}
		const meta: {
			default_branch?: string;
			pushed_at?: string;
			html_url?: string;
		} = await repoRes.json();

		const branch = meta.default_branch ?? "main";
		const detail = meta.pushed_at ? `pushed ${ago(meta.pushed_at)}` : "";
		const url = meta.html_url ?? `https://github.com/${key}`;

		let state: DeployState = "unknown";
		const statusRes = await fetch(
			`${API}/repos/${key}/commits/${encodeURIComponent(branch)}/status`,
			{ headers, signal },
		);
		if (statusRes.ok) {
			const status: { state?: string; total_count?: number } =
				await statusRes.json();
			state = toState(status.state ?? "", status.total_count ?? 0);
		}

		const value: DeployStatus = {
			state,
			stateLabel: BUILD_LABEL[state],
			detail,
			branch,
			url,
		};
		cache.set(key, { at: Date.now(), value });
		return value;
	} catch {
		// Network error, CORS failure or AbortError — stay silent.
		return null;
	}
}
