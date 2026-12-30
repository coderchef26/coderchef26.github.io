"use client";

import { useEffect, useState } from "react";
import type { Repo } from "@/lib/content/types";
import {
	type DeployState,
	type DeployStatus,
	fetchDeployStatus,
} from "@/lib/github/status";

/** Readout dot colour per build state — all from tokens.css. */
const DOT_CLASS: Record<DeployState, string> = {
	passing: "bg-ok",
	failing: "bg-warn",
	pending: "bg-accent",
	unknown: "bg-text-dim",
};

/**
 * Live build readout for a single repo (dossier view).
 *
 * Same contract as the ProjectQueue readout: one fetch on mount via the
 * cached public GitHub client, abort on unmount, and render NOTHING on
 * any failure path — the UI never invents a status.
 */
export function BuildReadout({ repo }: { repo: Repo }) {
	const [status, setStatus] = useState<DeployStatus | null>(null);
	const { owner, name } = repo;

	useEffect(() => {
		const controller = new AbortController();
		let alive = true;
		fetchDeployStatus({ owner, name }, controller.signal).then((s) => {
			if (alive) setStatus(s);
		});
		return () => {
			alive = false;
			controller.abort();
		};
	}, [owner, name]);

	return (
		<p
			className="flex min-h-5 flex-wrap items-center gap-2 font-mono text-xs text-text-dim"
			aria-live="polite"
		>
			{status ? (
				<>
					<span
						className={`inline-block h-2 w-2 shrink-0 rounded-full ${DOT_CLASS[status.state]}`}
						aria-hidden="true"
					/>
					<span className="uppercase tracking-[0.18em] text-text">
						build {status.stateLabel}
					</span>
					<span>
						· {status.branch}
						{status.detail ? ` · ${status.detail}` : ""}
					</span>
				</>
			) : null}
		</p>
	);
}
