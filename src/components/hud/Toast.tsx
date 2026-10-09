import { X } from "lucide-react";

/**
 * Notification pill — video's top-right "Task Request" toast:
 * meta row (context | date) above a bold titled strip.
 *
 * Presentational — mounting/dismissal is owned by ToastRegion.
 * `exiting` switches to the exit animation class.
 */
export function Toast({
	context,
	meta,
	icon,
	children,
	exiting = false,
	onDismiss,
	className = "",
}: {
	/** Left meta segment (video: "US Senate"). */
	context?: string;
	/** Right meta segment (video: "Tue, Sept 29"). */
	meta?: string;
	icon?: React.ReactNode;
	children: React.ReactNode;
	/** True while the exit animation is playing. */
	exiting?: boolean;
	onDismiss?: () => void;
	className?: string;
}) {
	const animClass = exiting ? "hud-toast-exit" : "hud-toast-enter";
	return (
		<output
			className={`hud-toast ${animClass} ${className}`}
			role="status"
			aria-live="polite"
		>
			{context || meta ? (
				<span className="hud-toast-meta">
					<span>{context}</span>
					<span>{meta}</span>
				</span>
			) : null}
			<span className="hud-toast-body">
				{icon ? (
					<span className="shrink-0 text-accent" aria-hidden="true">
						{icon}
					</span>
				) : null}
				<span className="flex-1">{children}</span>
				{onDismiss ? (
					<button
						type="button"
						onClick={onDismiss}
						aria-label="Dismiss notification"
						className="shrink-0 rounded p-0.5 text-text-dim transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-accent-hot"
					>
						<X size={12} strokeWidth={2} />
					</button>
				) : null}
			</span>
		</output>
	);
}
