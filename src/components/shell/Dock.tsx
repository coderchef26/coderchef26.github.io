"use client";

import { usePathname } from "next/navigation";
import { ViewTransitionLink } from "@/components/motion/ViewTransitionLink";
import { NAV_ITEMS } from "@/lib/nav";

/**
 * Persistent dock - the video's bottom icon row (plan 4).
 * Original line-style icons, glow on active, never moves.
 * >=44px touch targets at every size (plan 3.2).
 *
 * Uses ViewTransitionLink so navigation triggers the View
 * Transitions API workspace-swap animation (plan §5 1a).
 */
export function Dock() {
	const pathname = usePathname();

	return (
		<ul className="os-dock-inner">
			{NAV_ITEMS.map(({ href, label, icon: Icon }) => {
				const active =
					href === "/" ? pathname === "/" : pathname.startsWith(href);
				return (
					<li key={href}>
						<ViewTransitionLink
							href={href}
							aria-current={active ? "page" : undefined}
							className="os-dock-item"
							data-active={active || undefined}
						>
							<Icon className="os-dock-icon" aria-hidden="true" />
							<span className="os-dock-label">{label}</span>
						</ViewTransitionLink>
					</li>
				);
			})}
		</ul>
	);
}
