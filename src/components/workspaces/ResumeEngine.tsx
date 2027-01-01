import { FileDown } from "lucide-react";
import { DisplayTitle, Panel } from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import type { DownloadableVersion } from "@/lib/resume/catalogue";

/** "2027-01-01" -> "1 Jan 2027". */
function issued(date: string): string {
	const d = new Date(`${date}T00:00:00Z`);
	return Number.isNaN(d.getTime())
		? date
		: d.toLocaleDateString("en-NZ", {
				day: "numeric",
				month: "short",
				year: "numeric",
				timeZone: "UTC",
			});
}

/**
 * Resume — published versions as real PDF downloads, built on request from
 * the same database the site shows. Plain links: one click, no script.
 */
export function ResumeEngine({
	versions,
}: {
	versions: DownloadableVersion[];
}) {
	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Resume Engine" as="h1">
					Resume
				</DisplayTitle>
			</Rise>

			<Rise>
				<Panel eyebrow="Vault" title="Versions" marked={versions.length > 0}>
					{versions.length > 0 ? (
						<ul className="grid gap-[var(--space-3)]">
							{versions.map((v) => (
								<li
									key={v.slug}
									className="flex flex-wrap items-center justify-between gap-[var(--space-2)]"
								>
									<div>
										<p className="font-semibold">{v.label}</p>
										<p className="hud-meter-note">
											{v.description} · Issued {issued(v.issuedAt)}
										</p>
									</div>
									<a className="hud-button" href={v.href} download>
										<FileDown size={16} aria-hidden="true" /> Download PDF
									</a>
								</li>
							))}
						</ul>
					) : (
						<p className="hud-meter-note">No versions published yet.</p>
					)}
					<p className="hud-meter-note mt-[var(--space-3)]">
						Each PDF is built from the work history on this site, in a plain
						one-column layout that applicant tracking systems read cleanly.
					</p>
				</Panel>
			</Rise>
		</Workspace>
	);
}
