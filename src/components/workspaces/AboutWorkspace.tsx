import {
	DisplayTitle,
	Meter,
	Panel,
	StatusTable,
	TerminalWell,
} from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import {
	getExperience,
	getProfile,
	getProjects,
	getSkillDomains,
	getSystemStatus,
} from "@/lib/content/provider";
import { yrs } from "@/lib/content/skill-evidence";

/**
 * About — "Personnel File" workspace (plan §4, ABOUT tile).
 *
 * Replaces the legacy page, which tried Prismic's `about` page UID and
 * fell back to a mock slice carrying placeholder copy and a third-party
 * trademarked organisation name.
 *
 * Deliberately derivative: every figure on this page is *computed* from
 * the same provider data that feeds /experience, /projects and /skills,
 * so the dossier can never drift out of sync with the rest of the OS.
 * Nothing here is separately authored except the profile bio itself.
 */

/** Years elapsed since the earliest career entry. */
function yearsActive(years: string[]): number | null {
	const parsed = years
		.map((y) => Number.parseInt(y, 10))
		.filter((n) => Number.isFinite(n));
	if (parsed.length === 0) return null;
	return new Date().getFullYear() - Math.min(...parsed);
}

export async function AboutWorkspace() {
	const [profile, experience, projects, domains, status] = await Promise.all([
		getProfile(),
		getExperience(),
		getProjects(),
		getSkillDomains(),
		getSystemStatus(),
	]);

	const service = yearsActive(experience.map((e) => e.year));
	const current = experience.find((e) => e.state === "ACTIVE") ?? experience[0];
	const orgs = new Set(experience.map((e) => e.org)).size;

	// Top three domains by years of evidence — the headline capabilities.
	const headline = [...domains].sort((a, b) => b.years - a.years).slice(0, 3);

	// Distinct stack entries across the shipped project queue.
	const stack = Array.from(new Set(projects.flatMap((p) => p.stack)));

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Personnel File" as="h1">
					About
				</DisplayTitle>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel eyebrow="Subject" title={profile.name} marked>
							<p className="hud-prose">{profile.role}</p>
							{profile.bio ? <p className="hud-prose">{profile.bio}</p> : null}
							<p className="hud-prose">
								{current
									? `Current posting: ${current.org} — ${current.role}. `
									: null}
								Based in {profile.location}.{" "}
								{profile.availability
									? "Open to new work."
									: "Not currently taking new work."}
							</p>
						</Panel>
					</Rise>

					{experience.length > 0 ? (
						<Rise>
							<Panel eyebrow="Service Record" title="Terminal">
								<TerminalWell
									heading="// posting history — newest first"
									animated
									rows={experience.map((e) => ({
										head: e.year,
										cells: [e.org, e.role, e.state],
									}))}
								/>
							</Panel>
						</Rise>
					) : null}

					{stack.length > 0 ? (
						<Rise>
							<Panel eyebrow="Toolchain">
								<p className="hud-prose">
									Technologies carried across the{" "}
									<a className="hud-link" href="/projects">
										project queue
									</a>
									:
								</p>
								<TerminalWell
									className="mt-[var(--space-3)]"
									rows={[{ head: "STACK", cells: stack }]}
								/>
							</Panel>
						</Rise>
					) : null}
				</div>

				<div className="grid content-start gap-[var(--space-4)]">
					{status.length > 0 ? (
						<Rise>
							<Panel eyebrow="Readout">
								<StatusTable caption="System status" rows={status} />
							</Panel>
						</Rise>
					) : null}

					<Rise>
						<Panel eyebrow="Dossier Index">
							<StatusTable
								caption="Derived figures"
								rows={[
									{
										label: "Service",
										values: [service === null ? "—" : `${service}y`],
									},
									{ label: "Postings", values: [String(experience.length)] },
									{ label: "Organisations", values: [String(orgs)] },
									{ label: "Projects", values: [String(projects.length)] },
									{ label: "Domains", values: [String(domains.length)] },
								]}
							/>
							<p className="hud-meter-note mt-[var(--space-3)]">
								Computed from the same records that drive /experience, /projects
								and /skills.
							</p>
						</Panel>
					</Rise>

					{headline.length > 0 ? (
						<Rise>
							<Panel eyebrow="Peak Domains">
								<div className="grid gap-[var(--space-3)]">
									{headline.map((d, i) => (
										<Meter
											key={d.id}
											label={d.label}
											value={d.weight}
											display={yrs(d.years)}
											index={i}
											note={d.summary}
										/>
									))}
								</div>
								<p className="hud-meter-note mt-[var(--space-3)]">
									Full breakdown in the{" "}
									<a className="hud-link" href="/skills">
										capability matrix
									</a>
									.
								</p>
							</Panel>
						</Rise>
					) : null}

					{profile.social?.github ? (
						<Rise>
							<Panel eyebrow="Contact">
								<p className="hud-prose">
									<a
										className="hud-link"
										href={profile.social.github}
										rel="noreferrer"
										target="_blank"
									>
										GitHub
									</a>
								</p>
							</Panel>
						</Rise>
					) : null}
				</div>
			</div>
		</Workspace>
	);
}
