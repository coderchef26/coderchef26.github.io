import { useId } from "react";

/**
 * THE one canonical arc reactor (plan §6.2) — replaces the six
 * legacy implementations. Server component: pure SVG + CSS, zero JS.
 *
 * Concentric structure (outside → in):
 *   1. dashed survey ring — slow clockwise rotation
 *   2. segmented arc ring — counter-clockwise
 *   3. triangular/segmented core ring
 *   4. bright core with breathing radial glow
 *
 * Sizing/state live in src/styles/reactor.css via data attributes;
 * all motion is transform/opacity inside prefers-reduced-motion guards.
 */
export function Reactor({
	size = "md",
	state = "idle",
	className = "",
}: {
	size?: "sm" | "md" | "lg";
	state?: "idle" | "active";
	className?: string;
}) {
	// Namespace gradient ids so multiple reactors can share a page.
	const uid = useId();
	const glowId = `${uid}-glow`;
	const coreId = `${uid}-core`;

	return (
		<svg
			className={`reactor ${className}`.trim()}
			data-size={size}
			data-state={state}
			viewBox="0 0 200 200"
			role="img"
			xmlns="http://www.w3.org/2000/svg"
		>
			<title>{`Arc core — ${state === "active" ? "active" : "idle"}`}</title>
			<defs>
				{/* Soft radial halo behind the core */}
				<radialGradient id={glowId}>
					<stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.5" />
					<stop
						offset="55%"
						stopColor="var(--color-accent)"
						stopOpacity="0.16"
					/>
					<stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
				</radialGradient>
				{/* White-hot center falling off to accent */}
				<radialGradient id={coreId}>
					<stop offset="0%" stopColor="var(--color-accent-hot)" />
					<stop offset="45%" stopColor="var(--color-accent)" />
					<stop
						offset="100%"
						stopColor="var(--color-accent)"
						stopOpacity="0.25"
					/>
				</radialGradient>
			</defs>

			{/* 1 — outer dashed survey ring (slow clockwise) */}
			<g className="reactor-ring-outer">
				<circle
					cx="100"
					cy="100"
					r="92"
					fill="none"
					stroke="var(--color-stroke)"
					strokeWidth="1"
					strokeDasharray="3 7"
				/>
				<circle
					cx="100"
					cy="100"
					r="86"
					fill="none"
					stroke="var(--color-stroke)"
					strokeWidth="0.75"
					opacity="0.6"
				/>
			</g>

			{/* 2 — segmented arc ring (counter-clockwise) */}
			<g className="reactor-ring-arc">
				<circle
					cx="100"
					cy="100"
					r="74"
					fill="none"
					stroke="var(--color-stroke-bright)"
					strokeWidth="3"
					strokeDasharray="58 16 24 16 86 32.4"
					strokeLinecap="round"
				/>
				<circle
					cx="100"
					cy="100"
					r="66"
					fill="none"
					stroke="var(--color-stroke)"
					strokeWidth="1"
					strokeDasharray="10 24.6"
				/>
			</g>

			{/* 3 — triangular/segmented core ring */}
			<g className="reactor-ring-core">
				<circle
					cx="100"
					cy="100"
					r="48"
					fill="none"
					stroke="var(--color-accent)"
					strokeWidth="9"
					strokeDasharray="84 16.5"
					opacity="0.45"
				/>
				<polygon
					points="100,56 138.1,122 61.9,122"
					fill="none"
					stroke="var(--color-stroke-bright)"
					strokeWidth="1"
					strokeLinejoin="round"
					opacity="0.7"
				/>
			</g>

			{/* 4 — core: breathing halo + bright disc */}
			<g className="reactor-core-group">
				<g className="reactor-breath">
					<circle cx="100" cy="100" r="40" fill={`url(#${glowId})`} />
					<circle cx="100" cy="100" r="22" fill={`url(#${coreId})`} />
				</g>
				<circle
					cx="100"
					cy="100"
					r="26"
					fill="none"
					stroke="var(--color-stroke-bright)"
					strokeWidth="1"
				/>
			</g>
		</svg>
	);
}
