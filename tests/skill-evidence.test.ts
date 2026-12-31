/**
 * Skill evidence calculation. Fixtures are fictional.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	computeSkills,
	describeEvidence,
	hasEvidence,
	rollup,
	type SkillRow,
	unionMonths,
	ym,
	yrs,
} from "../src/lib/content/skill-evidence.ts";
import type { ExperienceEntry } from "../src/lib/content/types.ts";

const NOW = new Date("2026-12-15T00:00:00Z");

function job(
	id: string,
	start: string,
	end: string | undefined,
	work: { skills: string[] }[],
): ExperienceEntry {
	return {
		id,
		slug: id,
		year: start.slice(0, 4),
		org: `Org ${id}`,
		role: "developer",
		state: end ? "ESTABLISHED" : "ACTIVE",
		start,
		end,
		work: work.map((w, i) => ({ id: `${id}-${i}`, description: "x", skills: w.skills })),
	};
}

const rows: SkillRow[] = [
	{ id: "csharp", name: "C#", domain: "backend", githubLanguages: [] },
	{ id: "ts", name: "TypeScript", domain: "frontend", githubLanguages: [] },
	{ id: "sql", name: "SQL Server", domain: "data", githubLanguages: ["TSQL"] },
	{ id: "go", name: "Go", domain: "backend", githubLanguages: [] },
];

describe("unionMonths", () => {
	it("counts both ends inclusively", () => {
		assert.equal(unionMonths([{ start: "2024-01", end: "2024-12" }], "2026-12"), 12);
	});
	it("counts overlapping jobs once", () => {
		assert.equal(
			unionMonths(
				[
					{ start: "2024-01", end: "2024-06" },
					{ start: "2024-04", end: "2024-09" },
				],
				"2026-12",
			),
			9,
		);
	});
	it("joins adjacent months and runs open spans to now", () => {
		assert.equal(
			unionMonths(
				[
					{ start: "2026-01", end: "2026-06" },
					{ start: "2026-07" },
				],
				"2026-12",
			),
			12,
		);
	});
	it("adds gaps separately", () => {
		assert.equal(
			unionMonths(
				[
					{ start: "2020-01", end: "2020-03" },
					{ start: "2021-01", end: "2021-02" },
				],
				"2026-12",
			),
			5,
		);
	});
	it("formats the current month", () => {
		assert.equal(ym(NOW), "2026-12");
	});
});

describe("computeSkills", () => {
	const experience = [
		job("a", "2018-08", "2019-07", [{ skills: ["csharp", "sql"] }, { skills: ["csharp"] }]),
		job("b", "2025-01", undefined, [{ skills: ["ts"] }, { skills: ["csharp"] }]),
	];
	const repos = [
		{ repo: "x/one", pushedAt: "2026-11-02T00:00:00Z", languages: [{ name: "TypeScript", bytes: 900 }] },
		{ repo: "x/two", pushedAt: "2025-03-01T00:00:00Z", languages: [{ name: "TSQL", bytes: 50 }] },
	];
	const byId = Object.fromEntries(
		computeSkills(rows, experience, repos, NOW).map((s) => [s.id, s]),
	);

	it("counts roles, work items and months across jobs", () => {
		const cs = byId.csharp.evidence;
		assert.equal(cs.roles, 2);
		assert.equal(cs.workItems, 3);
		assert.equal(cs.months, 12 + 24); // 2018-08..2019-07 and 2025-01..2026-12
		assert.equal(cs.lastUsed, "now");
		assert.equal(byId.csharp.years, 3);
	});
	it("adds GitHub repos through the name and language aliases", () => {
		assert.equal(byId.ts.evidence.repos, 1);
		assert.equal(byId.ts.evidence.githubBytes, 900);
		assert.equal(byId.sql.evidence.repos, 1);
		assert.equal(byId.sql.evidence.githubBytes, 50);
	});
	it("uses the most recent of job end and repo push for lastUsed", () => {
		assert.equal(byId.sql.evidence.lastUsed, "2025-03");
	});
	it("leaves skills without evidence at zero", () => {
		assert.equal(byId.go.evidence.roles, 0);
		assert.equal(byId.go.evidence.lastUsed, undefined);
		assert.equal(hasEvidence(byId.go), false);
	});
});

describe("rollup", () => {
	const experience = [
		job("a", "2025-01", "2025-12", [{ skills: ["csharp", "go"] }]),
		job("b", "2026-01", "2026-06", [{ skills: ["ts"] }]),
	];
	const skills = computeSkills(rows, experience, [], NOW);
	const { skills: shown, domains } = rollup(
		skills,
		[
			{ id: "backend", label: "Backend", summary: "" },
			{ id: "frontend", label: "Frontend", summary: "" },
			{ id: "data", label: "Data", summary: "" },
		],
		experience,
		NOW,
	);

	it("drops skills and domains without evidence", () => {
		assert.deepEqual(shown.map((s) => s.id).sort(), ["csharp", "go", "ts"]);
		assert.deepEqual(domains.map((d) => d.id), ["backend", "frontend"]);
	});
	it("weights relative to the strongest, strongest first", () => {
		assert.equal(shown[0].weight, 100);
		assert.equal(shown.find((s) => s.id === "ts")?.weight, 50);
	});
	it("does not double-count parallel skills in a domain", () => {
		const backend = domains.find((d) => d.id === "backend");
		assert.equal(backend?.years, 1);
		assert.equal(backend?.weight, 100);
		assert.equal(domains.find((d) => d.id === "frontend")?.weight, 50);
	});
});

describe("formatting", () => {
	it("formats years of use", () => {
		assert.equal(yrs(0), "0 mo");
		assert.equal(yrs(0.5), "6 mo");
		assert.equal(yrs(1), "1 yr");
		assert.equal(yrs(4.5), "4.5 yrs");
	});
	it("summarises evidence, leaving out zero parts", () => {
		const s = computeSkills(
			[{ id: "csharp", name: "C#", domain: "backend", githubLanguages: [] }],
			[job("a", "2025-01", undefined, [{ skills: ["csharp"] }, { skills: ["csharp"] }])],
			[],
			NOW,
		)[0];
		assert.equal(describeEvidence(s), "1 role · 2 yrs · 2 work items · last used now");
	});
	it("describes GitHub-only skills", () => {
		const s = computeSkills(
			[{ id: "rust", name: "Rust", domain: "backend", githubLanguages: [] }],
			[],
			[{ repo: "x/y", pushedAt: "2026-12-01T00:00:00Z", languages: [{ name: "Rust", bytes: 10 }] }],
			NOW,
		)[0];
		assert.equal(describeEvidence(s), "1 repo · last used 2026-12");
	});
});
