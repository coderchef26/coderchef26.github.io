"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ViewTransitionLink } from "@/components/motion/ViewTransitionLink";
import {
	assignZones,
	cellsOf,
	edgeStart,
	hitZone,
	INTRO_END,
	introAt,
	orbitOf,
	orderBySide,
	placeNames,
	project,
	type Rect,
	specular,
	spreadAngles,
	surfaceOf,
	type Tilt,
	type View,
} from "@/lib/portrait/portrait-core";

/**
 * Portrait menu — the home page's way into every section.
 *
 * The owner's portrait is drawn as a grid of glossy blocks on a canvas; each
 * area of it is a section. Pointing at an area lifts it, lights it cyan and
 * streams some of its blocks to the section's name on the orbit around it.
 * The names are real links in a <nav>, server-rendered and always present;
 * the canvas is decorative. Touch: first tap lights an area, second opens it.
 * Spec: docs/superpowers/specs/2026-12-31-portrait-menu-design.md
 */

type Item = { href: string; label: string };

const PORTRAIT_SRC = "/portrait.png";
/** Fallback grid size when the image fails, for the portrait-sized keep-out. */
const FALLBACK_GRID = { cols: 56, rows: 80 };
const GAP = 16;
const LIFT = 10;
const ANCHOR_DEPTH = 12;
const STREAM_SHARE = 0.45;
const STAY_ON_STREAM_PX = 70;
const CYAN: [number, number, number] = [0, 212, 255];
/** Texture: each block's shade varies by up to this much (fixed per block). */
const GRAIN = 0.1;
/** Texture: shadow along each block's bottom edge, height share and strength. */
const BEVEL = { share: 0.2, alpha: 0.28 };
/** Layout keeps names clear of the portrait at every extreme of the tilt. */
const LAYOUT_TILTS: Tilt[] = [-1, 0, 1].flatMap((x) =>
	[-1, 0, 1].map((y) => ({ x, y })),
);
const AVOID_SELECTOR = ".home-strip";
/** How far names move from their areas towards even spacing (0..1), most first;
 * narrow screens ease it back before giving up the oval. */
const NAME_SPREADS = [0.6, 0.3, 0];
/** Portrait sizes to try, largest first, for the names to fit on the orbit. */
const RING_SCALES = [1, 0.9, 0.8, 0.7, 0.6];

interface Block {
	u: number;
	v: number;
	z: number;
	nx: number;
	ny: number;
	nz: number;
	zone: number;
	seed: number;
	rgb: [number, number, number];
	sx: number;
	sy: number;
	s: number;
	/** Settled (not streaming) screen position, for hit-testing. */
	hit: { x: number; y: number; zone: number };
	/** Intro start point on the screen edge. */
	ox: number;
	oy: number;
}

/** A block's colour with a fixed random shade, so neighbours read as separate tiles. */
function grainy(r: number, g: number, b: number): [number, number, number] {
	const k = 1 - GRAIN + Math.random() * GRAIN * 2;
	return [Math.min(255, r * k), Math.min(255, g * k), Math.min(255, b * k)];
}

interface Engine {
	active(): number;
	setActive(zone: number): void;
	destroy(): void;
}

interface EngineHooks {
	host: HTMLDivElement;
	canvas: HTMLCanvasElement;
	count: number;
	onReady(): void;
	onPlace(rects: Rect[]): void;
	onActive(zone: number): void;
	onNavigate(zone: number): void;
}

