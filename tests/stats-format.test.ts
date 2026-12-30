import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ProjectStats } from "../src/lib/content/types.ts";
import {
	ago,
	compact,
	signalRows,
	signalSummary,
} from "../src/lib/github/stats-format.ts";

const NOW = Date.parse("2026-12-31T00:00:00Z");

const base: ProjectStats = {
	stars: 2,
	forks: 1,
	pushedAt: "2026-12-28T00:00:00Z",
	build: "passing",
	languages: [],
};

describe("ago", () => {
	it("formats each range", () => {
		assert.equal(ago("2026-12-30T23:59:30Z", NOW), "just now");
		assert.equal(ago("2026-12-30T23:30:00Z", NOW), "30m ago");
		assert.equal(ago("2026-12-30T20:00:00Z", NOW), "4h ago");
		assert.equal(ago("2026-12-28T00:00:00Z", NOW), "3d ago");
		assert.equal(ago("2026-08-31T00:00:00Z", NOW), "4mo ago");
		assert.equal(ago("2024-12-01T00:00:00Z", NOW), "2y ago");
	});
	it("returns empty for an unparseable date", () => {
		assert.equal(ago("not a date", NOW), "");
	});
});

describe("compact", () => {
	it("abbreviates thousands", () => {
		assert.equal(compact(999), "999");
		assert.equal(compact(1000), "1k");
		assert.equal(compact(1234), "1.2k");
		assert.equal(compact(25_400), "25k");
	});
});

describe("signalSummary", () => {
	it("shows stars and forks, and only the signals that exist", () => {
		assert.equal(signalSummary(base), "★ 2 · ⑂ 1");
		assert.equal(
			signalSummary({
				...base,
				commits90d: 100,
				commits90dCapped: true,
				npmWeekly: 1500,
			}),
			"★ 2 · ⑂ 1 · 100+ commits / 90d · npm 1.5k / wk",
		);
	});
});

describe("signalSummary plural", () => {
	it("says commit for exactly one", () => {
		assert.equal(
			signalSummary({ ...base, commits90d: 1 }),
			"★ 2 · ⑂ 1 · 1 commit / 90d",
		);
	});
});

describe("signalRows", () => {
	it("omits missing signals", () => {
		assert.deepEqual(
			signalRows(base, NOW).map((r) => r.label),
			["Stars", "Forks", "Last push", "Build"],
		);
	});
	it("includes every signal when present", () => {
		const rows = signalRows(
			{
				...base,
				commits90d: 14,
				release: "v0.2.0",
				npmWeekly: 36,
				npmPackages: 1,
			},
			NOW,
		);
		assert.deepEqual(
			rows.map((r) => r.label),
			["Stars", "Forks", "Commits", "Last push", "Build", "Release", "npm"],
		);
		assert.deepEqual(rows.find((r) => r.label === "npm")?.values, [
			"36 / wk",
			"1 pkg",
		]);
		assert.deepEqual(rows.find((r) => r.label === "Build")?.values, [
			"PASSING",
		]);
	});
});
