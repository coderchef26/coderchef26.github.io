/**
 * Wide bottom strip: icon + title + subtitle + striped progress + version.
 * Video pattern: "COMMANDEERING SYSTEM / US SENATE MONITOR NETWORK / v2.1".
 * CoderChef use: resume engine stages, deployment status.
 */
export function ProgressStrip({
	icon,
	title,
	subtitle,
	progress,
	version,
	className = "",
}: {
	icon?: React.ReactNode;
	title: string;
	subtitle?: string;
	/** 0–100 */
	progress: number;
	version?: string;
	className?: string;
}) {
	const clamped = Math.max(0, Math.min(100, progress));
	return (
		<section className={`hud-panel ${className}`}>
			<div className="flex items-center gap-[var(--space-3)]">
				{icon ? (
					<span className="shrink-0 text-accent" aria-hidden="true">
						{icon}
					</span>
				) : null}
				<div className="min-w-0">
					<h3 className="font-display text-lg uppercase tracking-wider text-text truncate">
						{title}
					</h3>
					{subtitle ? (
						<p className="hud-eyebrow truncate">{subtitle}</p>
					) : null}
				</div>
			</div>
			<div
				className="hud-progress-track mt-[var(--space-3)]"
				role="progressbar"
				aria-valuenow={clamped}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-label={title}
			>
				<div className="hud-progress-fill" style={{ width: `${clamped}%` }} />
			</div>
			{version ? (
				<p className="mt-[var(--space-1)] text-right font-mono text-xs text-text-dim">
					{version}
				</p>
			) : null}
		</section>
	);
}