function startPortrait(h: EngineHooks): Engine {
	const { host, canvas, count } = h;
	const ctx = canvas.getContext("2d");
	let blocks: Block[] = [];
	let hits: Block["hit"][] = [];
	let centroids: { x: number; y: number }[] = [];
	let grid = { cols: 0, rows: 0 };
	let loaded = false;
	let failed = false;
	let W = 0;
	let H = 0;
	let view: View = { cx: 0, cy: 0, cell: 0 };
	let rects: Rect[] = [];
	let active = -1;
	let tilt: Tilt = { x: 0, y: 0 };
	let snap = true;
	/** Intro: blocks fly in from the screen edges, then the names show. */
	let intro = false;
	let introStart = -1;
	let introDone = false;
	let introTimer = 0;
	let raf = 0;
	let running = false;
	let visible = !document.hidden;
	let onScreen = true;
	let lastPointer = "mouse";
	const t0 = performance.now();
	const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
	let reduced = motion.matches;

	const anchorOf = (zone: number, t: Tilt) => {
		const c = centroids[zone];
		return project(
			c.x - grid.cols / 2,
			c.y - grid.rows / 2,
			ANCHOR_DEPTH,
			t,
			view,
		);
	};
	const centreOf = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

	function layout() {
		W = host.clientWidth;
		H = host.clientHeight;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.round(W * dpr);
		canvas.height = Math.round(H * dpr);
		ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
		const g = loaded ? grid : FALLBACK_GRID;
		const cell = Math.min((0.72 * H) / g.rows, (0.5 * W) / g.cols);
		view = { cx: W / 2, cy: H / 2, cell };
		if (!loaded && !failed) return;

		const names = Array.from(
			host.querySelectorAll<HTMLElement>(".portrait-name"),
		);
		const sizes = names.map((el) => ({
			w: el.offsetWidth,
			h: el.offsetHeight,
		}));
		const centre = { x: view.cx, y: view.cy };
		const keepOut: Rect[] = [];
		const avoid = document.querySelector(AVOID_SELECTOR);
		if (avoid) {
			const a = avoid.getBoundingClientRect();
			const b = host.getBoundingClientRect();
			const r = {
				x: a.left - b.left,
				y: a.top - b.top,
				w: a.width,
				h: a.height,
			};
			if (r.x < W && r.x + r.w > 0 && r.y < H && r.y + r.h > 0) keepOut.push(r);
		}

		// `ring`: false for the column fallback, which needs the areas' real
		// positions (it orders each column itself).
		const attempt = (scale: number, spread: number, ring = true) => {
			view = { ...view, cell: cell * scale };
			const out: Rect[] = [...keepOut];
			let anchors: { x: number; y: number }[];
			const solid: { x: number; y: number }[] = [];
			if (loaded) {
				// Each name leans towards its area but the oval spacing evens out.
				const areas = centroids.map((_, i) => {
					const p = anchorOf(i, { x: 0, y: 0 });
					return {
						angle: Math.atan2(p.y - centre.y, p.x - centre.x),
						// Real distance, so the column fallback still orders by area.
						dist: Math.hypot(p.x - centre.x, p.y - centre.y),
					};
				});
				const spreadOut = spreadAngles(
					areas.map((a) => a.angle),
					spread,
				);
				// Down each side, follow how high the areas sit (see orderBySide).
				anchors = (
					ring
						? orderBySide(
								spreadOut,
								areas.map((a) => ({
									x: a.dist * Math.cos(a.angle),
									y: a.dist * Math.sin(a.angle),
								})),
							)
						: spreadOut
				).map((t, i) => ({
					x: centre.x + areas[i].dist * Math.cos(t),
					y: centre.y + areas[i].dist * Math.sin(t),
				}));
				for (const t of LAYOUT_TILTS)
					for (const b of blocks) solid.push(project(b.u, b.v, b.z, t, view));
			} else {
				// No image: an empty portrait-sized block stands in for the portrait,
				// so the names still form the ring, in nav order clockwise from the top.
				const pw = g.cols * view.cell;
				const ph = g.rows * view.cell;
				const step = Math.max(4, view.cell * 2);
				for (let y = -ph / 2; y <= ph / 2; y += step)
					for (let x = -pw / 2; x <= pw / 2; x += step)
						solid.push({ x: centre.x + x, y: centre.y + y });
				anchors = names.map((_, i) => {
					const t = (i / names.length) * Math.PI * 2 - Math.PI / 2;
					return {
						x: centre.x + (pw / 2) * Math.cos(t),
						y: centre.y + (ph / 2) * Math.sin(t),
					};
				});
			}
			const placed = placeNames({
				centre,
				anchors,
				sizes,
				solid,
				bounds: { w: W, h: H },
				gap: GAP,
				keepOut: out,
			});
			return { placed, ring: orbitOf(centre, placed) };
		};
		// Largest portrait first, then the most even spacing that still lets
		// the names fit on the oval; if nothing does, full size with columns.
		let best = null as ReturnType<typeof attempt> | null;
		search: for (const scale of RING_SCALES)
			for (const spread of NAME_SPREADS) {
				const tried = attempt(scale, spread);
				if (tried.ring) {
					best = tried;
					break search;
				}
			}
		best ??= attempt(1, 0, false);
		rects = best.placed;
		snap = true;
		h.onPlace(rects);
	}

	function frame(now: number) {
		raf = 0;
		if (!ctx || !loaded) return;
		const t = (now - t0) / 1000;
		if (intro && introStart < 0) introStart = t;
		ctx.clearRect(0, 0, W, H);

		const tl = reduced ? { x: 0, y: 0 } : tilt;
		const ease = reduced || snap ? 1 : 0.11;
		const target =
			active >= 0 && rects[active] ? centreOf(rects[active]) : null;
		const draw: { depth: number; b: Block; rgb: number[]; alpha: number }[] =
			[];
		for (const b of blocks) {
			const lifted = active >= 0 && b.zone === active;
			const q = project(b.u, b.v, b.z + (lifted ? LIFT : 0), tl, view);
			b.hit.x = q.x;
			b.hit.y = q.y;
			let tx = q.x;
			let ty = q.y;
			let ts = view.cell * q.scale * 0.86;
			let rgb: number[] = b.rgb;
			let alpha = 1;
			if (lifted && target && !reduced && b.seed < STREAM_SHARE) {
				const k = (t * 0.6 + b.seed * 3) % 1;
				tx += (target.x - tx) * k;
				ty += (target.y - ty) * k;
				ts *= 1 - 0.6 * k;
				rgb = CYAN;
				alpha = 1 - 0.6 * k;
			} else if (lifted) {
				rgb = b.rgb.map((c, i) => c * 0.55 + CYAN[i] * 0.45);
			} else if (active >= 0) {
				alpha = 0.45;
			}
			if (!reduced) {
				tx += Math.sin(t * 0.9 + b.seed * 6.28) * 0.6;
				ty += Math.cos(t * 0.7 + b.seed * 6.28) * 0.6;
			}
			if (intro) {
				const k = introAt(t - introStart, b.seed);
				b.sx = b.ox + (tx - b.ox) * k;
				b.sy = b.oy + (ty - b.oy) * k;
				b.s = ts;
			} else {
				b.sx += (tx - b.sx) * ease;
				b.sy += (ty - b.sy) * ease;
				b.s += (ts - b.s) * ease;
			}
			draw.push({ depth: q.depth, b, rgb, alpha });
		}
		snap = false;
		if (intro && t - introStart >= INTRO_END) finishIntro();
		draw.sort((p, q) => p.depth - q.depth);

		for (const { b, rgb, alpha } of draw) {
			const x0 = b.sx - b.s / 2;
			const y0 = b.sy - b.s / 2;
			ctx.globalAlpha = alpha;
			ctx.fillStyle = `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`;
			ctx.fillRect(x0, y0, b.s, b.s);
			if (b.s < 2) continue;
			ctx.fillStyle = "#000";
			ctx.globalAlpha = alpha * BEVEL.alpha;
			ctx.fillRect(x0, y0 + b.s * (1 - BEVEL.share), b.s, b.s * BEVEL.share);
			const spec = specular(b, tl);
			ctx.fillStyle = "#fff";
			ctx.globalAlpha = alpha * (0.1 + 0.55 * spec);
			ctx.fillRect(x0, y0, b.s, b.s * 0.22);
			if (spec > 0.02) {
				ctx.globalAlpha = alpha * 0.35 * spec;
				ctx.fillRect(x0, y0, b.s, b.s);
			}
		}
		ctx.globalAlpha = 1;
		if (running) raf = requestAnimationFrame(frame);
	}

	/** Run the loop only when it shows; with reduced motion, redraw on change. */
	function update() {
		const should = loaded && !reduced && visible && onScreen;
		if (should && !running) {
			running = true;
			if (!raf) raf = requestAnimationFrame(frame);
		} else if (!should && running) {
			running = false;
			if (raf) cancelAnimationFrame(raf);
			raf = 0;
		}
	}
	function redraw() {
		if (!running && loaded && !raf) raf = requestAnimationFrame(frame);
	}

	function finishIntro() {
		intro = false;
		if (introDone) return;
		introDone = true;
		window.clearTimeout(introTimer);
		h.onReady();
	}

	function setActive(zone: number) {
		if (zone === active) return;
		active = zone;
		// A click on the canvas opens the lit area, so show that it's clickable.
		canvas.style.cursor = zone >= 0 ? "pointer" : "";
		h.onActive(zone);
		redraw();
	}

	function local(e: PointerEvent | MouseEvent) {
		const r = host.getBoundingClientRect();
		return { x: e.clientX - r.left, y: e.clientY - r.top };
	}
	function zoneAt(p: { x: number; y: number }) {
		if (!loaded) return -1;
		return hitZone(hits, p.x, p.y, 2 * view.cell);
	}
	/** Near the stream from the active area to its name: keep it lit. */
	function onStream(p: { x: number; y: number }) {
		if (active < 0 || !rects[active]) return false;
		const a = anchorOf(active, reduced ? { x: 0, y: 0 } : tilt);
		const b = centreOf(rects[active]);
		const vx = b.x - a.x;
		const vy = b.y - a.y;
		const len2 = vx * vx + vy * vy || 1;
		const k = Math.max(
			0,
			Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2),
		);
		return (
			Math.hypot(p.x - (a.x + vx * k), p.y - (a.y + vy * k)) < STAY_ON_STREAM_PX
		);
	}

	const onWindowMove = (e: PointerEvent) => {
		if (e.pointerType !== "mouse") return;
		if (!reduced) {
			tilt = {
				x: (e.clientX / window.innerWidth) * 2 - 1,
				y: (e.clientY / window.innerHeight) * 2 - 1,
			};
		}
		const target = e.target as Element | null;
		if (!host.contains(target) || target?.closest(".portrait-name")) return;
		const p = local(e);
		let z = zoneAt(p);
		if (z < 0 && onStream(p)) z = active;
		setActive(z);
	};
	const onHostLeave = (e: PointerEvent) => {
		if (e.pointerType === "mouse") setActive(-1);
	};
	const onCanvasDown = (e: PointerEvent) => {
		lastPointer = e.pointerType;
	};
	const onCanvasClick = (e: MouseEvent) => {
		const z = zoneAt(local(e));
		if (lastPointer === "mouse") {
			if (active >= 0) h.onNavigate(active);
			return;
		}
		if (z >= 0 && z === active) h.onNavigate(z);
		else setActive(z);
	};
	const onVisibility = () => {
		visible = !document.hidden;
		update();
	};
	const onMotion = () => {
		reduced = motion.matches;
		if (reduced) tilt = { x: 0, y: 0 };
		update();
		redraw();
	};

	window.addEventListener("pointermove", onWindowMove);
	host.addEventListener("pointerleave", onHostLeave);
	canvas.addEventListener("pointerdown", onCanvasDown);
	canvas.addEventListener("click", onCanvasClick);
	document.addEventListener("visibilitychange", onVisibility);
	motion.addEventListener("change", onMotion);
	const io = new IntersectionObserver(([entry]) => {
		onScreen = entry.isIntersecting;
		update();
	});
	io.observe(canvas);
	const ro = new ResizeObserver(() => {
		layout();
		redraw();
	});
	ro.observe(host);

	const fail = () => {
		failed = true;
		layout();
		h.onReady();
	};
	const img = new Image();
	img.decoding = "async";
	img.onload = () => {
		const off = document.createElement("canvas");
		off.width = img.naturalWidth;
		off.height = img.naturalHeight;
		const octx = off.getContext("2d", { willReadFrequently: true });
		if (!octx) {
			fail();
			return;
		}
		octx.drawImage(img, 0, 0);
		const { data } = octx.getImageData(0, 0, off.width, off.height);
		grid = { cols: off.width, rows: off.height };
		const cells = cellsOf(data, grid.cols, grid.rows);
		const zones = assignZones(cells, count);
		centroids = zones.centroids;
		blocks = cells.map((c, i) => {
			const s = surfaceOf(c, grid.cols, grid.rows);
			const zone = zones.zoneOf[i];
			return {
				u: c.x - grid.cols / 2,
				v: c.y - grid.rows / 2,
				...s,
				zone,
				seed: Math.random(),
				rgb: grainy(c.r, c.g, c.b),
				sx: 0,
				sy: 0,
				s: 0,
				hit: { x: 0, y: 0, zone },
				ox: 0,
				oy: 0,
			};
		});
		hits = blocks.map((b) => b.hit);
		loaded = true;
		layout();
		if (!reduced && visible && onScreen) {
			// Fly in from every edge of the screen, then show the names.
			const r = host.getBoundingClientRect();
			const screen = {
				x: -r.left,
				y: -r.top,
				w: window.innerWidth,
				h: window.innerHeight,
			};
			for (const b of blocks) {
				const p = edgeStart(Math.random(), Math.random(), screen);
				b.ox = p.x;
				b.oy = p.y;
			}
			intro = true;
			// If the loop is held up (hidden tab), the names still show.
			introTimer = window.setTimeout(finishIntro, INTRO_END * 1000 + 800);
		} else {
			finishIntro();
		}
		update();
		redraw();
	};
	img.onerror = fail;
	img.src = PORTRAIT_SRC;

	return {
		active: () => active,
		setActive,
		destroy() {
			running = false;
			if (raf) cancelAnimationFrame(raf);
			window.clearTimeout(introTimer);
			img.onload = null;
			img.onerror = null;
			window.removeEventListener("pointermove", onWindowMove);
			host.removeEventListener("pointerleave", onHostLeave);
			canvas.removeEventListener("pointerdown", onCanvasDown);
			canvas.removeEventListener("click", onCanvasClick);
			document.removeEventListener("visibilitychange", onVisibility);
			motion.removeEventListener("change", onMotion);
			io.disconnect();
			ro.disconnect();
		},
	};
}

