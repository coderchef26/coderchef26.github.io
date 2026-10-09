/**
 * Ambient background — server component, zero JS.
 * Pure CSS layers (plan §5: ambient motion = CSS keyframes only):
 *   1. radial center glow over gunmetal base
 *   2. holographic grid
 *   3. single slow scanline (disabled under prefers-reduced-motion)
 */
export function Ambient() {
	return (
		<div className="os-ambient" aria-hidden="true">
			<div className="os-ambient-glow" />
			<div className="os-ambient-grid" />
			<div className="os-ambient-scanline" />
		</div>
	);
}
