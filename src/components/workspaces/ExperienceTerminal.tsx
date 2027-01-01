import {
	DisplayTitle,
	Ledger,
	type LedgerRecord,
	Panel,
	RadarWidget,
	StatusTable,
	TerminalWell,
} from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { EmptyStore } from "@/components/workspaces/EmptyStore";
import { ResumeTrigger } from "@/components/workspaces/ResumeTrigger";
import {
	getExperience,
	getResumeVersions,
	getSkills,
	getSystemStatus,
} from "@/lib/content/provider";
import { detailsLine } from "@/lib/content/role-details";
import type { ExperienceEntry } from "@/lib/content/types";
import { downloadable } from "@/lib/resume/catalogue";

/** "2023-10" → "Oct 2023". */
function monthLabel(ym: string): string {
	const [y, m] = ym.split("-").map(Number);
	return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-NZ", {
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	});
}

/** One ledger entry per job: work items as bullets, skills used as meta. */
function toRecord(
	e: ExperienceEntry,
	skillName: Map<string, string>,
): LedgerRecord {
	const used = Array.from(new Set(e.work.flatMap((w) => w.skills)))
		.map((id) => skillName.get(id) ?? id)
		.sort((a, b) => a.localeCompare(b));
	return {
		id: e.id,
		marker: `${e.start.slice(0, 4)}–${e.end ? e.end.slice(0, 4) : "now"}`,
		title: e.role,
		subtitle: [
			e.org,
			`${monthLabel(e.start)} – ${e.end ? monthLabel(e.end) : "present"}`,
			detailsLine(e),
		]
			.filter(Boolean)
			.join(" · "),
		tag: e.state,
		bullets: e.work.map((w) => w.description),
		meta: used.length > 0 ? `Skills: ${used.join(" · ")}` : undefined,
	};
}

/**
 * Experience — terminal workspace (plan §4, screen D).
 * Career history as an established-connections log,
 * radar + status readout in the utility column.
 * TerminalWell uses animated prop for sequential row reveal (plan §5 1b).
 * Content arrives through `@/lib/content/provider` (CMS seam).
 */
export async function ExperienceTerminal() {
	const [experience, systemStatus, skills, versions] = await Promise.all([
		getExperience(),
		getSystemStatus(),
		getSkills(),
		getResumeVersions(),
	]);
	const skillName = new Map(skills.map((s) => [s.id, s.name]));
	const hasRecords = experience.length > 0;

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Career Uplink" as="h1">
					Experience
				</DisplayTitle>
				<div className="mt-[var(--space-3)]">
					<ResumeTrigger downloads={downloadable(versions, experience)} />
				</div>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<Rise>
					<Panel eyebrow="Connection Log" title="Terminal" marked={hasRecords}>
						{hasRecords ? (
							<TerminalWell
								heading="// experience stream — all connections verified"
								animated
								rows={experience.map((e) => ({
									head: e.year,
									cells: [e.org, e.role, e.state],
								}))}
							/>
						) : (
							<EmptyStore
								store="experience/"
								note={["history is not generated", "verified entries only"]}
							/>
						)}
					</Panel>
				</Rise>

				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel eyebrow="Scan">
							<RadarWidget label="Radar console" activeSquares={3} />
						</Panel>
					</Rise>
					{systemStatus.length > 0 ? (
						<Rise>
							<Panel eyebrow="Readout">
								<StatusTable rows={systemStatus} />
							</Panel>
						</Rise>
					) : null}
				</div>
			</div>

			{hasRecords ? (
				<Rise>
					<Panel eyebrow="Work Log" title="What I did in each role">
						<Ledger records={experience.map((e) => toRecord(e, skillName))} />
						<p className="hud-meter-note mt-[var(--space-3)]">
							Skills on the capability matrix are derived from these work items.
						</p>
					</Panel>
				</Rise>
			) : null}
		</Workspace>
	);
}
