import { ViewTransitionLink } from "@/components/motion/ViewTransitionLink";

/**
 * App-grid tile — video's home screen rounded squares:
 * engraved icon + small-caps label. Square, glows on hover.
 *
 * Uses ViewTransitionLink so tapping a tile triggers the View
 * Transitions API workspace-swap animation (plan §5 1a).
 * Tile is a server-renderable component; ViewTransitionLink is
 * a thin client island with no serializable props.
 */
export function Tile({
	href,
	label,
	icon,
	variant = "glass",
	className = "",
}: {
	href: string;
	label: string;
	icon: React.ReactNode;
	/** "engraved" = gunmetal home-grid tile with label strip (visual v2). */
	variant?: "glass" | "engraved";
	className?: string;
}) {
	if (variant === "engraved") {
		return (
			<ViewTransitionLink
				href={href}
				className={`tile-engraved ${className}`.trim()}
			>
				<span className="tile-engraved-icon" aria-hidden="true">
					{icon}
				</span>
				<span className="tile-engraved-label">{label}</span>
			</ViewTransitionLink>
		);
	}
	return (
		<ViewTransitionLink
			href={href}
			className={`flex aspect-square flex-col items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-tile)] border border-stroke bg-panel text-text-dim no-underline transition-[transform,border-color,box-shadow,color] duration-[var(--dur-tap)] ease-[var(--ease-hud)] hover:border-stroke-bright hover:text-text hover:shadow-glow-md active:scale-[.97] focus-visible:outline-2 focus-visible:outline-accent-hot ${className}`}
		>
			<span
				className="[&>svg]:h-[clamp(28px,5cqw,44px)] [&>svg]:w-[clamp(28px,5cqw,44px)] [&>svg]:stroke-[1.25]"
				aria-hidden="true"
			>
				{icon}
			</span>
			<span className="font-ui text-xs uppercase tracking-[var(--tracking-eyebrow)]">
				{label}
			</span>
		</ViewTransitionLink>
	);
}
