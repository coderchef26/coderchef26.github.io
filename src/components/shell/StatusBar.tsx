import { BrandLogo } from "./BrandLogo";
import { Clock } from "./Clock";

/**
 * Status bar - server component with one tiny client island (Clock).
 * Video spec (plan 1.1/4): brand mark left, time center,
 * system/availability telemetry right.
 */
export function StatusBar() {
	return (
		<div className="os-statusbar-inner">
			{/* Left: brand + live dot */}
			<div className="flex min-w-0 items-center gap-[var(--space-2)]">
				<span
					className="size-2 shrink-0 rounded-full bg-ok shadow-glow-sm motion-safe:animate-pulse"
					aria-hidden="true"
				/>
				<BrandLogo className="os-brand" />
			</div>

			{/* Center: time */}
			<Clock />

			{/* Right: availability meter (battery-style, video spec) */}
			<div className="flex items-center justify-end gap-[var(--space-2)]">
				<span className="os-eyebrow hidden text-text-dim sm:inline">
					SYS OK
				</span>
				<span className="os-meter" aria-hidden="true">
					<span className="os-meter-fill" />
				</span>
			</div>
		</div>
	);
}
