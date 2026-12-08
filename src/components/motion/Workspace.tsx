"use client";

import { motion, useReducedMotion } from "framer-motion";

/**
 * Workspace entrance — the "OS materializing" feel (plan §5).
 * Panels rise with 3D perspective, staggered 60ms, ease-hud.
 * transform/opacity only; collapses to a fade under reduced motion.
 *
 * Usage:
 *   <Workspace>
 *     <Rise><Panel .../></Rise>
 *     <Rise><Panel .../></Rise>
 *   </Workspace>
 */
const EASE_HUD = [0.22, 1, 0.36, 1] as const;

export function Workspace({
	children,
	className = "",
}: {
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<motion.div
			className={`ws-tilt ${className}`}
			initial="hidden"
			animate="show"
			variants={{
				hidden: {},
				show: { transition: { staggerChildren: 0.06 } },
			}}
			style={{ transformStyle: "preserve-3d" }}
		>
			{children}
		</motion.div>
	);
}

export function Rise({
	children,
	className = "",
}: {
	children: React.ReactNode;
	className?: string;
}) {
	const reduced = useReducedMotion();
	return (
		<motion.div
			className={className}
			variants={
				reduced
					? {
							hidden: { opacity: 0 },
							show: { opacity: 1, transition: { duration: 0.15 } },
						}
					: {
							hidden: { opacity: 0, y: 26, rotateX: 9, scale: 0.985 },
							show: {
								opacity: 1,
								y: 0,
								rotateX: 0,
								scale: 1,
								transition: { duration: 0.48, ease: EASE_HUD },
							},
						}
			}
			style={{ transformStyle: "preserve-3d", willChange: "transform" }}
		>
			{children}
		</motion.div>
	);
}
