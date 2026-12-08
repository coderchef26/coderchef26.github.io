import { Radar } from "lucide-react";
import type { Metadata } from "next";
import { DisplayTitle, Panel, TerminalWell } from "@/components/hud";
import { ViewTransitionLink } from "@/components/motion/ViewTransitionLink";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { Reactor } from "@/components/reactor/Reactor";
import { NAV_ITEMS } from "@/lib/nav";

export const metadata: Metadata = {
	title: "Signal Lost — 404 | Alshafaraz Gazi",
	description: "The requested route does not exist in this workspace.",
	robots: { index: false, follow: true },
};

/**
 * 404 — "Signal Lost" workspace. Server component rendered inside the
 * OS shell (layout.tsx), so the status bar and dock stay available.
 * Recovery = the same NAV_ITEMS that drive the dock; no client JS.
 */
export default function NotFound() {
	return (
		<Workspace>
			<Rise>
				<div className="lost-head">
					<DisplayTitle eyebrow="Error 404 · Signal Lost">
						Route Not Found
					</DisplayTitle>
					<Reactor size="md" state="idle" className="lost-reactor" />
				</div>
			</Rise>

			<Rise>
				<Panel
					eyebrow="Diagnostics"
					title="Trace"
					marked
					actions={<Radar size={16} aria-hidden="true" />}
				>
					<TerminalWell
						animated
						heading="// route resolver — no matching workspace"
						rows={[
							{ head: "SCAN", cells: ["workspace index", "NOT FOUND"] },
							{ head: "SCAN", cells: ["mission archive", "NOT FOUND"] },
							{ head: "ERR", cells: ["invalid navigation coordinates"] },
							{ head: "HINT", cells: ["pick a workspace below"] },
						]}
					/>
				</Panel>
			</Rise>

			<Rise>
				<Panel eyebrow="Recovery" title="Re-route">
					<nav aria-label="Recovery routes" className="lost-grid">
						{NAV_ITEMS.map(({ href, label, icon: Icon }) => (
							<ViewTransitionLink
								key={href}
								href={href}
								className="dossier-nav lost-link"
							>
								<Icon size={16} aria-hidden="true" />
								<span className="dossier-nav-name">{label}</span>
							</ViewTransitionLink>
						))}
					</nav>
				</Panel>
			</Rise>
		</Workspace>
	);
}
