"use client";

import { CornerDownLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { DisplayTitle, Panel, StatusTable } from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import {
	COMMAND_LIST,
	type ConsoleKnowledge,
	type ConsoleLine,
	complete,
	runCommand,
} from "@/lib/console/engine";

/** Scrollback cap — keeps DOM bounded no matter how long a session runs. */
const MAX_LINES = 200;
/** Pause so the "Switching to …" line is readable before the route swaps. */
const NAV_DELAY_MS = 380;
/** Chips shown in the side rail — one per discoverable verb. */
const QUICK = ["help", "whoami", "projects", "experience", "skills", "contact"];

type Row = ConsoleLine & { id: number; batch: number };

/**
 * Azmara — command console workspace (plan §4, ATLAS tile; Phase 8; renamed 31 Dec 2026).
 *
 * Replaces the legacy `/atlas` page (AtlasProvider + AzmaraEffects + a
 * speech-driven assistant answering from mock fixtures). This one is a
 * deterministic command line over the same provider data every other
 * workspace renders — see `src/lib/console/engine.ts`.
 *
 * Motion: each printed batch reveals with the terminal type-in stagger
 * (CSS `--row-i`, 40ms/row, transform/opacity only, off under reduced
 * motion). No rAF, no per-frame state.
 */
export function AzmaraConsole({ kb }: { kb: ConsoleKnowledge }) {
	const router = useRouter();
	const nextId = useRef(0);
	const batch = useRef(0);
	const logRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	const boot = useMemo<ConsoleLine[]>(
		() => [
			{ kind: "sys", text: "AZMARA CONSOLE · session open" },
			{
				kind: "out",
				head: "INDEX",
				text: `${kb.projects.length} projects · ${kb.experience.length} log entries · ${kb.skills.length} capabilities`,
			},
			{ kind: "sys", text: "type `help`, or ask a plain question" },
		],
		[kb],
	);

	const [rows, setRows] = useState<Row[]>(() =>
		boot.map((l) => ({ ...l, id: nextId.current++, batch: 0 })),
	);
	const [value, setValue] = useState("");
	const [history, setHistory] = useState<string[]>([]);
	const [cursor, setCursor] = useState<number | null>(null);
	const [runs, setRuns] = useState(0);

	useEffect(
		() => () => {
			if (navTimer.current) clearTimeout(navTimer.current);
		},
		[],
	);

	// Keep the newest output in view. One write per print, not per frame.
	// biome-ignore lint/correctness/useExhaustiveDependencies: rows is the trigger
	useEffect(() => {
		const el = logRef.current;
		if (el) el.scrollTop = el.scrollHeight;
	}, [rows]);

	function navigate(href: string) {
		const doc = document as Document & {
			startViewTransition?: (cb: () => void) => { finished: Promise<void> };
		};
		if (!doc.startViewTransition) {
			router.push(href);
			return;
		}
		// Same choreography as ViewTransitionLink (reactor ripple via .vt-active).
		document.documentElement.classList.add("vt-active");
		doc
			.startViewTransition(() => router.push(href))
			.finished.finally(() =>
				document.documentElement.classList.remove("vt-active"),
			);
	}

	function execute(raw: string) {
		const input = raw.trim();
		if (!input) return;
		const res = runCommand(input, kb);
		const b = ++batch.current;
		const printed: Row[] = [
			{ kind: "in", text: input, id: nextId.current++, batch: b },
			...res.lines.map((l) => ({ ...l, id: nextId.current++, batch: b })),
		];
		setRows((prev) =>
			(res.clear ? printed.slice(1) : [...prev, ...printed]).slice(-MAX_LINES),
		);
		setHistory((h) => (h[h.length - 1] === input ? h : [...h, input]));
		setCursor(null);
		setRuns((n) => n + 1);
		setValue("");
		if (res.navigate) {
			const href = res.navigate;
			if (navTimer.current) clearTimeout(navTimer.current);
			navTimer.current = setTimeout(() => navigate(href), NAV_DELAY_MS);
		}
	}

	function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
		if (e.key === "ArrowUp" && history.length > 0) {
			e.preventDefault();
			const i = cursor === null ? history.length - 1 : Math.max(0, cursor - 1);
			setCursor(i);
			setValue(history[i] ?? "");
		} else if (e.key === "ArrowDown" && cursor !== null) {
			e.preventDefault();
			const i = cursor + 1;
			if (i >= history.length) {
				setCursor(null);
				setValue("");
			} else {
				setCursor(i);
				setValue(history[i] ?? "");
			}
		} else if (e.key === "Tab" && value.length > 0 && !e.shiftKey) {
			// Only capture Tab when it does something — otherwise it must
			// still move focus (keyboard users rely on it).
			const done = complete(value, kb);
			if (done && done !== value) {
				e.preventDefault();
				setValue(done);
			}
		}
	}

	// Index of each row within its batch, for the reveal stagger.
	const withIndex = useMemo(() => {
		const seen = new Map<number, number>();
		return rows.map((r) => {
			const i = seen.get(r.batch) ?? 0;
			seen.set(r.batch, i + 1);
			return { row: r, i };
		});
	}, [rows]);

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Command Console" as="h1">
					Azmara
				</DisplayTitle>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<Rise>
					<Panel eyebrow="Session" title="Console" marked>
						{/* biome-ignore lint/a11y/useKeyWithClickEvents: convenience focus; the input is reachable by keyboard */}
						<div
							ref={logRef}
							className="hud-well azmara-log"
							role="log"
							aria-live="polite"
							aria-label="Console output"
							onClick={() => inputRef.current?.focus()}
						>
							{withIndex.map(({ row, i }) => (
								<div
									key={row.id}
									className="hud-well-row azmara-line"
									data-kind={row.kind}
									style={{ "--row-i": i } as React.CSSProperties}
								>
									{row.kind === "in" ? (
										<b aria-hidden="true">›</b>
									) : row.head ? (
										<b>{row.head}</b>
									) : null}
									{row.href ? (
										<a
											className="hud-link"
											href={row.href}
											target="_blank"
											rel="noreferrer"
										>
											{row.text}
										</a>
									) : (
										<span>{row.text}</span>
									)}
								</div>
							))}
						</div>

						<form
							className="azmara-prompt"
							onSubmit={(e) => {
								e.preventDefault();
								execute(value);
							}}
						>
							<span className="azmara-caret" aria-hidden="true">
								›
							</span>
							<input
								ref={inputRef}
								className="azmara-input"
								value={value}
								onChange={(e) => {
									setValue(e.target.value);
									setCursor(null);
								}}
								onKeyDown={onKeyDown}
								placeholder="type a command — try “projects”"
								aria-label="Console command"
								autoComplete="off"
								autoCapitalize="off"
								spellCheck={false}
								enterKeyHint="send"
								maxLength={120}
							/>
							<button
								type="submit"
								className="hud-icon-button !w-10 !h-10"
								aria-label="Run command"
								disabled={value.trim().length === 0}
							>
								<CornerDownLeft size={16} aria-hidden="true" />
							</button>
						</form>
					</Panel>
				</Rise>

				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel eyebrow="Shortcuts" title="Quick commands">
							<div className="azmara-chips">
								{QUICK.map((cmd) => (
									<button
										key={cmd}
										type="button"
										className="azmara-chip"
										onClick={() => execute(cmd)}
									>
										{cmd}
									</button>
								))}
							</div>
							<p className="hud-prose mt-[var(--space-3)]">
								<kbd>↑</kbd>/<kbd>↓</kbd> history · <kbd>Tab</kbd> completes
								commands, routes and project ids.
							</p>
						</Panel>
					</Rise>

					<Rise>
						<Panel eyebrow="Telemetry" title="Index">
							<StatusTable
								rows={[
									{ label: "Commands", values: [String(COMMAND_LIST.length)] },
									{ label: "Projects", values: [String(kb.projects.length)] },
									{ label: "Log", values: [String(kb.experience.length)] },
									{ label: "Skills", values: [String(kb.skills.length)] },
									{ label: "Routes", values: [String(kb.routes.length)] },
									{ label: "Run", values: [String(runs)] },
								]}
							/>
						</Panel>
					</Rise>
				</div>
			</div>
		</Workspace>
	);
}
