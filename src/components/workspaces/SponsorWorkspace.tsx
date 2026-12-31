import Link from "next/link";
import { DisplayTitle, Panel, StatusTable } from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { EmptyStore } from "@/components/workspaces/EmptyStore";
import { getProjects } from "@/lib/content/provider";
import {
	type ListingState,
	sponsorChannels,
	sponsorsUrl,
	uniqueSponsors,
} from "@/lib/sponsor/sponsor-core";
import { getSponsorship } from "@/lib/sponsor/sponsorship";

/** How many projects to list under "What it funds". */
const FUNDED_PROJECTS = 6;

const LISTING_LABEL: Record<ListingState, string> = {
	live: "OPEN",
	"not-open": "OPENING SOON",
	unknown: "UNKNOWN",
};

const external = { rel: "noreferrer", target: "_blank" } as const;

/**
 * Sponsor — "Support Channel" workspace.
 *
 * Every figure is real: the listing state and sponsors come from GitHub,
 * the project list from the live GitHub feed. No tiers, prices or sponsor
 * logos are invented; with no sponsors the page says so.
 */
export async function SponsorWorkspace() {
	const [accounts, projects] = await Promise.all([
		getSponsorship(),
		getProjects(),
	]);
	const channels = sponsorChannels(accounts);
	const sponsors = uniqueSponsors(accounts);
	const anyLive = accounts.some((a) => a.listing === "live");
	const funded = projects.slice(0, FUNDED_PROJECTS);

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Support Channel" as="h1">
					Sponsor
				</DisplayTitle>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<Rise>
					<Panel eyebrow="Back the work" title="Ways to sponsor" marked>
						<p className="mb-[var(--space-3)] text-text-dim">
							I build my tools in the open: the projects below and the @azmr
							packages on npm. Sponsorship pays for the time and hosting that
							keep them maintained. Any amount helps, and I'm grateful for it.
						</p>
						<ul className="contact-list">
							{channels.map((c) => (
								<li key={c.label}>
									{c.href ? (
										<a className="contact-row" href={c.href} {...external}>
											<span className="contact-label">{c.label}</span>
											<span className="contact-value">{c.value}</span>
										</a>
									) : (
										<div className="contact-row" aria-disabled="true">
											<span className="contact-label">{c.label}</span>
											<span className="contact-value text-text-dim">
												{c.value}
											</span>
										</div>
									)}
								</li>
							))}
						</ul>
					</Panel>
				</Rise>

				<Rise>
					<Panel eyebrow="Status">
						<StatusTable
							caption="Sponsorship status"
							rows={[
								...accounts.map(({ account, listing }) => ({
									label: account.name,
									values: [LISTING_LABEL[listing]],
								})),
								{
									label: "Sponsors",
									values: [sponsors ? String(sponsors.length) : "—"],
								},
							]}
						/>
					</Panel>
				</Rise>
			</div>

			<Rise>
				<Panel eyebrow="Thank you" title="Sponsors">
					{sponsors && sponsors.length > 0 ? (
						<ul className="contact-list">
							{sponsors.map((s) => (
								<li key={s.login}>
									<a className="contact-row" href={s.url} {...external}>
										<span className="contact-label">{s.name ?? s.login}</span>
										<span className="contact-value">@{s.login}</span>
									</a>
								</li>
							))}
						</ul>
					) : sponsors || !anyLive ? (
						<EmptyStore
							store="sponsors/"
							note={["no sponsors yet", "you could be the first"]}
						/>
					) : (
						<p className="text-text-dim">
							Public sponsors are listed on GitHub Sponsors:{" "}
							{accounts.map(({ account }, i) => (
								<span key={account.login}>
									{i > 0 ? " and " : null}
									<a
										className="underline"
										href={sponsorsUrl(account.login)}
										{...external}
									>
										{account.name}
									</a>
								</span>
							))}
							.
						</p>
					)}
				</Panel>
			</Rise>

			<Rise>
				<Panel eyebrow="Open source" title="What it funds">
					{funded.length > 0 ? (
						<ul className="contact-list">
							{funded.map((p) => (
								<li key={p.id}>
									<Link className="contact-row" href={`/projects/${p.slug}`}>
										<span className="contact-label">{p.name}</span>
										<span className="contact-value">{p.caption}</span>
									</Link>
								</li>
							))}
						</ul>
					) : (
						<EmptyStore
							store="projects/"
							note={["project feed unavailable", "see GitHub @coderchef26"]}
						/>
					)}
				</Panel>
			</Rise>
		</Workspace>
	);
}
