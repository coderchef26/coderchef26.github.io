"use client";

import {
	ChevronLeft,
	ChevronRight,
	ExternalLink,
	FileText,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Panel } from "@/components/hud";
import { ViewTransitionLink } from "@/components/motion/ViewTransitionLink";
import type { Project } from "@/lib/content/types";
import { signalSummary } from "@/lib/github/stats-format";
import {
	type DeployState,
	type DeployStatus,
	fetchDeployStatus,
	repoKey,
} from "@/lib/github/status";
import { addToast } from "@/lib/toast";

/** Readout dot colour per build state — all from tokens.css. */
const DOT_CLASS: Record<DeployState, string> = {
	passing: "bg-ok",
	failing: "bg-warn",
	pending: "bg-accent",
	unknown: "bg-text-dim",
};

const TOAST_LEVEL: Record<DeployState, "ok" | "warn" | "info"> = {
	passing: "ok",
	failing: "warn",
	pending: "info",
	unknown: "info",
};

/**
 * Projects — 3D coverflow queue (plan §1.2/§4, screen C).
 * Swipe / drag / arrow keys / dots. transform+opacity only,
 * cards snap to center, side cards rotate away with depth.
 *
 * The focused card shows a LIVE build readout for projects that carry
 * `repo` metadata (public GitHub REST API, fetched on focus only).
 * Projects without a repo show nothing — no fake status.
 */
