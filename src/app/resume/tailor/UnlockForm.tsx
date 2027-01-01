"use client";

import { useActionState } from "react";
import { type UnlockState, unlock } from "./actions";

export function UnlockForm() {
	const [state, action, pending] = useActionState<UnlockState, FormData>(
		unlock,
		{},
	);
	return (
		<form action={action} className="flex flex-wrap gap-[var(--space-2)]">
			<label className="hud-field flex-1 min-w-[12rem]">
				<span className="hud-eyebrow">Passphrase</span>
				<input
					type="password"
					name="passphrase"
					autoComplete="current-password"
					required
				/>
			</label>
			<button type="submit" className="hud-button self-end" disabled={pending}>
				{pending ? "Checking…" : "Unlock"}
			</button>
			{state.error ? (
				<p role="alert" className="hud-meter-note w-full">
					{state.error}
				</p>
			) : null}
		</form>
	);
}
