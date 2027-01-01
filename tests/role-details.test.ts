/**
 * Role details (employment type, arrangement, location). Fixtures are fictional.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	detailsLine,
	parseArrangement,
	parseEmploymentType,
} from "../src/lib/content/role-details.ts";

describe("parseEmploymentType", () => {
	it("accepts every known value", () => {
		for (const v of [
			"full_time",
			"part_time",
			"contract",
			"freelance",
			"casual",
			"voluntary",
		]) {
			assert.equal(parseEmploymentType(v), v);
		}
	});
	it("rejects unknown or missing values", () => {
		assert.equal(parseEmploymentType("fulltime"), undefined);
		assert.equal(parseEmploymentType(null), undefined);
		assert.equal(parseEmploymentType(42), undefined);
	});
});

describe("parseArrangement", () => {
	it("accepts on-site, hybrid and remote", () => {
		assert.equal(parseArrangement("onsite"), "onsite");
		assert.equal(parseArrangement("hybrid"), "hybrid");
		assert.equal(parseArrangement("remote"), "remote");
	});
	it("rejects anything else", () => {
		assert.equal(parseArrangement("office"), undefined);
		assert.equal(parseArrangement(undefined), undefined);
	});
});

describe("detailsLine", () => {
	it("joins arrangement, type and location in that order", () => {
		assert.equal(
			detailsLine({
				arrangement: "hybrid",
				employmentType: "full_time",
				location: "Tauranga, NZ",
			}),
			"Hybrid · Full-time · Tauranga, NZ",
		);
	});
	it("labels every value in NZ English", () => {
		assert.equal(detailsLine({ arrangement: "onsite" }), "On-site");
		assert.equal(detailsLine({ arrangement: "remote" }), "Remote");
		assert.equal(detailsLine({ employmentType: "part_time" }), "Part-time");
		assert.equal(detailsLine({ employmentType: "contract" }), "Contract");
		assert.equal(detailsLine({ employmentType: "freelance" }), "Freelance");
		assert.equal(detailsLine({ employmentType: "casual" }), "Casual");
		assert.equal(detailsLine({ employmentType: "voluntary" }), "Voluntary");
	});
	it("skips missing parts and blank locations", () => {
		assert.equal(
			detailsLine({ employmentType: "freelance", location: "  " }),
			"Freelance",
		);
		assert.equal(detailsLine({}), "");
	});
});
