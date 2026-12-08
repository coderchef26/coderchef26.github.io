import { ArrowLeft, ArrowRight } from "lucide-react";
import { marked } from "marked";
import { DisplayTitle, Panel, StatusTable } from "@/components/hud";
import { ViewTransitionLink } from "@/components/motion/ViewTransitionLink";
import { Rise, Workspace } from "@/components/motion/Workspace";
import type { Post, StatusRow } from "@/lib/content/types";

/**
 * Blog post detail — "Dispatch" workspace (/blog/[slug]).
 *
 * Mirrors ProjectDossier's layout (brief left, telemetry rail right,
 * prev/next at the foot) for one reason: a reader who's already learned
 * that pattern on /projects shouldn't have to learn a second one here.
 *
 * `post.content` is markdown written by the site owner in the Supabase
 * dashboard (trusted author, not public-submitted), rendered via `marked`
 * and `dangerouslySetInnerHTML` inside `.hud-article` — no client JS.
 */

function pad(n: number): string {
	return String(n).padStart(2, "0");
}

export function PostDossier({
	post,
	index,
	total,
	prev,
	next,
}: {
	post: Post;
	index: number;
	total: number;
	prev: Post | null;
	next: Post | null;
}) {
	const html = post.content ? marked.parse(post.content, { async: false }) : "";

	const telemetry: StatusRow[] = [
		{ label: "Dispatch", values: [`${pad(index + 1)} / ${pad(total)}`] },
		{ label: "Published", values: [post.publishedAt.slice(0, 10)] },
		{ label: "Read time", values: [`${post.readingTimeMin} min`] },
	];

	return (
		<Workspace>
			<Rise>
				<ViewTransitionLink
					href="/blog"
					className="dossier-back"
					aria-label="Back to the Dispatch Log"
				>
					<ArrowLeft size={14} aria-hidden="true" />
					<span>Dispatch Log</span>
				</ViewTransitionLink>
				<DisplayTitle eyebrow={`Dispatch ${pad(index + 1)}`} as="h1">
					{post.title}
				</DisplayTitle>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] [&>*]:min-w-0">
				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel eyebrow="Brief" title={post.excerpt} marked>
							{html ? (
								<div
									className="hud-article"
									// biome-ignore lint/security/noDangerouslySetInnerHtml: post.content is authored by the site owner in the Supabase dashboard, never public input
									dangerouslySetInnerHTML={{ __html: html }}
								/>
							) : (
								<p className="font-ui text-sm text-text-dim">
									No body for this dispatch yet.
								</p>
							)}
						</Panel>
					</Rise>

					{post.tags.length > 0 ? (
						<Rise>
							<Panel eyebrow="Tags">
								<ul className="dossier-tags" aria-label="Tags">
									{post.tags.map((t) => (
										<li key={t} className="dossier-tag">
											{t}
										</li>
									))}
								</ul>
							</Panel>
						</Rise>
					) : null}
				</div>

				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel eyebrow="Telemetry" title="Status">
							<StatusTable rows={telemetry} />
						</Panel>
					</Rise>

					<Rise>
						<nav aria-label="Adjacent dispatches" className="dossier-adjacent">
							{prev ? (
								<ViewTransitionLink
									href={`/blog/${prev.slug}`}
									className="dossier-nav"
									data-dir="prev"
								>
									<span className="hud-eyebrow">
										<ArrowLeft size={12} aria-hidden="true" /> Previous
									</span>
									<span className="dossier-nav-name">{prev.title}</span>
								</ViewTransitionLink>
							) : (
								<span className="dossier-nav" data-empty>
									<span className="hud-eyebrow">Start of log</span>
								</span>
							)}
							{next ? (
								<ViewTransitionLink
									href={`/blog/${next.slug}`}
									className="dossier-nav"
									data-dir="next"
								>
									<span className="hud-eyebrow">
										Next <ArrowRight size={12} aria-hidden="true" />
									</span>
									<span className="dossier-nav-name">{next.title}</span>
								</ViewTransitionLink>
							) : (
								<span className="dossier-nav" data-dir="next" data-empty>
									<span className="hud-eyebrow">End of log</span>
								</span>
							)}
						</nav>
					</Rise>
				</div>
			</div>
		</Workspace>
	);
}
