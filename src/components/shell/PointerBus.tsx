"use client";

import { useEffect } from "react";

/**
 * One rAF owner for pointer-driven 4D effects (plan §5/§6).
 * Writes --tilt-x / --tilt-y (-1..1, viewport-center relative) onto <html>.
 * CSS consumes them (.ws-tilt) — zero React re-renders.
 * No-ops on touch devices and under reduced motion.
 */
export function PointerBus() {
	useEffect(() => {
		if (
			!window.matchMedia("(pointer: fine)").matches ||
			window.matchMedia("(prefers-reduced-motion: reduce)").matches
		) {
			return;
		}

		const root = document.documentElement;
		let raf = 0;
		let x = 0;
		let y = 0;

		const onMove = (e: PointerEvent) => {
			x = (e.clientX / window.innerWidth) * 2 - 1;
			y = (e.clientY / window.innerHeight) * 2 - 1;
			if (!raf) {
				raf = requestAnimationFrame(() => {
					root.style.setProperty("--tilt-x", x.toFixed(3));
					root.style.setProperty("--tilt-y", y.toFixed(3));
					raf = 0;
				});
			}
		};

		window.addEventListener("pointermove", onMove, { passive: true });
		return () => {
			window.removeEventListener("pointermove", onMove);
			if (raf) cancelAnimationFrame(raf);
		};
	}, []);

	return null;
}
