/**
 * Unit tests for the GitHub project feed core.
 * Run: npm test   (node --test, native TypeScript stripping; Node 23.6+)
 * Fixtures are made up — no real client or employer names.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildState,
	type CheckRun,
	type GhRepo,
	isListable,
	latestBuildRuns,
	mergeProjects,
	type ProjectOverride,
	type RepoSignals,
	rankLanguages,
	repoFromUrl,
} from "../src/lib/github/feed-core.ts";

function repo(
	over: Omit<Partial<GhRepo>, "owner"> & { name: string; owner?: string },
): GhRepo {
	const { owner = "example-user", ...rest } = over;
	return {
		description: null,
		html_url: `https://github.com/${owner}/${over.name}`,
		homepage: null,
		fork: false,
		archived: false,
		private: false,
		stargazers_count: 0,
		forks_count: 0,
		created_at: "2025-03-01T00:00:00Z",
		pushed_at: "2026-01-01T00:00:00Z",
		default_branch: "main",
		...rest,
		owner: { login: owner },
	};
}

function override(over: Partial<ProjectOverride>): ProjectOverride {
	return {
		id: "row-1",
		stack: [],
		highlights: [],
		hidden: false,
		pinned: false,
		sortOrder: 0,
		...over,
	};
}

describe("isListable", () => {
	it("keeps a plain public repo", () => {
		assert.equal(isListable(repo({ name: "app" })), true);
	});
	it("drops forks, archived and private repos", () => {
		assert.equal(isListable(repo({ name: "a", fork: true })), false);
		assert.equal(isListable(repo({ name: "b", archived: true })), false);
		assert.equal(isListable(repo({ name: "c", private: true })), false);
	});
	it("drops .github and the profile README repo, case-insensitively", () => {
		assert.equal(isListable(repo({ name: ".github", owner: "Org" })), false);
		assert.equal(isListable(repo({ name: "Example-User" })), false);
	});
});

describe("buildState", () => {
	it("is unknown with no checks at all", () => {
		assert.equal(buildState([], []), "unknown");
	});
	it("fails if any check or status failed", () => {
		assert.equal(buildState(["success", "failure"], []), "failing");
		assert.equal(buildState(["success"], ["error"]), "failing");
	});
	it("is pending while a check has no conclusion", () => {
		assert.equal(buildState([null, "success"], []), "pending");
		assert.equal(buildState([], ["pending"]), "pending");
	});
	it("passes when everything succeeded", () => {
		assert.equal(buildState(["success", "skipped"], ["success"]), "passing");
	});
	it("treats only neutral/skipped results as unknown", () => {
		assert.equal(buildState(["skipped", "neutral"], []), "unknown");
	});
});

describe("latestBuildRuns", () => {
	const run = (
		name: string,
		conclusion: string | null,
		started: string,
		app = "github-actions",
	): CheckRun => ({
		name,
		conclusion,
		started_at: started,
		app: { slug: app },
	});

	it("ignores Dependabot update jobs", () => {
		assert.deepEqual(
			latestBuildRuns([
				run("Dependabot", "failure", "2026-12-30T00:00:00Z", "dependabot"),
				run("Test", "success", "2026-12-30T00:00:00Z"),
			]),
			["success"],
		);
	});
	it("ignores Dependabot jobs run through GitHub Actions", () => {
		assert.deepEqual(
			latestBuildRuns([
				run("Dependabot", "failure", "2026-12-30T00:00:00Z"),
				run("Dependabot Updates", "failure", "2026-12-30T00:00:00Z"),
				run("Test & Lint", "success", "2026-12-30T00:00:00Z"),
			]),
			["success"],
		);
	});
	it("keeps only the latest run of each check", () => {
		assert.deepEqual(
			latestBuildRuns([
				run("Test", "failure", "2026-12-29T00:00:00Z"),
				run("Test", "success", "2026-12-30T00:00:00Z"),
				run("Lint", "success", "2026-12-28T00:00:00Z"),
			]).sort(),
			["success", "success"],
		);
	});
});

describe("rankLanguages / repoFromUrl", () => {
	it("orders languages by bytes", () => {
		assert.deepEqual(
			rankLanguages({ CSS: 10, TypeScript: 500, HTML: 40 }).map((l) => l.name),
			["TypeScript", "HTML", "CSS"],
		);
		assert.deepEqual(rankLanguages(undefined), []);
	});
	it("normalises npm repository URLs", () => {
		assert.equal(
			repoFromUrl("git+https://github.com/Example-Org/Platform.git"),
			"example-org/platform",
		);
		assert.equal(
			repoFromUrl("https://github.com/a/b/tree/main/packages/x"),
			"a/b",
		);
		assert.equal(repoFromUrl("https://gitlab.com/a/b"), undefined);
		assert.equal(repoFromUrl(undefined), undefined);
	});
});

describe("mergeProjects", () => {
	const none = new Map<string, RepoSignals>();

	it("builds a project from a repo with GitHub defaults", () => {
		const [p] = mergeProjects(
			[
				repo({
					name: "Widget",
					description: "A widget",
					stargazers_count: 3,
					forks_count: 1,
				}),
			],
			new Map([
				[
					"example-user/widget",
					{ languages: { Go: 9, Shell: 1 }, build: "passing" },
				],
			]),
			[],
		);
		assert.equal(p.slug, "widget");
		assert.equal(p.name, "Widget");
		assert.equal(p.caption, "A widget");
		assert.equal(p.year, "2025");
		assert.deepEqual(p.stack, ["Go", "Shell"]);
		assert.equal(p.href, "https://github.com/example-user/Widget");
		assert.equal(p.stats?.stars, 3);
		assert.equal(p.stats?.forks, 1);
		assert.equal(p.stats?.build, "passing");
	});

	it("prefers the repo homepage as the link", () => {
		const [p] = mergeProjects(
			[repo({ name: "site", homepage: "https://example.com" })],
			none,
			[],
		);
		assert.equal(p.href, "https://example.com");
	});

	it("applies override copy and hides hidden repos", () => {
		const list = mergeProjects(
			[repo({ name: "keep" }), repo({ name: "drop" })],
			none,
			[
				override({
					id: "1",
					repoOwner: "Example-User",
					repoName: "KEEP",
					name: "Keeper",
					caption: "Mine",
					highlights: ["did a thing"],
					stack: ["Rust"],
				}),
				override({
					id: "2",
					repoOwner: "example-user",
					repoName: "drop",
					hidden: true,
				}),
			],
		);
		assert.deepEqual(
			list.map((p) => p.name),
			["Keeper"],
		);
		assert.equal(list[0].caption, "Mine");
		assert.deepEqual(list[0].highlights, ["did a thing"]);
		assert.deepEqual(list[0].stack, ["Rust"]);
	});

	it("sorts pinned first by sort order, then by latest push", () => {
		const list = mergeProjects(
			[
				repo({ name: "old", pushed_at: "2024-01-01T00:00:00Z" }),
				repo({ name: "new", pushed_at: "2026-06-01T00:00:00Z" }),
				repo({ name: "pin-b" }),
				repo({ name: "pin-a" }),
			],
			none,
			[
				override({
					id: "a",
					repoOwner: "example-user",
					repoName: "pin-a",
					pinned: true,
					sortOrder: 1,
				}),
				override({
					id: "b",
					repoOwner: "example-user",
					repoName: "pin-b",
					pinned: true,
					sortOrder: 2,
				}),
			],
		);
		assert.deepEqual(
			list.map((p) => p.slug),
			["pin-a", "pin-b", "new", "old"],
		);
	});

	it("prefixes the owner when two owners share a repo name", () => {
		const list = mergeProjects(
			[
				repo({ name: "core", owner: "one" }),
				repo({ name: "core", owner: "two" }),
			],
			none,
			[],
		);
		assert.deepEqual(list.map((p) => p.slug).sort(), ["one-core", "two-core"]);
	});

	it("includes complete hand-written projects and skips incomplete ones", () => {
		const list = mergeProjects([], none, [
			override({
				id: "x",
				slug: "offline",
				name: "Offline",
				caption: "No repo",
				year: "2024",
			}),
			override({ id: "y", name: "Half done" }),
		]);
		assert.deepEqual(
			list.map((p) => p.slug),
			["offline"],
		);
		assert.equal(list[0].stats, undefined);
	});

	it("drops unlistable repos even when an override exists", () => {
		const list = mergeProjects([repo({ name: "old-fork", fork: true })], none, [
			override({
				repoOwner: "example-user",
				repoName: "old-fork",
				pinned: true,
			}),
		]);
		assert.equal(list.length, 0);
	});
});
