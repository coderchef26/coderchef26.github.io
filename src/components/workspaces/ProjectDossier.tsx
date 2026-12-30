import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import {
	DisplayTitle,
	Panel,
	StatusTable,
	TerminalWell,
	type WellRow,
} from "@/components/hud";
import { ViewTransitionLink } from "@/components/motion/ViewTransitionLink";
import { Rise, Workspace } from "@/components/motion/Workspace";
import type { Project, StatusRow } from "@/lib/content/types";
import { signalRows } from "@/lib/github/stats-format";
import { BuildReadout } from "./BuildReadout";

/**
 * Project detail — "Mission Dossier" workspace (/projects/[slug]).
 *
 * Replaces the legacy client page that fetched a Prismic `page` by UID
 * and wrapped it in the old Atlas provider/effects tree. This view is a
 * pure server component over the content provider; the only client
 * islands are the live build readout and the transition links.
 *
 * Layout mirrors the other OS workspaces: brief on the left, telemetry
 * rail on the right, adjacent-mission navigation at the foot.
 */

function hostOf(href: string): string {
	try {
		return new URL(href).host.replace(/^www\./, "");
	} catch {
		return href;
	}
}

function pad(n: number): string {
	return String(n).padStart(2, "0");
}

export function ProjectDossier({
	project,
	index,
	total,
	prev,
	next,
}: {
	project: Project;
	/** Zero-based position in the archive. */
	index: number;
	total: number;
	prev: Project | null;
	next: Project | null;
}) {
	const logRows: WellRow[] = project.highlights.map((h, i) => ({
		head: `▸ ${pad(i + 1)}`,
		cells: [h],
	}));

	const telemetry: StatusRow[] = [
		{ label: "Mission", values: [`${pad(index + 1)} / ${pad(total)}`] },
		{ label: "Year", values: [project.year] },
		{ label: "Stack", values: [`${project.stack.length} modules`] },
		{
			label: "Source",
			values: [
				project.repo
					? `${project.repo.owner}/${project.repo.name}`
					: "Private / n.a.",
			],
		},
	];
	if (project.href) {
		telemetry.push({ label: "Uplink", values: [hostOf(project.href)] });
	}

	// Language share by bytes, top five, from GitHub's languages endpoint.
	const languages = project.stats?.languages ?? [];
	const totalBytes = languages.reduce((sum, l) => sum + l.bytes, 0);
	const languageRows: StatusRow[] = languages.slice(0, 5).map((l) => ({
		label: l.name,
		values: [`${Math.max(1, Math.round((l.bytes / totalBytes) * 100))}%`],
	}));

	return (
		<Workspace>
			<Rise>
				<ViewTransitionLink
					href="/projects"
					className="dossier-back"
					aria-label="Back to Mission Archive"
				>
					<ArrowLeft size={14} aria-hidden="true" />
					<span>Mission Archive</span>
				</ViewTransitionLink>
				<DisplayTitle
					eyebrow={`Mission ${pad(index + 1)} · ${project.year}`}
					as="h1"
				>
					{project.name}
				</DisplayTitle>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] [&>*]:min-w-0">
				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel eyebrow="Brief" title={project.caption} marked>
							{logRows.length > 0 ? (
								<TerminalWell
									heading="*MISSION LOG — KEY OUTCOMES"
									rows={logRows}
									animated
								/>
							) : (
								<p className="font-ui text-sm text-text-dim">
									No outcomes logged for this mission yet.
								</p>
							)}
						</Panel>
					</Rise>

					<Rise>
						<Panel eyebrow="Payload" title="Stack">
							<ul className="dossier-tags" aria-label="Technologies">
								{project.stack.map((s) => (
									<li key={s} className="dossier-tag">
										{s}
									</li>
								))}
							</ul>
						</Panel>
					</Rise>
				</div>

				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel
							eyebrow="Telemetry"
							title="Status"
							actions={
								project.href ? (
									<a
										href={project.href}
										target="_blank"
										rel="noreferrer"
										className="hud-icon-button"
										aria-label={`Open ${project.name} (external)`}
									>
										<ExternalLink size={16} aria-hidden="true" />
									</a>
								) : undefined
							}
						>
							<StatusTable rows={telemetry} />
							{project.repo ? (
								<div className="mt-[var(--space-3)]">
									<BuildReadout repo={project.repo} />
								</div>
							) : null}
						</Panel>
					</Rise>

					{project.stats ? (
						<Rise>
							<Panel eyebrow="Signals" title="Rating">
								<StatusTable
									caption="GitHub / npm"
									rows={signalRows(project.stats)}
								/>
								{languageRows.length > 0 ? (
									<StatusTable
										className="mt-[var(--space-3)]"
										caption="Languages"
										rows={languageRows}
									/>
								) : null}
								<p className="hud-meter-note mt-[var(--space-3)]">
									Live from GitHub and npm, refreshed hourly. No hand-set
									scores.
								</p>
							</Panel>
						</Rise>
					) : null}

					<Rise>
						<nav aria-label="Adjacent missions" className="dossier-adjacent">
							{prev ? (
								<ViewTransitionLink
									href={`/projects/${prev.slug}`}
									className="dossier-nav"
									data-dir="prev"
								>
									<span className="hud-eyebrow">
										<ArrowLeft size={12} aria-hidden="true" /> Previous
									</span>
									<span className="dossier-nav-name">{prev.name}</span>
								</ViewTransitionLink>
							) : (
								<span className="dossier-nav" data-empty>
									<span className="hud-eyebrow">Start of archive</span>
								</span>
							)}
							{next ? (
								<ViewTransitionLink
									href={`/projects/${next.slug}`}
									className="dossier-nav"
									data-dir="next"
								>
									<span className="hud-eyebrow">
										Next <ArrowRight size={12} aria-hidden="true" />
									</span>
									<span className="dossier-nav-name">{next.name}</span>
								</ViewTransitionLink>
							) : (
								<span className="dossier-nav" data-dir="next" data-empty>
									<span className="hud-eyebrow">End of archive</span>
								</span>
							)}
						</nav>
					</Rise>
				</div>
			</div>
		</Workspace>
	);
}
