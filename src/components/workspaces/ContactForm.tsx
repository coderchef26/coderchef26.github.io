"use client";

import { Send } from "lucide-react";
import { useEffect, useState } from "react";
import { ProgressStrip } from "@/components/hud";
import { addToast } from "@/lib/toast";

const STAGES = ["Encoding", "Routing", "Handshake", "Ready"] as const;

/**
 * Client-side mock transmit flow. No backend: when a public email exists
 * the finished message opens in the visitor's mail client; otherwise it is
 * copied to the clipboard.
 */
export function ContactForm({ email }: { email?: string }) {
	const [name, setName] = useState("");
	const [from, setFrom] = useState("");
	const [message, setMessage] = useState("");
	const [stage, setStage] = useState<number | null>(null);
	const sending = stage !== null && stage < STAGES.length;

	useEffect(() => {
		if (stage === null) return;
		if (stage < STAGES.length) {
			const t = setTimeout(() => setStage(stage + 1), 650);
			return () => clearTimeout(t);
		}
		const body = `${message}\n\n— ${name} <${from}>`;
		(async () => {
			if (email) {
				window.location.href = `mailto:${email}?subject=${encodeURIComponent(`Message from ${name}`)}&body=${encodeURIComponent(body)}`;
				addToast({
					message: "Message ready",
					context: "Mail client opened",
					level: "ok",
				});
			} else {
				try {
					await navigator.clipboard.writeText(body);
					addToast({
						message: "Copied to clipboard",
						context: "No public email configured",
						level: "info",
					});
				} catch {
					addToast({
						message: "Copy failed",
						context: "Select and copy manually",
						level: "warn",
					});
				}
			}
			setStage(null);
		})();
	}, [stage, email, message, name, from]);

	return (
		<form
			className="grid gap-[var(--space-3)]"
			onSubmit={(e) => {
				e.preventDefault();
				if (!sending) setStage(0);
			}}
		>
			<label className="hud-field">
				<span className="hud-eyebrow">Name</span>
				<input
					required
					value={name}
					onChange={(e) => setName(e.target.value)}
					autoComplete="name"
				/>
			</label>
			<label className="hud-field">
				<span className="hud-eyebrow">Reply address</span>
				<input
					required
					type="email"
					value={from}
					onChange={(e) => setFrom(e.target.value)}
					autoComplete="email"
				/>
			</label>
			<label className="hud-field">
				<span className="hud-eyebrow">Message</span>
				<textarea
					required
					rows={6}
					value={message}
					onChange={(e) => setMessage(e.target.value)}
				/>
			</label>
			<div>
				<button type="submit" className="hud-button" disabled={sending}>
					<Send size={16} aria-hidden="true" /> Transmit
				</button>
			</div>
			{sending ? (
				<ProgressStrip
					title={STAGES[stage]}
					subtitle="Comms uplink"
					progress={((stage + 1) / STAGES.length) * 100}
				/>
			) : null}
		</form>
	);
}
