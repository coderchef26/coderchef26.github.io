"use client";

import { useState } from "react";
import { HEADLINE_MAX, SUMMARY_MAX } from "@/lib/resume/limits";

export interface TailorRole {
	id: string;
	title: string;
	org: string;
	dates: string;
	items: { id: string; text: string }[];
}

export interface TailorVersion {
	slug: string;
	label: string;
	headline: string;
	summary: string;
	/** Role ids the version picks, in display order. */
	roleIds: string[];
	/** Work items the version already leaves out. */
	droppedItems: string[];
}

/** Private: pick a version, untick roles and items, adjust the text, download. */
export function TailorForm({
	versions,
	roles,
}: {
	versions: TailorVersion[];
	roles: TailorRole[];
}) {
	const [slug, setSlug] = useState(versions[0]?.slug ?? "");
	const version = versions.find((v) => v.slug === slug);
	const [offRoles, setOffRoles] = useState<Set<string>>(new Set());
	const [offItems, setOffItems] = useState<Set<string>>(new Set());
	const [headline, setHeadline] = useState(version?.headline ?? "");
	const [summary, setSummary] = useState(version?.summary ?? "");
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");

	if (!version) return <p className="hud-meter-note">No published versions.</p>;

	const chooseVersion = (next: string) => {
		const v = versions.find((x) => x.slug === next);
		setSlug(next);
		setOffRoles(new Set());
		setOffItems(new Set());
		setHeadline(v?.headline ?? "");
		setSummary(v?.summary ?? "");
		setMessage("");
	};

	const toggle = (set: Set<string>, id: string) => {
		const next = new Set(set);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		return next;
	};

	async function download() {
		if (!version) return;
		setBusy(true);
		setMessage("");
		try {
			const res = await fetch("/resume/tailor/pdf", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					version: version.slug,
					excludeExperience: [...offRoles],
					excludeWorkItems: [...offItems],
					headline: headline === version.headline ? undefined : headline,
					summary: summary === version.summary ? undefined : summary,
				}),
			});
			if (!res.ok) {
				setMessage((await res.text()) || `Download failed (${res.status}).`);
				return;
			}
			const name =
				res.headers
					.get("Content-Disposition")
					?.match(/filename="([^"]+)"/)?.[1] ?? "resume.pdf";
			const url = URL.createObjectURL(await res.blob());
			const a = document.createElement("a");
			a.href = url;
			a.download = name;
			a.click();
			URL.revokeObjectURL(url);
			setMessage(`Downloaded ${name}.`);
		} catch {
			setMessage("Download failed. Check your connection and try again.");
		} finally {
			setBusy(false);
		}
	}

	const shown = roles.filter((r) => version.roleIds.includes(r.id));

	return (
		<div className="grid gap-[var(--space-3)]">
			<label className="hud-field">
				<span className="hud-eyebrow">Start from</span>
				<select value={slug} onChange={(e) => chooseVersion(e.target.value)}>
					{versions.map((v) => (
						<option key={v.slug} value={v.slug}>
							{v.label}
						</option>
					))}
				</select>
			</label>

			<label className="hud-field">
				<span className="hud-eyebrow">Headline</span>
				<input
					value={headline}
					maxLength={HEADLINE_MAX}
					onChange={(e) => setHeadline(e.target.value)}
				/>
			</label>

			<label className="hud-field">
				<span className="hud-eyebrow">Summary</span>
				<textarea
					value={summary}
					rows={5}
					maxLength={SUMMARY_MAX}
					onChange={(e) => setSummary(e.target.value)}
				/>
			</label>

			<fieldset className="grid gap-[var(--space-2)]">
				<legend className="hud-eyebrow">Roles and work items</legend>
				{shown.length === 0 ? (
					<p className="hud-meter-note">This version picks no roles yet.</p>
				) : null}
				{shown.map((r) => {
					const roleOn = !offRoles.has(r.id);
					return (
						<div key={r.id} className="grid gap-[var(--space-1)]">
							<label className="flex items-start gap-2">
								<input
									type="checkbox"
									checked={roleOn}
									onChange={() => setOffRoles((s) => toggle(s, r.id))}
								/>
								<span>
									<strong>{r.title}</strong>, {r.org}{" "}
									<span className="hud-meter-note">{r.dates}</span>
								</span>
							</label>
							{r.items
								.filter((i) => !version.droppedItems.includes(i.id))
								.map((i) => (
									<label key={i.id} className="ml-6 flex items-start gap-2">
										<input
											type="checkbox"
											disabled={!roleOn}
											checked={roleOn && !offItems.has(i.id)}
											onChange={() => setOffItems((s) => toggle(s, i.id))}
										/>
										<span className="text-sm">{i.text}</span>
									</label>
								))}
						</div>
					);
				})}
			</fieldset>

			<div className="flex flex-wrap items-center gap-[var(--space-2)]">
				<button
					type="button"
					className="hud-button"
					onClick={download}
					disabled={busy}
				>
					{busy ? "Building…" : "Download PDF"}
				</button>
				<p role="status" className="hud-meter-note">
					{message}
				</p>
			</div>
		</div>
	);
}