export function ProjectQueue({ projects }: { projects: Project[] }) {
	const [active, setActive] = useState(0);
	const [statuses, setStatuses] = useState<Record<string, DeployStatus>>({});
	const drag = useRef<{ x: number; t: number } | null>(null);

	const clampIndex = useCallback(
		(i: number) => Math.max(0, Math.min(projects.length - 1, i)),
		[projects.length],
	);

	const go = useCallback(
		(delta: number) => setActive((a) => clampIndex(a + delta)),
		[clampIndex],
	);

	const onPointerDown = (e: React.PointerEvent) => {
		drag.current = { x: e.clientX, t: Date.now() };
	};

	const onPointerUp = (e: React.PointerEvent) => {
		if (!drag.current) return;
		const dx = e.clientX - drag.current.x;
		const dt = Date.now() - drag.current.t;
		drag.current = null;
		// Inertia-ish: short fast flicks count, long slow drags need distance
		if (Math.abs(dx) > 60 || (Math.abs(dx) > 24 && dt < 180)) {
			go(dx < 0 ? 1 : -1);
		}
	};

	// Live build status for the focused project only (rate-limit friendly).
	const activeRepo = projects[active]?.repo;
	const activeOwner = activeRepo?.owner;
	const activeName = activeRepo?.name;

	useEffect(() => {
		if (!activeOwner || !activeName) return;
		const key = `${activeOwner}/${activeName}`;
		const controller = new AbortController();
		let alive = true;

		fetchDeployStatus(
			{ owner: activeOwner, name: activeName },
			controller.signal,
		).then((status) => {
			if (!alive || !status) return;
			setStatuses((prev) =>
				prev[key] === status ? prev : { ...prev, [key]: status },
			);
		});

		return () => {
			alive = false;
			controller.abort();
		};
	}, [activeOwner, activeName]);

	const notifyDeployStatus = useCallback(
		async (p: Project) => {
			if (!p.repo) {
				addToast({
					message: `${p.name} — opening external link`,
					context: "Navigation",
					level: "info",
				});
				return;
			}
			const key = repoKey(p.repo);
			const status = statuses[key] ?? (await fetchDeployStatus(p.repo));
			if (!status) {
				addToast({
					message: `${p.name} — build status unavailable`,
					context: key,
					level: "warn",
				});
				return;
			}
			addToast({
				message: `${p.name} — build ${status.stateLabel.toLowerCase()}`,
				context: `${key} @ ${status.branch}`,
				meta: status.detail || undefined,
				level: TOAST_LEVEL[status.state],
			});
		},
		[statuses],
	);

	const onKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "ArrowRight") {
			e.preventDefault();
			go(1);
		} else if (e.key === "ArrowLeft") {
			e.preventDefault();
			go(-1);
		}
	};

	return (
		<div>
			<section
				className="queue"
				aria-roledescription="carousel"
				aria-label="Projects"
				onPointerDown={onPointerDown}
				onPointerUp={onPointerUp}
				onKeyDown={onKeyDown}
			>
				{projects.map((p, i) => {
					const off = i - active;
					const pos = Math.abs(off) <= 2 ? String(off) : "hidden";
					const isActive = off === 0;
					const status = p.repo ? statuses[repoKey(p.repo)] : undefined;
					return (
						<article
							key={p.id}
							className="queue-card"
							data-off={pos}
							aria-hidden={!isActive}
							onClick={() => !isActive && setActive(i)}
						>
							<Panel
								eyebrow={`${p.year} · Mission`}
								title={p.name}
								marked={isActive}
								className="h-full"
								actions={
									isActive ? (
										<div className="flex items-center gap-[var(--space-2)]">
											<ViewTransitionLink
												href={`/projects/${p.slug}`}
												className="hud-icon-button !w-auto !aspect-auto px-[var(--space-2)] py-[var(--space-1)]"
												aria-label={`${p.name} — mission dossier`}
											>
												<FileText size={16} aria-hidden="true" />
											</ViewTransitionLink>
											{p.href ? (
												<a
													href={p.href}
													target="_blank"
													rel="noreferrer"
													className="hud-icon-button !w-auto !aspect-auto px-[var(--space-2)] py-[var(--space-1)]"
													aria-label={`Open ${p.name}`}
													onClick={() => notifyDeployStatus(p)}
												>
													<ExternalLink size={16} />
												</a>
											) : null}
										</div>
									) : undefined
								}
							>
								<p className="font-ui text-sm text-text-dim">{p.caption}</p>
								<ul className="mt-[var(--space-2)] grid gap-[var(--space-1)] font-mono text-xs text-text">
									{p.highlights.map((h) => (
										<li
											key={h}
											className="before:mr-2 before:text-accent before:content-['▸']"
										>
											{h}
										</li>
									))}
								</ul>
								<p className="mt-[var(--space-3)] font-mono text-xs text-accent">
									{p.stack.join(" · ")}
								</p>
								{p.stats ? (
									<p className="mt-[var(--space-2)] font-mono text-xs text-text-dim">
										{signalSummary(p.stats)}
									</p>
								) : null}
								{isActive && status ? (
									<p className="mt-[var(--space-2)] flex flex-wrap items-center gap-2 font-mono text-xs text-text-dim">
										<span
											className={`inline-block h-2 w-2 shrink-0 rounded-full ${DOT_CLASS[status.state]}`}
											aria-hidden="true"
										/>
										<span className="uppercase tracking-[0.18em] text-text">
											build {status.stateLabel}
										</span>
										{status.detail ? <span>· {status.detail}</span> : null}
									</p>
								) : null}
							</Panel>
						</article>
					);
				})}
			</section>

			<div className="flex items-center justify-center gap-[var(--space-3)]">
				<button
					type="button"
					className="hud-icon-button !w-11 !h-11"
					onClick={() => go(-1)}
					disabled={active === 0}
					aria-label="Previous project"
				>
					<ChevronLeft size={18} />
				</button>
				<div
					className="queue-dots !mt-0"
					role="tablist"
					aria-label="Select project"
				>
					{projects.map((p, i) => (
						<button
							key={p.id}
							type="button"
							role="tab"
							aria-selected={i === active}
							aria-label={p.name}
							className="queue-dot"
							data-active={i === active || undefined}
							onClick={() => setActive(i)}
						/>
					))}
				</div>
				<button
					type="button"
					className="hud-icon-button !w-11 !h-11"
					onClick={() => go(1)}
					disabled={active === projects.length - 1}
					aria-label="Next project"
				>
					<ChevronRight size={18} />
				</button>
			</div>
		</div>
	);
}
