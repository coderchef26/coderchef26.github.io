/**
 * Vertical record ledger — a year-railed list of dated records.
 *
 * The video's terminal log reads left-to-right because every row is the
 * same shape. A qualification isn't: it has a title, a subtitle and a
 * variable bullet list, so it needs a block per record rather than a
 * row. This is that block, with a continuous rail down the year gutter
 * so the set still reads as one instrument.
 *
 * Server component — zero client JS, except the title becomes a
 * `ViewTransitionLink` island when a record carries `href`. The reveal is
 * a CSS stagger driven by `--rec-i`, transform/opacity only, suppressed
 * under reduced motion (see the `hud-ledger` block in `src/styles/hud.css`).
 */

import { ViewTransitionLink } from "@/components/motion/ViewTransitionLink";

export type LedgerRecord = {
	id: string;
	/** Gutter value — a year or year range. Kept short; mono, tabular. */
	marker: string;
	title: string;
	/** When set, the title links here (e.g. a blog post's detail route). */
	href?: string;
	subtitle?: string;
	/** Small right-aligned tag, e.g. the credential kind. */
	tag?: string;
	/** Dim caption under the subtitle (location, field of study). */
	meta?: string;
	bullets?: string[];
	/** Renders the marker and tag accented — use for in-progress records. */
	active?: boolean;
};

export function Ledger({
	records,
	className = "",
}: {
	records: LedgerRecord[];
	className?: string;
}) {
	if (records.length === 0) return null;

	return (
		<ol className={`hud-ledger ${className}`}>
			{records.map((r, i) => (
				<li
					className="hud-ledger-item"
					key={r.id}
					data-active={r.active ? "" : undefined}
					style={{ "--rec-i": i } as React.CSSProperties}
				>
					<span className="hud-ledger-marker">{r.marker}</span>
					<div className="hud-ledger-body">
						<div className="hud-ledger-head">
							<h3 className="hud-ledger-title">
								{r.href ? (
									<ViewTransitionLink
										href={r.href}
										className="hud-ledger-title-link"
									>
										{r.title}
									</ViewTransitionLink>
								) : (
									r.title
								)}
							</h3>
							{r.tag ? <span className="hud-ledger-tag">{r.tag}</span> : null}
						</div>
						{r.subtitle ? <p className="hud-ledger-sub">{r.subtitle}</p> : null}
						{r.meta ? <p className="hud-ledger-meta">{r.meta}</p> : null}
						{r.bullets && r.bullets.length > 0 ? (
							<ul className="hud-ledger-bullets">
								{r.bullets.map((b) => (
									<li key={b}>{b}</li>
								))}
							</ul>
						) : null}
					</div>
				</li>
			))}
		</ol>
	);
}
