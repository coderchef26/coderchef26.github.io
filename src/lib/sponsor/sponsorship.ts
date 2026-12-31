/**
 * Sponsorship — server-side fetching. Pure logic lives in `sponsor-core.ts`.
 *
 * With GITHUB_TOKEN set, one GraphQL call answers both questions for every
 * account: is the listing open, and who sponsors publicly. For an account
 * GraphQL couldn't answer, the listing state comes from the sponsors
 * page's status code and its sponsor list stays unknown (null) rather than
 * claiming "none".
 *
 * Never throws: /sponsor must render even when GitHub is down.
 */

import {
	type AccountSponsorship,
	buildSponsorsQuery,
	type ListingState,
	listingFromStatus,
	parseSponsorsResponse,
	SPONSOR_ACCOUNTS,
	sponsorsUrl,
} from "./sponsor-core";

const REVALIDATE = 3600;

async function viaGraphql(
	token: string,
): Promise<ReturnType<typeof parseSponsorsResponse> | null> {
	try {
		const res = await fetch("https://api.github.com/graphql", {
			method: "POST",
			headers: {
				Authorization: `Bearer ${token}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ query: buildSponsorsQuery(SPONSOR_ACCOUNTS) }),
			next: { revalidate: REVALIDATE },
		});
		if (!res.ok) return null;
		return parseSponsorsResponse(await res.json(), SPONSOR_ACCOUNTS.length);
	} catch {
		return null;
	}
}

async function viaStatus(login: string): Promise<ListingState> {
	try {
		const res = await fetch(sponsorsUrl(login), {
			method: "HEAD",
			redirect: "manual",
			next: { revalidate: REVALIDATE },
		});
		return listingFromStatus(res.status);
	} catch {
		return "unknown";
	}
}

export async function getSponsorship(): Promise<AccountSponsorship[]> {
	const token = process.env.GITHUB_TOKEN;
	const answers = token ? await viaGraphql(token) : null;
	return Promise.all(
		SPONSOR_ACCOUNTS.map(async (account, i) => {
			const answer = answers?.[i];
			if (answer) return { account, ...answer };
			return {
				account,
				listing: await viaStatus(account.login),
				sponsors: null,
			};
		}),
	);
}
