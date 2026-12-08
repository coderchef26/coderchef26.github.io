import { Eyebrow } from "./Eyebrow";

/**
 * Glass panel — the video's universal container.
 * Rounded rect, 1px stroke, 5-15% fill, optional header row with actions.
 */
export function Panel({
	eyebrow,
	title,
	actions,
	marked = false,
	className = "",
	children,
}: {
	eyebrow?: string;
	title?: React.ReactNode;
	actions?: React.ReactNode;
	/** Corner registration "+" marks (focused-card treatment). */
	marked?: boolean;
	className?: string;
	children: React.ReactNode;
}) {
	return (
		<section className={`hud-panel ${marked ? "hud-marked" : ""} ${className}`}>
			{marked ? (
				<>
					<i className="hud-mark" data-pos="tl" aria-hidden="true" />
					<i className="hud-mark" data-pos="tr" aria-hidden="true" />
					<i className="hud-mark" data-pos="bl" aria-hidden="true" />
					<i className="hud-mark" data-pos="br" aria-hidden="true" />
				</>
			) : null}
			{eyebrow || title || actions ? (
				<header className="hud-panel-header">
					<div className="min-w-0">
						{eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
						{title ? (
							<h2 className="font-display text-lg text-text uppercase tracking-wider">
								{title}
							</h2>
						) : null}
					</div>
					{actions ? <div className="shrink-0">{actions}</div> : null}
				</header>
			) : null}
			{children}
		</section>
	);
}
