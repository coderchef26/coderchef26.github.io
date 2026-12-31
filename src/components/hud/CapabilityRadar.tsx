import type { SkillDomain } from "@/lib/content/types";

/**
 * Capability radar — the skills workspace's hero circle (plan §4, screen D
 * variant: "genuine data viz: categories around the sweep").
 *
 * Distinct from `RadarWidget`, which is pure decoration: this one plots real
 * proficiency values as a polygon with labelled axes. Server component — all
 * geometry is computed at render time, zero client JS.
 *
 * Accessibility: the SVG is `aria-hidden` and the numbers are exposed by the
 * sibling `StatusTable`/`Meter` list in the workspace, following the text
 * -alternative convention established by `RadarWidget`.
 */

/* Wide viewBox so axis labels at 3 and 9 o'clock have room to extend. */
const VB_W = 280;
const VB_H = 200;
const CX = VB_W / 2;
const CY = VB_H / 2;
const R = 72;
const LABEL_R = R + 16;
const RINGS = [0.25, 0.5, 0.75, 1] as const;

/** Gradient id — the component assumes at most one radar per document. */
const SWEEP_ID = "cc-capradar-sweep";

function round(n: number) {
	return Math.round(n * 100) / 100;
}

/** Polar → cartesian, clockwise from 12 o'clock. */
function axisAngle(index: number, total: number) {
	return (index / total) * Math.PI * 2 - Math.PI / 2;
}

function pointAt(angle: number, radius: number) {
	return {
		x: round(CX + Math.cos(angle) * radius),
		y: round(CY + Math.sin(angle) * radius),
	};
}

function ringPoints(total: number, factor: number) {
	return Array.from({ length: total }, (_, i) => {
		const p = pointAt(axisAngle(i, total), R * factor);
		return `${p.x},${p.y}`;
	}).join(" ");
}

export function CapabilityRadar({
	domains,
	label = "Capability radar",
	className = "",
}: {
	domains: SkillDomain[];
	label?: string;
	className?: string;
}) {
	// A radar needs a polygon; anything less degrades to nothing rendered.
	if (domains.length < 3) return null;

	const total = domains.length;

	const plotted = domains.map((d, i) => {
		const angle = axisAngle(i, total);
		const factor = Math.max(0, Math.min(100, d.weight)) / 100;
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		return {
			domain: d,
			angle,
			vertex: pointAt(angle, R * factor),
			spoke: pointAt(angle, R),
			labelPos: pointAt(angle, LABEL_R),
			// Anchor/baseline keep labels off the spokes at every clock position.
			anchor: (cos > 0.25 ? "start" : cos < -0.25 ? "end" : "middle") as
				| "start"
				| "end"
				| "middle",
			dy: sin < -0.3 ? -1 : sin > 0.3 ? 6.5 : 2.5,
		};
	});

	const polygon = plotted.map((p) => `${p.vertex.x},${p.vertex.y}`).join(" ");

	/* Sweep wedge: 12 o'clock → 2 o'clock, rotated by CSS about the centre. */
	const sweepStart = pointAt(axisAngle(0, 4) /* -90° */, R);
	const sweepEnd = pointAt(-Math.PI / 6 /* -30° */, R);

	return (
		<figure className={`hud-capradar ${className}`}>
			<svg
				viewBox={`0 0 ${VB_W} ${VB_H}`}
				className="hud-capradar-svg"
				role="img"
				aria-label={`${label}: ${plotted
					.map((p) => `${p.domain.label} ${p.domain.years} years`)
					.join(", ")}`}
			>
				<title>{label}</title>
				<defs>
					<radialGradient
						id={SWEEP_ID}
						gradientUnits="userSpaceOnUse"
						cx={CX}
						cy={CY}
						r={R}
					>
						<stop
							offset="0%"
							stopColor="var(--color-accent)"
							stopOpacity="0.3"
						/>
						<stop
							offset="100%"
							stopColor="var(--color-accent)"
							stopOpacity="0"
						/>
					</radialGradient>
				</defs>

				{/* Concentric reference rings, 25% apart */}
				{RINGS.map((f) => (
					<polygon
						key={f}
						points={ringPoints(total, f)}
						fill="none"
						stroke="var(--color-stroke)"
						strokeWidth={f === 1 ? 0.9 : 0.5}
						opacity={f === 1 ? 1 : 0.7}
					/>
				))}

				{/* Axis spokes */}
				{plotted.map((p) => (
					<line
						key={`spoke-${p.domain.id}`}
						x1={CX}
						y1={CY}
						x2={p.spoke.x}
						y2={p.spoke.y}
						stroke="var(--color-stroke)"
						strokeWidth="0.4"
					/>
				))}

				{/* Ambient sweep — rotates about the centre, CSS-only, purely decorative */}
				{/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: <g> has no tabindex/handlers, not focusable; the chart's text alternative is the parent svg's role="img" aria-label */}
				<g className="hud-capradar-sweep" aria-hidden="true">
					<path
						d={`M${CX},${CY} L${sweepStart.x},${sweepStart.y} A${R},${R} 0 0,1 ${sweepEnd.x},${sweepEnd.y} Z`}
						fill={`url(#${SWEEP_ID})`}
					/>
				</g>

				{/* The data itself */}
				<g className="hud-capradar-plot">
					<polygon
						points={polygon}
						fill="hsl(193 90% 65% / 0.16)"
						stroke="var(--color-accent)"
						strokeWidth="1.1"
						strokeLinejoin="round"
					/>
					{plotted.map((p, i) => (
						<circle
							key={`dot-${p.domain.id}`}
							cx={p.vertex.x}
							cy={p.vertex.y}
							r="2"
							fill="var(--color-accent-hot)"
							className="hud-capradar-dot"
							style={{ "--dot-i": i } as React.CSSProperties}
						/>
					))}
				</g>

				{/* Axis labels */}
				{plotted.map((p) => (
					<text
						key={`label-${p.domain.id}`}
						x={p.labelPos.x}
						y={p.labelPos.y}
						dy={p.dy}
						textAnchor={p.anchor}
						className="hud-capradar-label"
					>
						{p.domain.label}
					</text>
				))}
			</svg>
		</figure>
	);
}
