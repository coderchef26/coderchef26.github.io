import { Eyebrow } from "./Eyebrow";

/**
 * Radar scope — video's right-column widget: grid, concentric rings,
 * crosshair, rotating sweep, 4-square indicator row.
 * Pure SVG + CSS animation; zero JS. Pass a text alternative via
 * a sibling StatusTable (plan §6.3).
 */
export function RadarWidget({
	label = "Radar console",
	squares = 4,
	activeSquares = 3,
	className = "",
}: {
	label?: string;
	squares?: number;
	activeSquares?: number;
	className?: string;
}) {
	return (
		<figure className={`hud-radar ${className}`}>
			<div className="hud-radar-scope">
				<svg viewBox="0 0 100 100" aria-hidden="true">
					<title>{label}</title>
					<circle
						cx="50"
						cy="50"
						r="38"
						fill="none"
						stroke="var(--color-stroke)"
						strokeWidth="0.75"
					/>
					<circle
						cx="50"
						cy="50"
						r="24"
						fill="none"
						stroke="var(--color-stroke)"
						strokeWidth="0.5"
					/>
					<circle
						cx="50"
						cy="50"
						r="10"
						fill="none"
						stroke="var(--color-stroke-bright)"
						strokeWidth="0.5"
					/>
					<line
						x1="50"
						y1="6"
						x2="50"
						y2="94"
						stroke="var(--color-stroke)"
						strokeWidth="0.4"
					/>
					<line
						x1="6"
						y1="50"
						x2="94"
						y2="50"
						stroke="var(--color-stroke)"
						strokeWidth="0.4"
					/>
				</svg>
				<div className="hud-radar-sweep" />
			</div>
			<figcaption className="flex items-center justify-between gap-[var(--space-2)]">
				<Eyebrow>{label}</Eyebrow>
				<span className="hud-radar-squares" aria-hidden="true">
					{Array.from({ length: squares }, (_, i) => (
						<span
							// biome-ignore lint/suspicious/noArrayIndexKey: static decorative row
							key={i}
							data-on={i < activeSquares || undefined}
						/>
					))}
				</span>
			</figcaption>
		</figure>
	);
}
