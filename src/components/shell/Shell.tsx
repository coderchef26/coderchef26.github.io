import { StatusBar } from "./StatusBar";
import { Dock } from "./Dock";
import { Ambient } from "./Ambient";
import { PointerBus } from "./PointerBus";
import { ToastRegion } from "@/components/hud";

/**
 * CoderChef OS Shell - the one and only layout frame.
 * Server component. Plan 3.1/6.2.
 *
 * 100dvh grid: status bar / workspace surface / dock.
 * Chrome never reflows; only the surface changes.
 * No loader gate - content paints immediately.
 *
 * ToastRegion is a client island mounted once here so toasts are
 * always available regardless of which workspace is active.
 * The vt-reactor-ring div is triggered by the .vt-active class on
 * <html> during View Transitions (plan §5 1a).
 */
export function Shell({ children }: { children: React.ReactNode }) {
	return (
		<div className="os-shell os-boot">
			<PointerBus />
			<Ambient />
			{/* Reactor ripple accent — animated via CSS when .vt-active on <html> */}
			<div className="vt-reactor-ring" aria-hidden="true" />
			<header className="os-statusbar">
				<StatusBar />
			</header>
			<main id="surface" className="os-surface">
				{children}
			</main>
			<nav className="os-dock" aria-label="Primary">
				<Dock />
			</nav>
			<ToastRegion />
		</div>
	);
}
