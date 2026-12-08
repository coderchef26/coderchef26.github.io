import { Tile } from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { getProfile, getProjects } from "@/lib/content/provider";
import { GRID_ITEMS } from "@/lib/nav";
import { BuildReadout } from "./BuildReadout";

/**
 * Home — app grid (visual v2, approved from the design canvas).
 *
 * Near-black surface, 4×2 gunmetal "engraved" tiles with a label strip,
 * and a slim operator strip underneath: who, latest mission, live build.
 * Nothing in the strip is invented — the mission comes from the provider
 * and the build readout renders only when the GitHub status call succeeds.
 *
 * Identity (name / role) comes from the content provider's profile.
 * The visible H1 is the operator line; it stays a real heading for SEO/a11y.
 */
export async function HomeWorkspace() {
	const [profile, projects] = await Promise.all([getProfile(), getProjects()]);
	const latest = projects[0];
	const displayName = profile.name;
	const displayRole = profile.role;

	return (
		<Workspace className="home-fit">
			<Rise className="home-grid-area">
				<nav aria-label="Workspaces" className="home-grid">
					{GRID_ITEMS.map(({ href, label, icon: Icon }) => (
						<Tile
							key={href}
							href={href}
							label={label}
							variant="engraved"
							icon={<Icon strokeWidth={1.5} />}
						/>
					))}
				</nav>
			</Rise>

			<Rise>
				<section className="home-strip" aria-label="Operator">
					<div className="home-strip-cell">
						<span className="home-strip-key">Operator</span>
						<h1 className="home-strip-value">{displayName}</h1>
						<span className="home-strip-sub">{displayRole}</span>
					</div>
					{latest ? (
						<div className="home-strip-cell">
							<span className="home-strip-key">Latest mission</span>
							<span className="home-strip-value">{latest.name}</span>
						</div>
					) : null}
					{latest?.repo ? (
						<div className="home-strip-cell">
							<span className="home-strip-key">Build</span>
							<BuildReadout repo={latest.repo} />
						</div>
					) : null}
				</section>
			</Rise>
		</Workspace>
	);
}
