"use client";

import {
	BrainCircuit,
	ChevronLeft,
	ChevronRight,
	Cloud,
	Code2,
	Cpu,
	Database,
	Layers,
	type LucideIcon,
	PenTool,
	Server,
	ShieldCheck,
	X,
} from "lucide-react";
import {
	type PointerEvent,
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { Meter } from "@/components/hud";
import { describeEvidence, yrs } from "@/lib/content/skill-evidence";
import type { Skill, SkillDomain } from "@/lib/content/types";

/**
 * Skills console — the reel's Senate flow (design canvas "B", visual v2).
 *
 * Left: 3D coverflow of capability domains. Right: a dark rotary dial
 * (segmented ring + glass knob). Turning the dial (buttons, ← →, wheel,
 * horizontal drag) swings the coverflow one card; pressing the knob opens
 * the selected domain's skills in a panel.
 *
 * Motion is transform/opacity only (CSS transitions, see `.sf-*` in
 * hud.css) and collapses to instant under prefers-reduced-motion. All
 * data arrives as plain props from the server workspace.
 */

const ICONS: Record<string, LucideIcon> = {
	frontend: Code2,
	interface: PenTool,
	backend: Server,
	data: Database,
	cloud: Cloud,
	security: ShieldCheck,
	ai: BrainCircuit,
	architecture: Layers,
};

const CX = 240;
const R_IN = 112;
const R_OUT = 196;

function point(r: number, deg: number): string {
	const t = (deg * Math.PI) / 180;
	return `${(CX + Math.sin(t) * r).toFixed(1)} ${(CX - Math.cos(t) * r).toFixed(1)}`;
}

/** Annular sector from a0→a1 degrees (clockwise from 12 o'clock). */
function sector(a0: number, a1: number, r1: number, r2: number): string {
	return `M${point(r2, a0)} A${r2} ${r2} 0 0 1 ${point(r2, a1)} L${point(r1, a1)} A${r1} ${r1} 0 0 0 ${point(r1, a0)} Z`;
}

export function SkillsConsole({
	domains,
	skills,
}: {
	domains: SkillDomain[];
	skills: Skill[];
}) {
	const n = domains.length;
	const [sel, setSel] = useState(0);
	const [open, setOpen] = useState(false);
	const wheelLock = useRef(0);
	const drag = useRef<{ x: number; done: boolean } | null>(null);
	const closeRef = useRef<HTMLButtonElement>(null);
	const titleId = useId();

	const step = useCallback(
		(dir: 1 | -1) => setSel((s) => (s + dir + n) % n),
		[n],
	);

	// Escape closes the panel; focus moves to its close button when it opens.
	useEffect(() => {
		if (!open) return;
		closeRef.current?.focus();
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setOpen(false);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open]);

	if (n === 0) return null;

	const current = domains[sel];
	const members = skills.filter((s) => s.domain === current.id);
	const step360 = 360 / n;
	const half = n / 2;

	const onKeyDown = (e: React.KeyboardEvent) => {
		if (open) return;
		if (e.key === "ArrowLeft") {
			e.preventDefault();
			step(-1);
		} else if (e.key === "ArrowRight") {
			e.preventDefault();
			step(1);
		}
	};

	const onWheel = (e: React.WheelEvent) => {
		const now = Date.now();
		if (now - wheelLock.current < 280) return;
		const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
		if (Math.abs(delta) < 8) return;
		wheelLock.current = now;
		step(delta > 0 ? 1 : -1);
	};

	const onPointerDown = (e: PointerEvent) => {
		drag.current = { x: e.clientX, done: false };
	};
	const onPointerMove = (e: PointerEvent) => {
		const d = drag.current;
		if (!d || d.done) return;
		const dx = e.clientX - d.x;
		if (Math.abs(dx) > 36) {
			d.done = true;
			step(dx > 0 ? 1 : -1);
		}
	};
	const onPointerUp = () => {
		drag.current = null;
	};

	return (
		<section
			className="sf"
			aria-roledescription="carousel"
			aria-label="Capability domains"
			onKeyDown={onKeyDown}
		>
			<div className="sf-stage">
				{domains.map((d, i) => {
					let off = (i - sel + n) % n;
					if (off > half) off -= n;
					const Icon = ICONS[d.id] ?? Cpu;
					const visible = Math.abs(off) <= 3;
					return (
						<div
							key={d.id}
							className={`sf-card ${off === 0 ? "hud-marked" : ""}`}
							data-off={visible ? off : "hidden"}
							aria-hidden={off !== 0}
						>
							{off === 0 ? (
								<>
									<i className="hud-mark" data-pos="tl" aria-hidden="true" />
									<i className="hud-mark" data-pos="tr" aria-hidden="true" />
									<i className="hud-mark" data-pos="bl" aria-hidden="true" />
									<i className="hud-mark" data-pos="br" aria-hidden="true" />
								</>
							) : null}
							<Icon
								className="sf-card-icon"
								strokeWidth={1.4}
								aria-hidden="true"
							/>
							<span className="sf-card-label">{d.label}</span>
							<span className="sf-card-level">{yrs(d.years)}</span>
							<span
								className="hud-progress-track sf-card-bar"
								aria-hidden="true"
							>
								<span
									className="hud-progress-fill"
									style={{ width: `${d.weight}%` }}
								/>
							</span>
						</div>
					);
				})}
			</div>

			<div className="sf-dial-wrap">
				<div
					className="sf-dial"
					onWheel={onWheel}
					onPointerDown={onPointerDown}
					onPointerMove={onPointerMove}
					onPointerUp={onPointerUp}
					onPointerCancel={onPointerUp}
				>
					<svg viewBox="0 0 480 480" aria-hidden="true" className="sf-dial-svg">
						<defs>
							<radialGradient id={`${titleId}-disc`} cx="50%" cy="45%" r="60%">
								<stop
									offset="0%"
									style={{ stopColor: "var(--color-metal-strip-top)" }}
								/>
								<stop
									offset="100%"
									style={{ stopColor: "var(--color-metal-bottom)" }}
								/>
							</radialGradient>
							<radialGradient id={`${titleId}-knob`} cx="40%" cy="30%" r="75%">
								<stop
									offset="0%"
									style={{ stopColor: "var(--color-metal-stroke-hot)" }}
								/>
								<stop
									offset="50%"
									style={{ stopColor: "var(--color-metal-top)" }}
								/>
								<stop offset="100%" style={{ stopColor: "var(--color-bg)" }} />
							</radialGradient>
						</defs>
						<circle className="sf-dial-halo" cx={CX} cy={CX} r="236" />
						<circle
							className="sf-dial-disc"
							cx={CX}
							cy={CX}
							r="222"
							fill={`url(#${titleId}-disc)`}
						/>
						<g
							className="sf-dial-ring"
							style={{ transform: `rotate(${-sel * step360}deg)` }}
						>
							{domains.map((d, i) => (
								<g key={d.id}>
									<path
										className="sf-dial-sector"
										data-on={i === sel || undefined}
										d={sector(
											i * step360 - step360 * 0.45,
											i * step360 + step360 * 0.45,
											R_IN,
											R_OUT,
										)}
									/>
									<text
										className="sf-dial-text"
										data-on={i === sel || undefined}
										transform={`rotate(${i * step360} ${CX} ${CX})`}
										x={CX}
										y={CX - 154}
										textAnchor="middle"
									>
										{d.label.replace(" / ", "/")}
									</text>
								</g>
							))}
						</g>
						<path
							className="sf-dial-wedge"
							d={sector(-step360 / 2, step360 / 2, R_IN - 4, R_OUT + 8)}
						/>
						<circle className="sf-dial-well" cx={CX} cy={CX} r="96" />
						<circle
							cx={CX}
							cy={CX}
							r="78"
							fill={`url(#${titleId}-knob)`}
							className="sf-dial-knob"
						/>
					</svg>
					<button
						type="button"
						className="sf-dial-press"
						onClick={() => setOpen(true)}
						aria-label={`Open ${current.label} skills`}
						aria-haspopup="dialog"
					>
						<span className="sf-dial-press-key">Open</span>
						<span className="sf-dial-press-value">{yrs(current.years)}</span>
					</button>
				</div>
				<div className="sf-turn">
					<button
						type="button"
						className="hud-icon-button"
						onClick={() => step(-1)}
						aria-label="Previous domain"
					>
						<ChevronLeft aria-hidden="true" />
					</button>
					<button
						type="button"
						className="hud-icon-button"
						onClick={() => step(1)}
						aria-label="Next domain"
					>
						<ChevronRight aria-hidden="true" />
					</button>
				</div>
			</div>

			<div className="sf-caption" aria-live="polite">
				<p className="sf-caption-title">Skills queue</p>
				<ul className="sf-caption-list">
					{members.slice(0, 3).map((m) => (
						<li key={m.id}>{m.name}</li>
					))}
				</ul>
				<p className="sf-caption-meta">
					<span>{current.label}</span>
					<span>
						{yrs(current.years)} · {String(sel + 1).padStart(2, "0")} /{" "}
						{String(n).padStart(2, "0")}
					</span>
				</p>
			</div>

			{open ? (
				<div className="sf-scrim">
					<section
						className="hud-panel sf-open"
						role="dialog"
						aria-modal="true"
						aria-labelledby={`${titleId}-t`}
					>
						<header className="hud-panel-header">
							<div className="min-w-0">
								<p className="hud-eyebrow">Capability</p>
								<h2
									id={`${titleId}-t`}
									className="font-display text-lg uppercase tracking-wider text-text"
								>
									{current.label}
								</h2>
							</div>
							<button
								ref={closeRef}
								type="button"
								className="hud-icon-button"
								onClick={() => setOpen(false)}
								aria-label="Close"
							>
								<X aria-hidden="true" />
							</button>
						</header>
						<p className="font-ui text-sm text-text-dim">{current.summary}</p>
						<div className="grid gap-[var(--space-3)] mt-[var(--space-3)]">
							{members.map((m, i) => (
								<Meter
									key={m.id}
									label={m.name}
									value={m.weight}
									display={m.evidence.roles > 0 ? yrs(m.years) : "repo"}
									index={i}
									note={describeEvidence(m)}
								/>
							))}
						</div>
					</section>
				</div>
			) : null}
		</section>
	);
}
