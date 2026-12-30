/**
 * Display formatting for project signals. Pure — shared by the queue
 * card (one-line summary) and the dossier (full readout), and tested in
 * tests/stats-format.test.ts.
 */

import type { BuildState, ProjectStats, StatusRow } from "../content/types";

/** "just now" / "12m ago" / "4h ago" / "3d ago" / "5mo ago" / "2y ago". */
export function ago(iso: string, now = Date.now()): string {
	const then = Date.parse(iso);
	if (Number.isNaN(then)) return "";
	const mins = Math.max(0, Math.round((now - then) / 60000));
	if (mins < 2) return "just now";
	if (mins < 60) return `${mins}m ago`;
	const hours = Math.round(mins / 60);
	if (hours < 24) return `${hours}h ago`;
	const days = Math.round(hours / 24);
	if (days < 30) return `${days}d ago`;
	const months = Math.round(days / 30);
	if (months < 12) return `${months}mo ago`;
	return `${Math.round(months / 12)}y ago`;
}

export const BUILD_LABEL: Record<BuildState, string> = {
	passing: "PASSING",
	failing: "FAILING",
	pending: "RUNNING",
	unknown: "NO CHECKS",
};

/** 1234 → "1.2k". */
export function compact(n: number): string {
	if (n < 1000) return String(n);
	if (n < 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
	return `${Math.round(n / 1000)}k`;
}

function commits(s: ProjectStats): string | undefined {
	if (s.commits90d === undefined) return undefined;
	return s.commits90dCapped ? `${s.commits90d}+` : String(s.commits90d);
}

/** Card line, e.g. "★ 2 · ⑂ 1 · 14 commits / 90d · npm 120 / wk". */
export function signalSummary(s: ProjectStats): string {
	const parts = [`★ ${compact(s.stars)}`, `⑂ ${compact(s.forks)}`];
	const c = commits(s);
	if (c !== undefined) parts.push(`${c} commit${c === "1" ? "" : "s"} / 90d`);
	if (s.npmWeekly !== undefined) parts.push(`npm ${compact(s.npmWeekly)} / wk`);
	return parts.join(" · ");
}

/** Dossier readout rows. Rows whose signal is missing are left out. */
export function signalRows(s: ProjectStats, now = Date.now()): StatusRow[] {
	const rows: StatusRow[] = [
		{ label: "Stars", values: [compact(s.stars)] },
		{ label: "Forks", values: [compact(s.forks)] },
	];
	const c = commits(s);
	if (c !== undefined) rows.push({ label: "Commits", values: [c, "last 90d"] });
	const pushed = ago(s.pushedAt, now);
	if (pushed) rows.push({ label: "Last push", values: [pushed] });
	rows.push({ label: "Build", values: [BUILD_LABEL[s.build]] });
	if (s.release) rows.push({ label: "Release", values: [s.release] });
	if (s.npmWeekly !== undefined) {
		const pkgs = s.npmPackages ?? 0;
		rows.push({
			label: "npm",
			values: [
				`${compact(s.npmWeekly)} / wk`,
				`${pkgs} pkg${pkgs === 1 ? "" : "s"}`,
			],
		});
	}
	return rows;
}
