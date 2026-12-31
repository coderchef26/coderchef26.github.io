/**
 * Horizontal proficiency meter — the video's "power allocation" bar, sized
 * for a utility column. Distinct from `ProgressStrip`, which is the wide
 * bottom-docked pipeline bar.
 *
 * The fill animates with `scaleX` (transform only, staggered by `index`);
 * width is set from a CSS variable so the resting layout is correct even
 * when animation is suppressed. Plan §5 hard rules.
 */
export function Meter({
	label,
	value,
	note,
	display,
	index = 0,
	className = "",
}: {
	label: string;
	/** 0–100; clamped and rounded for display. */
	value: number;
	/** Optional dim caption under the bar. */
	note?: string;
	/**
	 * Text shown instead of "NN%", e.g. "4.5 yrs" when the bar is a
	 * relative length rather than a score.
	 */
	display?: string;
	/** Stagger position for the reveal animation. */
	index?: number;
	className?: string;
}) {
	const pct = Math.max(0, Math.min(100, Math.round(value)));

	return (
		<div className={`hud-meter ${className}`}>
			<div className="hud-meter-head">
				<span className="hud-meter-label">{label}</span>
				<span className="hud-meter-value">{display ?? `${pct}%`}</span>
			</div>
			<div
				className="hud-meter-track"
				role="progressbar"
				aria-label={label}
				aria-valuenow={pct}
				aria-valuetext={display}
				aria-valuemin={0}
				aria-valuemax={100}
			>
				<span
					className="hud-meter-fill"
					style={
						{
							"--meter-pct": `${pct}%`,
							"--meter-i": index,
						} as React.CSSProperties
					}
				/>
			</div>
			{note ? <p className="hud-meter-note">{note}</p> : null}
		</div>
	);
}
