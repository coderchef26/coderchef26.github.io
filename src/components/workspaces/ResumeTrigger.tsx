"use client";

import { FileDown, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ProgressStrip } from "@/components/hud";

const STAGES = ["Scanning", "Matching", "Building", "Exporting"] as const;

/**
 * RESUME action. The engine popup is closed by default and only appears
 * after the visitor presses the button; it then walks the stages and
 * offers the full resume page.
 */
export function ResumeTrigger() {
	const [open, setOpen] = useState(false);
	const [stage, setStage] = useState(0);
	const closeRef = useRef<HTMLButtonElement>(null);
	const done = stage >= STAGES.length;

	// biome-ignore lint/correctness/useExhaustiveDependencies: `stage` re-arms this effect so it chains the next timeout after each advance; dropping it freezes the sequence after one step
	useEffect(() => {
		if (!open || done) return;
		const t = setTimeout(() => setStage((s) => s + 1), 900);
		return () => clearTimeout(t);
	}, [open, stage, done]);

	useEffect(() => {
		if (!open) return;
		closeRef.current?.focus();
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setOpen(false);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open]);

	return (
		<>
			<button
				type="button"
				className="hud-button"
				onClick={() => {
					setStage(0);
					setOpen(true);
				}}
			>
				<FileDown size={16} aria-hidden="true" /> Resume
			</button>
			{open
				? createPortal(
						<div
							role="dialog"
							aria-label="Resume engine"
							className="fixed right-4 bottom-24 z-50 w-[min(28rem,calc(100vw-2rem))]"
						>
							<div className="relative">
								<button
									ref={closeRef}
									type="button"
									onClick={() => setOpen(false)}
									aria-label="Dismiss resume engine"
									className="absolute top-2 right-2 z-10 text-text-dim hover:text-text"
								>
									<X size={16} aria-hidden="true" />
								</button>
								<ProgressStrip
									title={done ? "Ready" : STAGES[stage]}
									subtitle="Resume engine"
									progress={
										(Math.min(stage, STAGES.length) / STAGES.length) * 100
									}
									version={done ? "v1.0" : `${stage + 1}/${STAGES.length}`}
								/>
								{done ? (
									<Link
										href="/resume"
										className="hud-button mt-2 w-full justify-center"
									>
										Open resume
									</Link>
								) : null}
							</div>
						</div>,
						document.body,
					)
				: null}
		</>
	);
}
