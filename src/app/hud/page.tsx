import { FileText, FolderKanban, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import {
	DisplayTitle,
	Panel,
	ProgressStrip,
	RadarWidget,
	StatusTable,
	TerminalWell,
	Tile,
	Toast,
} from "@/components/hud";
import { Reactor } from "@/components/reactor/Reactor";

export const metadata: Metadata = {
	title: "HUD Kit — CoderChef OS",
	robots: "noindex, nofollow",
};

/**
 * Design-system demo route (Phase 2 deliverable).
 * Every HUD kit piece with sample data, arranged in the video's
 * command-center composition. Not linked from navigation.
 */
export default function HudDemoPage() {
	return (
		<div className="mx-auto grid max-w-[1680px] gap-[var(--space-4)]">
			<div className="flex flex-wrap items-end justify-between gap-[var(--space-3)]">
				<DisplayTitle eyebrow="Design System">HUD Kit</DisplayTitle>
				<Toast context="System" meta="Phase 2" icon={<Sparkles size={16} />}>
					Kit Online
				</Toast>
			</div>

			{/* Command-center composition: dominant panel + utility column */}
			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<Panel eyebrow="Career Uplink" title="Terminal" marked>
					<TerminalWell
						heading="// experience stream — established connections"
						rows={[
							{
								head: "2023",
								cells: ["CRV", "senior-engineer", "ESTABLISHED"],
							},
							{
								head: "2023",
								cells: ["Bupa", "analyst-programmer", "ESTABLISHED"],
							},
							{
								head: "2021",
								cells: ["GuestTraction", "full-stack", "ESTABLISHED"],
							},
							{ head: "2017", cells: ["FDB", "developer", "ESTABLISHED"] },
							{ head: "2014", cells: ["USP", "developer", "ESTABLISHED"] },
							{ head: "2013", cells: ["DHL", "analyst", "SYN_SENT"] },
						]}
					/>
				</Panel>

				<div className="grid content-start gap-[var(--space-4)]">
					<Panel eyebrow="Skills Scan">
						<RadarWidget label="Radar console" activeSquares={3} />
						<StatusTable
							className="mt-[var(--space-3)]"
							rows={[
								{ label: "TypeScript", values: ["ON", "L5"] },
								{ label: "React/Next", values: ["ON", "L5"] },
								{ label: "C#/.NET", values: ["ON", "L4"] },
								{ label: "Python/SQL", values: ["ON", "L4"] },
								{ label: "Availability", values: ["---", "YES"] },
							]}
						/>
					</Panel>
				</div>
			</div>

			<ProgressStrip
				icon={<FileText size={28} strokeWidth={1.5} />}
				title="Resume Engine"
				subtitle="Matching skills — building document"
				progress={64}
				version="v2.6"
			/>

			<Panel eyebrow="Arc Core" title="Reactor">
				<div className="flex flex-wrap items-end gap-[var(--space-6)]">
					<div className="grid justify-items-center gap-[var(--space-2)]">
						<Reactor size="sm" state="idle" />
						<p className="font-mono text-xs text-text-dim">sm · idle</p>
					</div>
					<div className="grid justify-items-center gap-[var(--space-2)]">
						<Reactor size="sm" state="active" />
						<p className="font-mono text-xs text-text-dim">sm · active</p>
					</div>
					<div className="grid justify-items-center gap-[var(--space-2)]">
						<Reactor size="md" state="idle" />
						<p className="font-mono text-xs text-text-dim">md · idle</p>
					</div>
					<div className="grid justify-items-center gap-[var(--space-2)]">
						<Reactor size="md" state="active" />
						<p className="font-mono text-xs text-text-dim">md · active</p>
					</div>
				</div>
			</Panel>

			<Panel eyebrow="App Grid" title="Tiles">
				<div className="grid grid-cols-[repeat(auto-fill,minmax(clamp(8.5rem,22cqw,13rem),1fr))] gap-[var(--space-3)]">
					<Tile
						href="/projects"
						label="Projects"
						icon={<FolderKanban strokeWidth={1.25} className="h-10 w-10" />}
					/>
					<Tile
						href="/experience"
						label="Experience"
						icon={<FileText strokeWidth={1.25} className="h-10 w-10" />}
					/>
					<Tile
						href="/atlas"
						label="Atlas"
						icon={<Sparkles strokeWidth={1.25} className="h-10 w-10" />}
					/>
				</div>
			</Panel>
		</div>
	);
}
