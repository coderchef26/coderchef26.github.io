/**
 * Private tailoring screen: passphrase, session cookie, request validation.
 * Secrets and ids are fictional.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	checkPassphrase,
	parseTailorRequest,
	SESSION_MS,
	signSession,
	verifySession,
} from "../src/lib/resume/tailor.ts";

const SECRET = "correct horse battery staple";
const NOW = Date.UTC(2027, 0, 1, 9, 0, 0);

describe("checkPassphrase", () => {
	it("accepts the exact secret", () => {
		assert.equal(checkPassphrase(SECRET, SECRET), true);
	});
	it("rejects anything else", () => {
		assert.equal(checkPassphrase("correct horse", SECRET), false);
		assert.equal(checkPassphrase("", SECRET), false);
		assert.equal(checkPassphrase(`${SECRET} `, SECRET), false);
	});
	it("refuses to match when no secret is configured", () => {
		assert.equal(checkPassphrase("", ""), false);
	});
});

describe("session token", () => {
	it("lasts 12 hours", () => {
		assert.equal(SESSION_MS, 12 * 60 * 60 * 1000);
		const t = signSession(SECRET, NOW);
		assert.equal(verifySession(t, SECRET, NOW + 1000), true);
		assert.equal(verifySession(t, SECRET, NOW + SESSION_MS - 1), true);
		assert.equal(verifySession(t, SECRET, NOW + SESSION_MS + 1), false);
	});
	it("rejects tampered, foreign or missing tokens", () => {
		const t = signSession(SECRET, NOW);
		const [exp, sig] = t.split(".");
		assert.equal(
			verifySession(`${Number(exp) + 999999}.${sig}`, SECRET, NOW),
			false,
		);
		assert.equal(verifySession(t, "another secret", NOW), false);
		assert.equal(verifySession(undefined, SECRET, NOW), false);
		assert.equal(verifySession("garbage", SECRET, NOW), false);
	});
});

describe("parseTailorRequest", () => {
	const known = {
		versions: new Set(["full-profile"]),
		experience: new Set(["lab", "shop"]),
		workItems: new Set(["lab-01", "lab-02"]),
	};

	it("accepts a valid request and trims text", () => {
		assert.deepEqual(
			parseTailorRequest(
				{
					version: "full-profile",
					excludeExperience: ["shop"],
					excludeWorkItems: ["lab-02"],
					headline: "  Software Engineer ",
					summary: "Builds tidy software.",
				},
				known,
			),
			{
				ok: true,
				value: {
					version: "full-profile",
					excludeExperience: ["shop"],
					excludeWorkItems: ["lab-02"],
					headline: "Software Engineer",
					summary: "Builds tidy software.",
				},
			},
		);
	});

	it("treats blank text as no override", () => {
		const r = parseTailorRequest(
			{ version: "full-profile", headline: " ", summary: "" },
			known,
		);
		assert.ok(r.ok);
		assert.equal(r.value.headline, undefined);
		assert.equal(r.value.summary, undefined);
		assert.deepEqual(r.value.excludeExperience, []);
	});

	it("rejects unknown ids", () => {
		for (const body of [
			{ version: "nope" },
			{ version: "full-profile", excludeExperience: ["ghost"] },
			{ version: "full-profile", excludeWorkItems: ["ghost-01"] },
		]) {
			assert.equal(parseTailorRequest(body, known).ok, false);
		}
	});

	it("rejects oversized text and malformed bodies", () => {
		assert.equal(
			parseTailorRequest(
				{ version: "full-profile", headline: "x".repeat(121) },
				known,
			).ok,
			false,
		);
		assert.equal(
			parseTailorRequest(
				{ version: "full-profile", summary: "x".repeat(1201) },
				known,
			).ok,
			false,
		);
		assert.equal(parseTailorRequest(null, known).ok, false);
		assert.equal(parseTailorRequest("full-profile", known).ok, false);
		assert.equal(
			parseTailorRequest(
				{ version: "full-profile", excludeExperience: "shop" },
				known,
			).ok,
			false,
		);
	});
});
