/**
 * Which resume versions are offered for download, and how each is described.
 * Fixtures are fictional.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
	ExperienceEntry,
	ResumeVersionRules,
} from "../src/lib/content/types.ts";
import { describeRules, downloadable } from "../src/lib/resume/catalogue.ts";

const v = (over: Partial<ResumeVersionRules>): ResumeVersionRules => ({
	slug: "v",
	label: "V",
	excludeExperience: [],
	excludeWorkItems: [],
	includeProjects: false,
	issuedAt: "2027-01-01",
	...over,
});

const role = (id: string, kind?: string): ExperienceEntry => ({
	id,
	slug: id,
	year: "2024",
	org: "Org",
	role: "Role",
	state: "ACTIVE",
	start: "2024-01",
	work: [],
	employmentType: "full_time",
	kind,
});

describe("describeRules", () => {
	it("describes an unfiltered version", () => {
		assert.equal(describeRules(v({})), "Every role");
		assert.equal(
			describeRules(v({ includeProjects: true })),
			"Every role · With projects",
		);
	});
	it("names paid roles and kinds of work", () => {
		assert.equal(
			describeRules(
				v({
					employmentTypes: [
						"full_time",
						"part_time",
						"contract",
						"freelance",
						"casual",
					],
					kinds: ["software", "web"],
				}),
			),
			"Paid roles · Software and web work",
		);
	});
	it("lists other type filters and three or more kinds", () => {
		assert.equal(
			describeRules(
				v({
					employmentTypes: ["voluntary"],
					kinds: ["community", "web", "people"],
				}),
			),
			"Voluntary roles · Community, web and people work",
		);
		assert.equal(
			describeRules(v({ employmentTypes: ["full_time", "contract"] })),
			"Full-time and contract roles",
		);
	});
});

describe("downloadable", () => {
	it("offers only versions that pick at least one role", () => {
		const list = downloadable(
			[
				v({ slug: "all", label: "All", includeProjects: true }),
				v({ slug: "space", label: "Space", kinds: ["astronaut"] }),
			],
			[role("a", "software")],
		);
		assert.deepEqual(list, [
			{
				slug: "all",
				label: "All",
				description: "Every role · With projects",
				issuedAt: "2027-01-01",
				href: "/resume/all/pdf",
			},
		]);
	});
});
