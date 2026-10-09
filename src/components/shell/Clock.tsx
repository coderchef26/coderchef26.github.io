"use client";

import { useEffect, useState } from "react";

/**
 * Hydration-safe clock island. Renders an em-dash on the server,
 * ticks once a minute on the client. The only stateful piece of
 * the status bar.
 */
export function Clock() {
	const [time, setTime] = useState<string | null>(null);

	useEffect(() => {
		const fmt = () =>
			new Date().toLocaleTimeString([], {
				hour: "numeric",
				minute: "2-digit",
			});
		setTime(fmt());
		const id = setInterval(() => setTime(fmt()), 30_000);
		return () => clearInterval(id);
	}, []);

	return (
		<time
			className="font-mono text-xs tracking-widest text-text-dim tabular-nums"
			suppressHydrationWarning
		>
			{time ?? "—:—"}
		</time>
	);
}
