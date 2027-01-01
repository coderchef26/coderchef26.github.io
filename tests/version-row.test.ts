/**
 * resume_versions row mapping. Fixtures are fictional.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseVersionRow } from "../src/lib/resume/version-row.ts";

const row = {
	slug: "data-analyst",
	label: "Data Analyst",
	headline: "Data Analyst",
	summary: "Turns data into decisions.",
	employment_types: ["full_time", "contract", "bogus"],
	kinds: ["data"],
	exclude_experience: ["old-job"],
	exclude_work_items: ["old-job-01"],
	include_projects: true,
	published: true,
	sort_order: 2,
	issued_at: "2027-01-01",
};

describe("parseVersionRow", () => {
	it("maps snake_case columns to rules", () => {
		assert.deepEqual(parseVersionRow(row), {
			slug: "data-analyst",
			label: "Data Analyst",
			headline: "Data Analyst",
			summary: "Turns data into decisions.",
			employmentTypes: ["full_time", "contract"],
			kinds: ["data"],
			excludeExperience: ["old-job"],
			excludeWorkItems: ["old-job-01"],
			includeProjects: true,
			issuedAt: "2027-01-01",
		});
	});
	it("treats null filters as 'all' and fills empty exclusions", () => {
		const r = parseVersionRow({
			slug: "everything",
			label: "Everything",
			headline: null,
			summary: null,
			employment_types: null,
			kinds: null,
			exclude_experience: null,
			exclude_work_items: null,
			include_projects: false,
			published: true,
			issued_at: "2027-01-01",
		});
		assert.ok(r);
		assert.equal(r.employmentTypes, undefined);
		assert.equal(r.kinds, undefined);
		assert.equal(r.headline, undefined);
		assert.equal(r.summary, undefined);
		assert.deepEqual(r.excludeExperience, []);
		assert.deepEqual(r.excludeWorkItems, []);
		assert.equal(r.includeProjects, false);
	});
	it("returns null for unpublished or incomplete rows", () => {
		assert.equal(parseVersionRow({ ...row, published: false }), null);
		assert.equal(parseVersionRow({ ...row, slug: "" }), null);
		assert.equal(parseVersionRow({ ...row, label: null }), null);
	});
});