export function PortraitMenu({ items }: { items: Item[] }) {
	const router = useRouter();
	const hostRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const engine = useRef<Engine | null>(null);
	const press = useRef<{ type: string; wasActive: boolean }>({
		type: "mouse",
		wasActive: false,
	});
	const [ready, setReady] = useState(false);
	const [rects, setRects] = useState<Rect[] | null>(null);
	const [active, setActive] = useState(-1);
	const hrefs = items.map((i) => i.href).join("|");

	useEffect(() => {
		const host = hostRef.current;
		const canvas = canvasRef.current;
		if (!host || !canvas) return;
		const list = hrefs.split("|");
		engine.current = startPortrait({
			host,
			canvas,
			count: list.length,
			onReady: () => setReady(true),
			onPlace: (r) => setRects(r),
			onActive: (z) => setActive(z),
			onNavigate: (z) => {
				if (list[z]) router.push(list[z]);
			},
		});
		return () => {
			engine.current?.destroy();
			engine.current = null;
		};
	}, [hrefs, router]);

	return (
		<div
			ref={hostRef}
			className="portrait-menu"
			data-ready={ready || undefined}
			data-placed={rects ? "" : undefined}
		>
			{/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas without tabindex is not focusable; it is decorative, the names are the menu */}
			<canvas ref={canvasRef} className="portrait-canvas" aria-hidden="true" />
			<nav aria-label="Workspaces" className="portrait-names">
				{items.map(({ href, label }, i) => (
					<ViewTransitionLink
						key={href}
						href={href}
						className="portrait-name"
						data-active={active === i || undefined}
						style={
							rects?.[i] ? { left: rects[i].x, top: rects[i].y } : undefined
						}
						onPointerEnter={(e) => {
							if (e.pointerType === "mouse") engine.current?.setActive(i);
						}}
						onPointerLeave={(e) => {
							if (e.pointerType === "mouse") engine.current?.setActive(-1);
						}}
						onPointerDown={(e) => {
							press.current = {
								type: e.pointerType,
								wasActive: engine.current?.active() === i,
							};
						}}
						onFocus={() => engine.current?.setActive(i)}
						onBlur={() => engine.current?.setActive(-1)}
						onClick={(e) => {
							// Touch: the first tap only lights the area. Keyboard (detail 0)
							// and mouse follow the link at once.
							const { type, wasActive } = press.current;
							press.current = { type: "mouse", wasActive: false };
							if (e.detail !== 0 && type !== "mouse" && !wasActive) {
								e.preventDefault();
								engine.current?.setActive(i);
							}
						}}
					>
						{label}
					</ViewTransitionLink>
				))}
			</nav>
			<noscript>
				<style>{".portrait-names{opacity:1}"}</style>
			</noscript>
		</div>
	);
}
