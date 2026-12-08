import type { Metadata } from "next";
import { DisplayTitle, Panel } from "@/components/hud";
import { ViewTransitionLink } from "@/components/motion/ViewTransitionLink";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { unsubscribe } from "@/lib/subscribe";

export const metadata: Metadata = {
	title: "Unsubscribe | Alshafaraz Gazi",
	robots: { index: false },
};

/**
 * GET-triggered mutation on purpose — the common, accepted pattern for
 * unsubscribe links (works from any mail client with no JS/form). The
 * token is single-purpose and only ever un-sets `unsubscribed_at`, so a
 * stray prefetch re-running it is a no-op, not a risk.
 */
export default async function UnsubscribePage({
	searchParams,
}: {
	searchParams: Promise<{ token?: string }>;
}) {
	const { token } = await searchParams;
	const ok = token ? await unsubscribe(token) : false;

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Subscriptions">Unsubscribe</DisplayTitle>
			</Rise>
			<Rise>
				<Panel eyebrow="Status">
					<p className="hud-prose">
						{ok
							? "You're unsubscribed — no further post notifications."
							: "That link didn't work. It may already be used, or the token is missing."}
					</p>
					<p className="hud-prose mt-[var(--space-3)]">
						<ViewTransitionLink href="/blog" className="hud-link">
							Back to the blog
						</ViewTransitionLink>
					</p>
				</Panel>
			</Rise>
		</Workspace>
	);
}
