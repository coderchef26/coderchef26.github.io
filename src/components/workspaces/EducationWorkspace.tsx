import {
	DisplayTitle,
	Ledger,
	type LedgerRecord,
	Panel,
	StatusTable,
	TerminalWell,
} from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { getEducation } from "@/lib/content/provider";
import type { EducationRecord } from "@/lib/content/types";

/**
 * Education — "Training Log" workspace (plan §4, EDUCATION tile).
 *
 * Replaces the legacy Prismic slice page, which rendered placeholder
 * mock rows including a third-party trademarked institution name — not
 * shippable under the branding rule.
 *
 * Data comes through `@/lib/content/provider` per the seam rule. The
 * backing file ships empty by design (credentials are not invented), so
 * the empty state is the primary state here, not an afterthought — it's
 * built to read as an instrument awaiting input rather than a failure.
 */

const KIND_TAG: Record<EducationRecord["kind"], string> = {
	degree: "Degree",
	diploma: "Diploma",
	certificate: "Cert",
	course: "Course",
};

function toLedgerRecord(r: EducationRecord): LedgerRecord {
	const inProgress = !r.endYear;
	return {
		id: r.id,
		marker: inProgress ? `${r.startYear}—` : `${r.startYear}–${r.endYear}`,
		title: r.credential,
		subtitle: r.institution,
		tag: inProgress ? "Active" : KIND_TAG[r.kind],
		meta: [r.field, r.location].filter(Boolean).join(" · ") || undefined,
		bullets: r.notes,
		active: inProgress,
	};
}

function summarise(records: EducationRecord[]) {
	const awarded = records.filter((r) => r.endYear);
	const inProgress = records.length - awarded.length;
	const years = records.flatMap((r) => [r.startYear, r.endYear ?? r.startYear]);
	const span = years.length
		? `${years.reduce((a, b) => (a < b ? a : b))}–${years.reduce((a, b) => (a > b ? a : b))}`
		: "—";

	const byKind = records.reduce<Record<string, number>>((acc, r) => {
		acc[KIND_TAG[r.kind]] = (acc[KIND_TAG[r.kind]] ?? 0) + 1;
		return acc;
	}, {});

	return { awarded: awarded.length, inProgress, span, byKind };
}

export async function EducationWorkspace() {
	const records = await getEducation();
	const hasRecords = records.length > 0;
	const { awarded, inProgress, span, byKind } = summarise(records);

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Training Log" as="h1">
					Education
				</DisplayTitle>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel eyebrow="Ledger" title="Qualifications" marked={hasRecords}>
							{hasRecords ? (
								<Ledger records={records.map(toLedgerRecord)} />
							) : (
								<TerminalWell
									heading="// education/ — record store"
									animated
									rows={[
										{ head: "SCAN", cells: ["record store", "0 entries"] },
										{
											head: "STAT",
											cells: ["awaiting input", "NO RECORDS ON FILE"],
										},
										{
											head: "NOTE",
											cells: [
												"credentials are not generated",
												"src/lib/data/education.ts",
											],
										},
									]}
								/>
							)}
						</Panel>
					</Rise>

					{!hasRecords ? (
						<Rise>
							<Panel eyebrow="Meanwhile">
								<p className="hud-prose">
									The verifiable record of what I&apos;ve built and where
									I&apos;ve worked lives in the{" "}
									<a className="hud-link" href="/experience">
										experience terminal
									</a>{" "}
									and the{" "}
									<a className="hud-link" href="/projects">
										project queue
									</a>
									. The capability breakdown is in the{" "}
									<a className="hud-link" href="/skills">
										capability matrix
									</a>
									.
								</p>
							</Panel>
						</Rise>
					) : null}
				</div>

				<div className="grid content-start gap-[var(--space-4)]">
					<Rise>
						<Panel eyebrow="Readout">
							<StatusTable
								caption="Ledger index"
								rows={[
									{ label: "Records", values: [String(records.length)] },
									{ label: "Awarded", values: [String(awarded)] },
									{ label: "In progress", values: [String(inProgress)] },
									{ label: "Span", values: [span] },
								]}
							/>
							{hasRecords ? (
								<StatusTable
									className="mt-[var(--space-3)]"
									caption="By type"
									rows={Object.entries(byKind).map(([label, count]) => ({
										label,
										values: [String(count)],
									}))}
								/>
							) : (
								<p className="hud-meter-note mt-[var(--space-3)]">
									Store is empty. Populate{" "}
									<code>src/lib/data/education.ts</code> and this panel fills
									itself — no component changes needed.
								</p>
							)}
						</Panel>
					</Rise>
				</div>
			</div>
		</Workspace>
	);
}
