import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildSponsorsQuery,
	listingFromStatus,
	parseSponsorsResponse,
	SPONSOR_ACCOUNTS,
	type SponsorAccount,
	sponsorChannels,
	uniqueSponsors,
} from "../src/lib/sponsor/sponsor-core.ts";

const user: SponsorAccount = {
	login: "dev-one",
	kind: "user",
	name: "dev-one",
};
const org: SponsorAccount = {
	login: "acme-labs",
	kind: "organization",
	name: "Acme Labs",
};

describe("SPONSOR_ACCOUNTS", () => {
	it("covers the personal account and the org", () => {
		assert.deepEqual(
			SPONSOR_ACCOUNTS.map((a) => [a.login, a.kind]),
			[
				["coderchef26", "user"],
				["azmara-labs", "organization"],
			],
		);
	});
});

describe("listingFromStatus", () => {
	it("200 means the listing is live", () => {
		assert.equal(listingFromStatus(200), "live");
	});
	it("a redirect means no listing yet", () => {
		assert.equal(listingFromStatus(302), "not-open");
		assert.equal(listingFromStatus(301), "not-open");
	});
	it("anything else is unknown", () => {
		assert.equal(listingFromStatus(null), "unknown");
		assert.equal(listingFromStatus(404), "unknown");
		assert.equal(listingFromStatus(503), "unknown");
	});
});

describe("sponsorChannels", () => {
	it("links a live listing and leaves a closed one unlinked", () => {
		const channels = sponsorChannels([
			{ account: user, listing: "live" },
			{ account: org, listing: "not-open" },
		]);
		assert.equal(channels[0].label, "GitHub Sponsors · dev-one");
		assert.equal(channels[0].href, "https://github.com/sponsors/dev-one");
		assert.equal(channels[1].label, "GitHub Sponsors · Acme Labs");
		assert.equal(channels[1].href, undefined);
		assert.equal(channels[1].value, "Opening soon");
	});
	it("keeps the link when GitHub didn't answer", () => {
		const [gh] = sponsorChannels([{ account: org, listing: "unknown" }]);
		assert.equal(gh.href, "https://github.com/sponsors/acme-labs");
	});
	it("always ends with Buy Me a Coffee and PayPal", () => {
		const labels = sponsorChannels([]).map((c) => c.label);
		assert.deepEqual(labels, ["Buy Me a Coffee", "PayPal"]);
		for (const c of sponsorChannels([]))
			assert.ok(c.href?.startsWith("https://"));
	});
});

describe("buildSponsorsQuery", () => {
	it("aliases one field per account by kind", () => {
		const q = buildSponsorsQuery([user, org]);
		assert.match(q, /a0: user\(login: "dev-one"\)/);
		assert.match(q, /a1: organization\(login: "acme-labs"\)/);
	});
});

describe("parseSponsorsResponse", () => {
	it("reads listing state and sponsors per alias", () => {
		const parsed = parseSponsorsResponse(
			{
				data: {
					a0: {
						hasSponsorsListing: true,
						sponsors: {
							nodes: [
								{ login: "fan", name: "A Fan", url: "https://github.com/fan" },
								{ login: "quiet", name: "", url: "https://github.com/quiet" },
								{ bogus: true },
							],
						},
					},
					a1: { hasSponsorsListing: false, sponsors: { nodes: [] } },
				},
			},
			2,
		);
		assert.deepEqual(parsed, [
			{
				listing: "live",
				sponsors: [
					{ login: "fan", name: "A Fan", url: "https://github.com/fan" },
					{ login: "quiet", url: "https://github.com/quiet" },
				],
			},
			{ listing: "not-open", sponsors: [] },
		]);
	});
	it("gives null for a missing or malformed account", () => {
		assert.deepEqual(
			parseSponsorsResponse({ data: { a0: { hasSponsorsListing: "yes" } } }, 2),
			[null, null],
		);
		assert.deepEqual(parseSponsorsResponse({ errors: [{}] }, 1), [null]);
		assert.deepEqual(parseSponsorsResponse(null, 1), [null]);
	});
});

describe("uniqueSponsors", () => {
	const fan = { login: "Fan", url: "https://github.com/Fan" };
	it("merges accounts and drops repeats case-insensitively", () => {
		assert.deepEqual(
			uniqueSponsors([
				{ sponsors: [fan] },
				{
					sponsors: [
						{ login: "fan", url: "x" },
						{ login: "b", url: "y" },
					],
				},
			]),
			[fan, { login: "b", url: "y" }],
		);
	});
	it("is unknown when any account's sponsors are unknown", () => {
		assert.equal(
			uniqueSponsors([{ sponsors: [fan] }, { sponsors: null }]),
			null,
		);
	});
});
