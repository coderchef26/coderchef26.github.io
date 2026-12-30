import {
	DisplayTitle,
	Panel,
	RadarWidget,
	StatusTable,
	TerminalWell,
} from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { EmptyStore } from "@/components/workspaces/EmptyStore";
import { ResumeTrigger } from "@/components/workspaces/ResumeTrigger";
import { getExperience, getSystemStatus } from "@/lib/content/provider";

/**
 * Experience — terminal workspace (plan §4, screen D).
 * Career history as an established-connections log,
 * radar + status readout in the utility column.
 * TerminalWell uses animated prop for sequential row reveal (plan §5 1b).
 * Content arrives through `@/lib/content/provider` (CMS seam).
 */
export async function ExperienceTerminal() {
	const [experience, systemStatus] = await Promise.all([
		getExperience(),
		getSystemStatus(),
	]);
	const hasRecords = experience.length > 0;

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Career Uplink" as="h1">
					Experience
				</DisplayTitle>
				<div className="mt-[var(--space-3)]">
					<ResumeTrigger />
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
		</Workspace>
	);
}
