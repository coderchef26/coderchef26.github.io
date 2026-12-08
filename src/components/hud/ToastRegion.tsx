"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import {
	getToasts,
	getToastsServer,
	removeToast,
	subscribeToasts,
	type ToastItem,
} from "@/lib/toast";
import { Toast } from "./Toast";

/**
 * ToastRegion — fixed top-right stack (plan §5 1c).
 *
 * Subscribes to the toast store via useSyncExternalStore.
 * Toasts drop in from above, stack, auto-dismiss after their
 * `duration` (managed by the store). Manual dismiss plays the
 * exit animation before removal.
 *
 * Wire into Shell so it's always mounted.
 */
export function ToastRegion() {
	const toasts = useSyncExternalStore(
		subscribeToasts,
		getToasts,
		getToastsServer,
	);

	// Track ids currently in exit-animation phase.
	const [exiting, setExiting] = useState<Set<string>>(new Set());

	const dismiss = useCallback((id: string) => {
		setExiting((prev) => new Set(prev).add(id));
		// Wait for exit animation (220ms) then remove from store.
		setTimeout(() => {
			removeToast(id);
			setExiting((prev) => {
				const next = new Set(prev);
				next.delete(id);
				return next;
			});
		}, 240);
	}, []);

	if (toasts.length === 0) return null;

	return (
		<div
			className="fixed right-[var(--space-4)] top-[calc(var(--statusbar-h)+var(--space-3))] z-50 flex flex-col items-end gap-[var(--space-2)]"
			role="log"
			aria-label="Notifications"
			aria-live="polite"
			aria-atomic="false"
		>
			{toasts.map((toast: ToastItem) => (
				<Toast
					key={toast.id}
					context={toast.context}
					meta={toast.meta}
					exiting={exiting.has(toast.id)}
					onDismiss={() => dismiss(toast.id)}
				>
					{toast.message}
				</Toast>
			))}
		</div>
	);
}
