import {
	DisplayTitle,
	Ledger,
	type LedgerRecord,
	Panel,
	StatusTable,
	TerminalWell,
} from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import type { Post } from "@/lib/content/types";
import { SubscribeForm } from "./SubscribeForm";

/**
 * Blog — "Dispatch Log" workspace. Same ledger arrangement as Education:
 * dominant list left, readout + subscribe right. Empty state is designed,
 * not an afterthought — there is no static fallback content for posts
 * (see `getPosts` in the content provider), so an empty list is a normal,
 * expected state until the first post is published in Supabase.
 */

function year(iso: string): string {
	return iso.slice(0, 4);
}

function toLedgerRecord(p: Post): LedgerRecord {
	return {
		id: p.id,
		marker: year(p.publishedAt),
		title: p.title,
		href: `/blog/${p.slug}`,
		subtitle: p.excerpt,
		tag: `${p.readingTimeMin} min`,
		meta: p.tags.join(" · ") || undefined,
	};
}

export function BlogWorkspace({ posts }: { posts: Post[] }) {
	const hasPosts = posts.length > 0;

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Dispatch Log" as="h1">
					Blog
				</DisplayTitle>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel eyebrow="Entries" title="Posts" marked={hasPosts}>
							{hasPosts ? (
								<Ledger records={posts.map(toLedgerRecord)} />
							) : (
								<TerminalWell
									heading="// posts/ — dispatch log"
									animated
									rows={[
										{ head: "SCAN", cells: ["dispatch log", "0 entries"] },
										{
											head: "STAT",
											cells: ["awaiting input", "NO POSTS PUBLISHED"],
										},
									]}
								/>
							)}
						</Panel>
					</Rise>
				</div>

				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel eyebrow="Readout">
							<StatusTable
								caption="Dispatch index"
								rows={[{ label: "Published", values: [String(posts.length)] }]}
							/>
						</Panel>
					</Rise>
					<Rise>
						<Panel eyebrow="Subscribe" title="New posts, by email">
							<p className="hud-prose mb-[var(--space-3)]">
								No spam, just a note when something new ships. Unsubscribe any
								time.
							</p>
							<SubscribeForm />
						</Panel>
					</Rise>
				</div>
			</div>
		</Workspace>
	);
}
