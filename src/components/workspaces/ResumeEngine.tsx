"use client";

import { FileDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
	DisplayTitle,
	Panel,
	ProgressStrip,
	StatusTable,
	TerminalWell,
	type WellRow,
} from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import type {
	ResumeStage,
	ResumeVersion,
	StatusRow,
} from "@/lib/content/types";
import { addToast } from "@/lib/toast";

const TICK_MS = 90;
const FALLBACK_VERSION = "v1.0";

/** "v3.2" → "v3.3". Anything unparseable falls back to v1.0. */
function bumpVersion(label?: string): string {
	const match = label?.match(/^v(\d+)\.(\d+)$/);
	if (!match) return FALLBACK_VERSION;
	return `v${match[1]}.${Number(match[2]) + 1}`;
}

/**
 * Resume — mock generator workspace (plan §7 phase 5, backlog item 3).
 * Client-side stage flow only: SCANNING → MATCHING → BUILDING → EXPORTING.
 * No real PDF/DOCX output yet — a run is labelled as a preview and the
 * vault stays empty until export is connected.
 *
 * Data is injected by `app/resume/page.tsx` from the content provider,
 * so this client island never imports `@/lib/data` (CMS seam).
 */
export function ResumeEngine({
	stages,
	status,
	vault,
}: {
	stages: ResumeStage[];
	status: StatusRow[];
	vault: ResumeVersion[];
}) {
	const STAGE_COUNT = stages.length;
	const [running, setRunning] = useState(false);
	const [stageIndex, setStageIndex] = useState(0);
	const [stageProgress, setStageProgress] = useState(0);
	const [log, setLog] = useState<WellRow[]>([]);
	const [ready, setReady] = useState(false);
	const timer = useRef<ReturnType<typeof setInterval> | null>(null);

	/** Next vault version = latest label with the minor bumped ("v3.2" → "v3.3"). */
	const nextVersion = bumpVersion(vault[0]?.label);

	useEffect(
		() => () => {
			if (timer.current) clearInterval(timer.current);
		},
		[],
	);

	function start() {
		if (running) return;
		if (timer.current) clearInterval(timer.current);
		setRunning(true);
		setReady(false);
		setStageIndex(0);
		setStageProgress(0);
		setLog([{ head: "//", cells: ["resume engine — generation started"] }]);

		let stage = 0;
		let progress = 0;

		timer.current = setInterval(() => {
			progress += 6 + Math.random() * 10;
			if (progress >= 100) {
				progress = 100;
				setStageProgress(100);
				setLog((prev) => [
					...prev,
					{
						head: stages[stage]?.key ?? "STAGE",
						cells: ["complete", "OK"],
					},
				]);

				stage += 1;
				if (stage >= STAGE_COUNT) {
					if (timer.current) clearInterval(timer.current);
					timer.current = null;
					setRunning(false);
					setReady(true);
					setLog((prev) => [
						...prev,
						{
							head: "//",
							cells: ["preview complete — export not connected yet"],
						},
					]);
					addToast({
						message: "Preview run complete — no file was produced",
						context: "Resume Engine",
						level: "ok",
					});
					return;
				}
				progress = 0;
				setStageIndex(stage);
				setStageProgress(0);
				return;
			}
			setStageProgress(progress);
		}, TICK_MS);
	}

	const currentStage = stages[Math.min(stageIndex, STAGE_COUNT - 1)];
	const overall =
		((stageIndex * 100 + (running || ready ? stageProgress : 0)) /
			Math.max(1, STAGE_COUNT * 100)) *
		100;

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Resume Engine" as="h1">
					Resume
				</DisplayTitle>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<Rise>
					<Panel
						eyebrow="Generator"
						title="Build Pipeline"
						marked
						actions={
							<button
								type="button"
								className="hud-icon-button !w-auto !aspect-auto px-[var(--space-2)] py-[var(--space-1)]"
								onClick={start}
								disabled={running || STAGE_COUNT === 0}
								aria-label="Generate resume"
							>
								<FileDown size={16} />
								<span className="ml-2 font-mono text-xs uppercase tracking-wider">
									{running ? "Generating…" : "Generate"}
								</span>
							</button>
						}
					>
						<ProgressStrip
							title={ready ? "Preview done" : (currentStage?.title ?? "Idle")}
							subtitle={
								ready
									? "Preview only — the export step is not connected yet"
									: (currentStage?.subtitle ?? "Awaiting a target role to scan")
							}
							progress={running || ready ? overall : 0}
							version={`${nextVersion}-preview`}
						/>
						<TerminalWell
							className="mt-[var(--space-3)]"
							heading="// resume engine — stage log"
							animated
							rows={log}
						/>
					</Panel>
				</Rise>

				<div className="grid content-start gap-[var(--space-4)]">
					{status.length > 0 ? (
						<Rise>
							<Panel eyebrow="Readout">
								<StatusTable rows={status} />
							</Panel>
						</Rise>
					) : null}
					<Rise>
						<Panel eyebrow="Vault" title="Versions">
							{vault.length > 0 ? (
								<StatusTable rows={vault} />
							) : (
								<p className="hud-meter-note">
									No versions published yet. The vault fills once the export
									step is connected.
								</p>
							)}
						</Panel>
					</Rise>
				</div>
			</div>
		</Workspace>
	);
}
