/**
 * Sponsorship — pure logic (no I/O), unit-tested in tests/sponsor-core.test.ts.
 *
 * GitHub Sponsors runs under two accounts: the personal profile and the
 * Azmara Labs org. Buy Me a Coffee and PayPal use the same personal handle
 * as the GitHub profile README. No tiers or prices live here: those are
 * set on GitHub Sponsors itself and the site never invents them.
 */

export interface SponsorAccount {
	login: string;
	kind: "user" | "organization";
	/** Shown in the channel label, e.g. "GitHub Sponsors · Azmara Labs". */
	name: string;
}

export const SPONSOR_ACCOUNTS: readonly SponsorAccount[] = [
	{ login: "coderchef26", kind: "user", name: "coderchef26" },
	{ login: "azmara-labs", kind: "organization", name: "Azmara Labs" },
];

const PERSONAL_HANDLE = "alghaazi";

export const sponsorsUrl = (login: string) =>
	`https://github.com/sponsors/${login}`;

/**
 * Whether a GitHub Sponsors listing is open.
 * - live: github.com/sponsors/<login> answers 200
 * - not-open: it redirects to the profile (no listing yet)
 * - unknown: GitHub didn't answer
 */
export type ListingState = "live" | "not-open" | "unknown";

export interface SponsorChannel {
	label: string;
	value: string;
	/** Omitted when the channel can't take money yet. */
	href?: string;
}

export interface Sponsor {
	login: string;
	name?: string;
	url: string;
}

export interface AccountSponsorship {
	account: SponsorAccount;
	listing: ListingState;
	/** Public sponsors; null when they couldn't be read (no token, error). */
	sponsors: Sponsor[] | null;
}

/** Map a sponsors page's HTTP status (redirects not followed). */
export function listingFromStatus(status: number | null): ListingState {
	if (status === 200) return "live";
	if (status !== null && status >= 300 && status < 400) return "not-open";
	return "unknown";
}

/**
 * Ways to sponsor, GitHub accounts first. When a listing is known not to
 * be open its row stays visible but unlinked, so nobody is sent to a page
 * that only redirects. When GitHub didn't answer the link is kept, since
 * the worst case is a redirect to the profile.
 */
export function sponsorChannels(
	accounts: readonly Pick<AccountSponsorship, "account" | "listing">[],
): SponsorChannel[] {
	const github = accounts.map(({ account, listing }): SponsorChannel => {
		const label = `GitHub Sponsors · ${account.name}`;
		return listing === "not-open"
			? { label, value: "Opening soon" }
			: {
					label,
					value: `github.com/sponsors/${account.login}`,
					href: sponsorsUrl(account.login),
				};
	});
	return [
		...github,
		{
			label: "Buy Me a Coffee",
			value: `buymeacoffee.com/${PERSONAL_HANDLE}`,
			href: `https://www.buymeacoffee.com/${PERSONAL_HANDLE}`,
		},
		{
			label: "PayPal",
			value: `paypal.me/${PERSONAL_HANDLE}`,
			href: `https://www.paypal.me/${PERSONAL_HANDLE}`,
		},
	];
}

/** Everyone who sponsors any account, once each, in first-seen order. */
export function uniqueSponsors(
	results: readonly Pick<AccountSponsorship, "sponsors">[],
): Sponsor[] | null {
	if (results.some((r) => r.sponsors === null)) return null;
	const seen = new Map<string, Sponsor>();
	for (const r of results) {
		for (const s of r.sponsors ?? []) {
			const key = s.login.toLowerCase();
			if (!seen.has(key)) seen.set(key, s);
		}
	}
	return [...seen.values()];
}

/** One GraphQL query, one alias (`a0`, `a1`…) per account. */
export function buildSponsorsQuery(
	accounts: readonly SponsorAccount[],
): string {
	const fields = accounts.map(
		(a, i) => `  a${i}: ${a.kind}(login: ${JSON.stringify(a.login)}) {
    hasSponsorsListing
    sponsors(first: 100) {
      nodes {
        ... on User { login name url }
        ... on Organization { login name url }
      }
    }
  }`,
	);
	return `query {\n${fields.join("\n")}\n}`;
}

function parseOwner(
	owner: unknown,
): { listing: ListingState; sponsors: Sponsor[] } | null {
	const o = owner as
		| { hasSponsorsListing?: unknown; sponsors?: { nodes?: unknown } }
		| null
		| undefined;
	if (!o || typeof o.hasSponsorsListing !== "boolean") return null;
	const nodes = Array.isArray(o.sponsors?.nodes) ? o.sponsors.nodes : [];
	const sponsors: Sponsor[] = [];
	for (const n of nodes as {
		login?: unknown;
		name?: unknown;
		url?: unknown;
	}[]) {
		if (!n || typeof n.login !== "string" || typeof n.url !== "string")
			continue;
		sponsors.push({
			login: n.login,
			url: n.url,
			...(typeof n.name === "string" && n.name ? { name: n.name } : {}),
		});
	}
	return {
		listing: o.hasSponsorsListing ? "live" : "not-open",
		sponsors,
	};
}

/**
 * Parse the answer to `buildSponsorsQuery`. Each entry is null when that
 * account's part is missing or malformed, so the caller can fall back for
 * that account instead of showing an empty list that isn't true.
 */
export function parseSponsorsResponse(
	json: unknown,
	count: number,
): ({ listing: ListingState; sponsors: Sponsor[] } | null)[] {
	const data = (json as { data?: Record<string, unknown> } | null)?.data;
	return Array.from({ length: count }, (_, i) => parseOwner(data?.[`a${i}`]));
}
