import {
	DisplayTitle,
	Panel,
	StatusTable,
	TerminalWell,
} from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { getSkillDomains, getSkills } from "@/lib/content/provider";
import { describeEvidence, yrs } from "@/lib/content/skill-evidence";
import type { Skill, SkillDomain } from "@/lib/content/types";
import { EmptyStore } from "./EmptyStore";
import { SkillsConsole } from "./SkillsConsole";

/**
 * Skills — capability console workspace (visual v2).
 *
 * The hero is the rotary dial + 3D coverflow (`SkillsConsole`, a client
 * island fed plain props). The terminal stream and domain index below it
 * are the text equivalents of the dial, so the data stays crawlable and
 * readable without the interactive widget. Content arrives through
 * `@/lib/content/provider` — no direct `@/lib/data` import.
 */

function summarise(domains: SkillDomain[], skills: Skill[]) {
	return domains.map((domain) => ({
		domain,
		members: skills.filter((s) => s.domain === domain.id),
	}));
}

export async function SkillsWorkspace() {
	const [domains, skills] = await Promise.all([getSkillDomains(), getSkills()]);
	const rollup = summarise(domains, skills);
	const domainName = new Map(domains.map((d) => [d.id, d.label]));
	const depth = skills.reduce((max, s) => Math.max(max, s.years), 0);
	const hasRecords = domains.length > 0 && skills.length > 0;

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Capability Matrix" as="h1">
					Skills
				</DisplayTitle>
			</Rise>

			{hasRecords ? (
				<Rise>
					<SkillsConsole domains={domains} skills={skills} />
				</Rise>
			) : null}

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<Rise>
					<Panel eyebrow="Stack Index" title="Terminal">
						{hasRecords ? (
							<TerminalWell
								heading="// capability stream — evidence from work items and public repos"
								animated
								rows={skills.map((s) => ({
									head: s.evidence.roles > 0 ? yrs(s.years) : "repo",
									cells: [
										s.name,
										domainName.get(s.domain) ?? s.domain,
										describeEvidence(s),
									],
								}))}
							/>
						) : (
							<EmptyStore
								store="skills/"
								note={["levels are not self-rated", "evidence-backed only"]}
							/>
						)}
					</Panel>
				</Rise>
				<Rise>
					<Panel eyebrow="Readout">
						{hasRecords ? (
							<>
								<StatusTable
									caption="Domain index"
									rows={rollup.map(({ domain, members }) => ({
										label: domain.label,
										values: [`${members.length} skills`, yrs(domain.years)],
									}))}
								/>
								<p className="hud-meter-note mt-[var(--space-2)]">
									Longest-used capability: {yrs(depth)}. Every figure is
									computed from the work done in each role and public GitHub
									repos — nothing is self-rated.
								</p>
							</>
						) : (
							<p className="hud-meter-note">
								Capability ratings will be derived from shipped work, not
								entered by hand.
							</p>
						)}
					</Panel>
				</Rise>
			</div>
		</Workspace>
	);
}
