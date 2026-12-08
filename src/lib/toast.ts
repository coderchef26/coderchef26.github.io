/**
 * Tiny toast store — no external dependencies.
 * Uses the useSyncExternalStore contract so any client component can
 * subscribe without prop-drilling.
 *
 * Usage:
 *   import { addToast } from "@/lib/toast";
 *   addToast({ message: "Deploy complete", context: "CI/CD", level: "ok" });
 *
 * Plan §5 1c — toast choreography.
 */

export type ToastLevel = "info" | "ok" | "warn";

export type ToastItem = {
	id: string;
	message: string;
	context?: string;
	meta?: string;
	level?: ToastLevel;
	/** Auto-dismiss after this many ms. Default 4000. */
	duration?: number;
};

type Listener = () => void;

let _toasts: ToastItem[] = [];
const _listeners = new Set<Listener>();

function _notify() {
	for (const l of _listeners) l();
}

/** Add a toast and schedule its removal. Returns the toast id. */
export function addToast(item: Omit<ToastItem, "id">): string {
	const id =
		typeof crypto !== "undefined" && crypto.randomUUID
			? crypto.randomUUID()
			: `t-${Date.now()}-${Math.random().toString(36).slice(2)}`;
	const duration = item.duration ?? 4000;
	const toast: ToastItem = { ...item, id, duration };
	_toasts = [..._toasts, toast];
	_notify();
	setTimeout(() => removeToast(id), duration);
	return id;
}

/** Immediately remove a toast by id. */
export function removeToast(id: string) {
	_toasts = _toasts.filter((t) => t.id !== id);
	_notify();
}

/** Subscribe to store changes (useSyncExternalStore first arg). */
export function subscribeToasts(listener: Listener) {
	_listeners.add(listener);
	return () => _listeners.delete(listener);
}

/** Snapshot of current toasts (useSyncExternalStore second arg). */
export function getToasts(): ToastItem[] {
	return _toasts;
}

/** Server snapshot — always empty (toasts are client-only). */
const EMPTY_TOASTS: ToastItem[] = [];

/** Must return a referentially stable value or React loops forever. */
export function getToastsServer(): ToastItem[] {
	return EMPTY_TOASTS;
}
