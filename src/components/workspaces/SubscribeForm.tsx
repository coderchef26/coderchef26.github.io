"use client";

import { Mail } from "lucide-react";
import { useState } from "react";
import { addToast } from "@/lib/toast";

/** Blog subscribe form — POSTs to /api/subscribe, no client-side Supabase. */
export function SubscribeForm() {
	const [email, setEmail] = useState("");
	const [sending, setSending] = useState(false);

	async function onSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (sending) return;
		setSending(true);
		try {
			const res = await fetch("/api/subscribe", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ email }),
			});
			const result = (await res.json()) as { ok: boolean; message: string };
			addToast({
				message: result.message,
				context: "Subscriptions",
				level: result.ok ? "ok" : "warn",
			});
			if (result.ok) setEmail("");
		} catch {
			addToast({
				message: "Couldn't reach the server — try again shortly.",
				context: "Subscriptions",
				level: "warn",
			});
		} finally {
			setSending(false);
		}
	}

	return (
		<form className="flex flex-wrap gap-[var(--space-2)]" onSubmit={onSubmit}>
			<label className="hud-field flex-1 min-w-[12rem]">
				<span className="hud-eyebrow">Email</span>
				<input
					required
					type="email"
					value={email}
					onChange={(e) => setEmail(e.target.value)}
					autoComplete="email"
					placeholder="you@example.com"
				/>
			</label>
			<button type="submit" className="hud-button self-end" disabled={sending}>
				<Mail size={16} aria-hidden="true" />{" "}
				{sending ? "Sending…" : "Subscribe"}
			</button>
		</form>
	);
}
