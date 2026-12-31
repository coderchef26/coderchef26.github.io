/**
 * Portrait menu — pure logic (no DOM).
 *
 * The home page draws the owner's portrait as a grid of blocks; each area of
 * the portrait is a menu section. This module turns a small RGB grid into a
 * cut-out, splits it into areas, and does the geometry the canvas needs.
 * Spec: docs/superpowers/specs/2026-12-31-portrait-menu-design.md
 */

export interface CutOutOptions {
	/** Background-like: brighter than `val` and greyer than `sat` (HSV). */
	sat: number;
	val: number;
	/** Strong background (walls, ceiling light, noticeboard): never protected. */
	strongSat: number;
	strongVal: number;
	/** Face oval, as fractions of cols/rows, where soft background-like cells stay. */
	oval: { cx: number; cy: number; rx: number; ry: number };
}

export const CUT_OUT_DEFAULTS: CutOutOptions = {
	sat: 0.22,
	val: 0.55,
	strongSat: 0.18,
	strongVal: 0.8,
	oval: { cx: 0.59, cy: 0.34, rx: 0.29, ry: 0.32 },
};

function hsv(r: number, g: number, b: number): { sat: number; val: number } {
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	return { val: max / 255, sat: max === 0 ? 0 : (max - min) / max };
}

/**
 * Cut the subject out of a small RGB grid (row-major, 3 bytes per cell).
 * Returns RGBA: alpha 255 for the subject, 0 (and black) for background.
 */
export function cutOut(
	rgb: Uint8Array | Uint8ClampedArray,
	cols: number,
	rows: number,
	opts: CutOutOptions = CUT_OUT_DEFAULTS,
): Uint8ClampedArray {
	const n = cols * rows;
	const soft = new Uint8Array(n);
	const strong = new Uint8Array(n);
	for (let i = 0; i < n; i++) {
		const { sat, val } = hsv(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
		soft[i] = val > opts.val && sat < opts.sat ? 1 : 0;
		strong[i] = val > opts.strongVal && sat < opts.strongSat ? 1 : 0;
	}

	// Flood from every edge cell through background-like cells only, so bright
	// spots enclosed by the subject are never reached.
	const bg = new Uint8Array(n);
	const stack: number[] = [];
	for (let x = 0; x < cols; x++) stack.push(x, (rows - 1) * cols + x);
	for (let y = 0; y < rows; y++) stack.push(y * cols, y * cols + cols - 1);
	while (stack.length) {
		const i = stack.pop() as number;
		if (bg[i] || !soft[i]) continue;
		bg[i] = 1;
		const x = i % cols;
		const y = (i - x) / cols;
		if (x > 0) stack.push(i - 1);
		if (x < cols - 1) stack.push(i + 1);
		if (y > 0) stack.push(i - cols);
		if (y < rows - 1) stack.push(i + cols);
	}

	// Window light can wash skin out to background-like; inside the face oval
	// only strong background stays removed.
	const { cx, cy, rx, ry } = opts.oval;
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < cols; x++) {
			const i = y * cols + x;
			const dx = (x - cx * cols) / (rx * cols);
			const dy = (y - cy * rows) / (ry * rows);
			if (bg[i] && !strong[i] && dx * dx + dy * dy <= 1) bg[i] = 0;
		}

	// Keep only the largest 4-connected subject shape.
	const seen = new Uint8Array(n);
	let best: number[] = [];
	for (let start = 0; start < n; start++) {
		if (bg[start] || seen[start]) continue;
		const shape: number[] = [];
		const queue = [start];
		seen[start] = 1;
		while (queue.length) {
			const i = queue.pop() as number;
			shape.push(i);
			const x = i % cols;
			const y = (i - x) / cols;
			for (const j of [
				x > 0 ? i - 1 : -1,
				x < cols - 1 ? i + 1 : -1,
				y > 0 ? i - cols : -1,
				y < rows - 1 ? i + cols : -1,
			]) {
				if (j >= 0 && !bg[j] && !seen[j]) {
					seen[j] = 1;
					queue.push(j);
				}
			}
		}
		if (shape.length > best.length) best = shape;
	}

	const out = new Uint8ClampedArray(n * 4);
	for (const i of best) {
		out[i * 4] = rgb[i * 3];
		out[i * 4 + 1] = rgb[i * 3 + 1];
		out[i * 4 + 2] = rgb[i * 3 + 2];
		out[i * 4 + 3] = 255;
	}
	return out;
}

/** One solid cell of the portrait grid. */
export interface Cell {
	x: number;
	y: number;
	r: number;
	g: number;
	b: number;
}

/** The solid (alpha > 0) cells of an RGBA grid, row-major. */
export function cellsOf(
	rgba: Uint8ClampedArray,
	cols: number,
	rows: number,
): Cell[] {
	const cells: Cell[] = [];
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < cols; x++) {
			const i = (y * cols + x) * 4;
			if (rgba[i + 3] > 0)
				cells.push({ x, y, r: rgba[i], g: rgba[i + 1], b: rgba[i + 2] });
		}
	return cells;
}

const K_MEANS_ITERATIONS = 12;

function nearest(c: Cell, centroids: { x: number; y: number }[]): number {
	let best = 0;
	let bestD = Number.POSITIVE_INFINITY;
	centroids.forEach((p, j) => {
		const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
		if (d < bestD) {
			bestD = d;
			best = j;
		}
	});
	return best;
}

/**
 * Split the cells into `k` areas by position (k-means, deterministic seeds at
 * evenly spaced indexes). Zones are renumbered top to bottom (ties by x), so
 * zone i is the i-th menu section in nav order.
 */
export function assignZones(
	cells: Cell[],
	k: number,
): { zoneOf: number[]; centroids: { x: number; y: number }[] } {
	const n = cells.length;
	if (n === 0 || k <= 0) return { zoneOf: [], centroids: [] };
	const count = Math.min(k, n);
	let centroids = Array.from({ length: count }, (_, j) => {
		const c = cells[Math.floor(((j + 0.5) * n) / count)];
		return { x: c.x, y: c.y };
	});
	let zoneOf = cells.map((c) => nearest(c, centroids));
	for (let it = 0; it < K_MEANS_ITERATIONS; it++) {
		const sum = centroids.map(() => ({ x: 0, y: 0, n: 0 }));
		cells.forEach((c, i) => {
			const s = sum[zoneOf[i]];
			s.x += c.x;
			s.y += c.y;
			s.n++;
		});
		// An emptied zone keeps its previous centroid.
		centroids = sum.map((s, j) =>
			s.n ? { x: s.x / s.n, y: s.y / s.n } : centroids[j],
		);
		zoneOf = cells.map((c) => nearest(c, centroids));
	}

	const order = centroids
		.map((p, j) => ({ ...p, j }))
		.sort((a, b) => a.y - b.y || a.x - b.x);
	const rank: number[] = [];
	order.forEach((p, i) => {
		rank[p.j] = i;
	});
	return {
		zoneOf: zoneOf.map((z) => rank[z]),
		centroids: order.map(({ x, y }) => ({ x, y })),
	};
}

/** Pointer tilt, each axis -1..1. */
export interface Tilt {
	x: number;
	y: number;
}

/** Screen centre and block size in px. */
export interface View {
	cx: number;
	cy: number;
	cell: number;
}

/** Top-left corner plus size, in px. */
export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

type Point = { x: number; y: number };

function normalise(x: number, y: number, z: number) {
	const len = Math.hypot(x, y, z) || 1;
	return { nx: x / len, ny: y / len, nz: z / len };
}

/** Depth and surface normal of a cell: a dome over the head plus brightness relief. */
export function surfaceOf(
	cell: Cell,
	cols: number,
	rows: number,
): { z: number; nx: number; ny: number; nz: number } {
	const du = (cell.x - 0.59 * cols) / (0.45 * cols);
	const dv = (cell.y - 0.36 * rows) / (0.5 * rows);
	const lum = (0.2126 * cell.r + 0.7152 * cell.g + 0.0722 * cell.b) / 255;
	const z = 9 * Math.max(0, 1 - du * du - dv * dv) + 3 * lum;
	return { z, ...normalise(1.8 * du, 1.8 * dv, 1) };
}

const PERSPECTIVE = 140;

/** Rotate a grid point (u, v relative to the grid centre, depth z) by the tilt and project it. */
export function project(
	u: number,
	v: number,
	z: number,
	tilt: Tilt,
	view: View,
): { x: number; y: number; scale: number; depth: number } {
	const ay = 0.55 * tilt.x;
	const ax = -0.4 * tilt.y;
	const x1 = u * Math.cos(ay) + z * Math.sin(ay);
	const z1 = -u * Math.sin(ay) + z * Math.cos(ay);
	const y2 = v * Math.cos(ax) - z1 * Math.sin(ax);
	const depth = v * Math.sin(ax) + z1 * Math.cos(ax);
	const scale = PERSPECTIVE / (PERSPECTIVE - depth);
	return {
		x: view.cx + x1 * view.cell * scale,
		y: view.cy + y2 * view.cell * scale,
		scale,
		depth,
	};
}

/** Blinn-Phong highlight for a light that follows the tilt. 0..1. */
export function specular(
	n: { nx: number; ny: number; nz: number },
	tilt: Tilt,
): number {
	const h = normalise(0.9 * tilt.x, 0.9 * tilt.y, 2);
	const dot = n.nx * h.nx + n.ny * h.ny + n.nz * h.nz;
	return dot <= 0 ? 0 : Math.min(1, dot ** 28);
}

/** Zone of the point nearest (px, py) within maxDist, else -1. */
export function hitZone(
	points: { x: number; y: number; zone: number }[],
	px: number,
	py: number,
	maxDist: number,
): number {
	let zone = -1;
	let best = maxDist * maxDist;
	for (const p of points) {
		const d = (p.x - px) ** 2 + (p.y - py) ** 2;
		if (d <= best) {
			best = d;
			zone = p.zone;
		}
	}
	return zone;
}

export interface PlaceNamesInput {
	centre: Point;
	/** Where each area is; name i goes on its area's side. */
	anchors: Point[];
	sizes: { w: number; h: number }[];
	/** Screen points the portrait covers; names never sit on them. */
	solid: Point[];
	bounds: { w: number; h: number };
	/** Clearance between a name and the portrait, and between names. */
	gap: number;
	/** Areas names must avoid, such as the hint line. */
	keepOut: Rect[];
}

const overlaps = (a: Rect, b: Rect, pad = 0) =>
	a.x - pad < b.x + b.w &&
	b.x < a.x + a.w + pad &&
	a.y - pad < b.y + b.h &&
	b.y < a.y + a.h + pad;

/** Largest turn, either way, from a name's own area to where it sits on the ring. */
const MAX_TURN = (55 * Math.PI) / 180;
const SPREAD_PASSES = 200;
const SPREAD_STEP = 0.01;

/**
 * Place each name on one elliptical orbit around the portrait, at its area's
 * angle, spread along the ring so none overlap. Where the ring cannot fit on
 * screen (narrow phones), names stack in two columns at the screen edges.
 */
export function placeNames(input: PlaceNamesInput): Rect[] {
	return placeOnRing(input) ?? placeInColumns(input);
}

function hitsSolid(r: Rect, solid: Point[], pad: number, box: Rect): boolean {
	if (!overlaps(r, box, pad)) return false;
	for (const p of solid)
		if (
			p.x >= r.x - pad &&
			p.x <= r.x + r.w + pad &&
			p.y >= r.y - pad &&
			p.y <= r.y + r.h + pad
		)
			return true;
	return false;
}

function boxOf(points: Point[]): Rect {
	let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
	for (const p of points) {
		x0 = Math.min(x0, p.x);
		y0 = Math.min(y0, p.y);
		x1 = Math.max(x1, p.x);
		y1 = Math.max(y1, p.y);
	}
	return points.length
		? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
		: { x: 0, y: 0, w: 0, h: 0 };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function placeOnRing(input: PlaceNamesInput): Rect[] | null {
	const { centre, anchors, sizes, solid, bounds, gap, keepOut } = input;
	const n = anchors.length;
	if (n === 0) return [];
	const box = boxOf(solid);
	const sx = Math.max(centre.x - box.x, box.x + box.w - centre.x);
	const sy = Math.max(centre.y - box.y, box.y + box.h - centre.y);
	const maxW = Math.max(...sizes.map((s) => s.w));
	const maxH = Math.max(...sizes.map((s) => s.h));
	const home = anchors.map((a) => Math.atan2(a.y - centre.y, a.x - centre.x));

	for (let grow = 1; grow <= 2; grow += 0.05) {
		const a = grow * sx + maxW / 2 + gap;
		const b = grow * sy + maxH / 2 + gap;
		const rectAt = (i: number, psi: number): Rect => {
			const r = (a * b) / Math.hypot(b * Math.cos(psi), a * Math.sin(psi));
			return {
				x: centre.x + r * Math.cos(psi) - sizes[i].w / 2,
				y: centre.y + r * Math.sin(psi) - sizes[i].h / 2,
				w: sizes[i].w,
				h: sizes[i].h,
			};
		};

		// Spread along the ring: push overlapping neighbours apart, each kept
		// within MAX_TURN of its own area.
		const psi = [...home];
		for (let pass = 0; pass < SPREAD_PASSES; pass++) {
			let moved = false;
			for (let i = 0; i < n; i++)
				for (let j = i + 1; j < n; j++) {
					if (!overlaps(rectAt(i, psi[i]), rectAt(j, psi[j]), gap / 2))
						continue;
					const dir = wrap(psi[j] - psi[i]) >= 0 ? 1 : -1;
					psi[i] -= dir * SPREAD_STEP;
					psi[j] += dir * SPREAD_STEP;
					moved = true;
				}
			for (let i = 0; i < n; i++) {
				const off = wrap(psi[i] - home[i]);
				if (Math.abs(off) > MAX_TURN)
					psi[i] = home[i] + Math.sign(off) * MAX_TURN;
			}
			if (!moved) break;
		}

		const rects = psi.map((p, i) => rectAt(i, p));
		const offScreen = rects.some(
			(r) => r.x < 0 || r.y < 0 || r.x + r.w > bounds.w || r.y + r.h > bounds.h,
		);
		if (offScreen) return null;
		const clash = rects.some(
			(r, i) =>
				hitsSolid(r, solid, gap, box) ||
				keepOut.some((k) => overlaps(r, k)) ||
				rects.some((o, j) => j > i && overlaps(r, o)),
		);
		if (!clash) return rects;
	}
	return null;
}

/** Fallback: two columns at the screen edges, each name in the free slot nearest its area. */
function placeInColumns(input: PlaceNamesInput): Rect[] {
	return placeInOrderedColumns(input) ?? placeInColumnsGreedy(input);
}

/**
 * Columns at the screen edges, each name on its area's side. Down a column the
 * names keep their areas' top-to-bottom order, and among the order-keeping
 * layouts the one closest to the areas wins (squared distance). A side with
 * too few free slots hands its most central name to the other side. Null when
 * no clear layout is found.
 */
function placeInOrderedColumns(input: PlaceNamesInput): Rect[] | null {
	const { anchors, sizes, solid, bounds, gap, keepOut, centre } = input;
	const box = boxOf(solid);
	const step = Math.max(...sizes.map((s) => s.h)) + gap / 2;
	const rows: number[] = [];
	for (let y = 0; y + step - gap / 2 <= bounds.h; y += step) rows.push(y);
	const rectAt = (i: number, left: boolean, y: number): Rect => ({
		x: left ? 0 : bounds.w - sizes[i].w,
		y,
		w: sizes[i].w,
		h: sizes[i].h,
	});
	const free = (r: Rect) =>
		r.y + r.h <= bounds.h &&
		!hitsSolid(r, solid, gap, box) &&
		!keepOut.some((k) => overlaps(r, k));

	/** Order-keeping, closest layout of `names` (sorted by area y) down one side. */
	const column = (names: number[], left: boolean): Rect[] | null => {
		const n = names.length;
		const m = rows.length;
		if (n === 0) return [];
		// f[k][j]: best cost with the first k names in the first j rows.
		const f = Array.from({ length: n + 1 }, () =>
			new Array(m + 1).fill(Infinity),
		);
		const took = Array.from({ length: n + 1 }, () =>
			new Array(m + 1).fill(false),
		);
		for (let j = 0; j <= m; j++) f[0][j] = 0;
		for (let k = 1; k <= n; k++) {
			const i = names[k - 1];
			for (let j = 1; j <= m; j++) {
				f[k][j] = f[k][j - 1];
				const r = rectAt(i, left, rows[j - 1]);
				if (!free(r) || f[k - 1][j - 1] === Infinity) continue;
				const d =
					(r.x + r.w / 2 - anchors[i].x) ** 2 +
					(r.y + r.h / 2 - anchors[i].y) ** 2;
				if (f[k - 1][j - 1] + d < f[k][j]) {
					f[k][j] = f[k - 1][j - 1] + d;
					took[k][j] = true;
				}
			}
		}
		if (f[n][m] === Infinity) return null;
		const out: Rect[] = new Array(n);
		for (let k = n, j = m; k > 0; j--) {
			if (took[k][j]) {
				out[k - 1] = rectAt(names[k - 1], left, rows[j - 1]);
				k--;
			}
		}
		return out;
	};

	const sides = [true, false].map((left) =>
		anchors.map((_, i) => i).filter((i) => anchors[i].x < centre.x === left),
	);
	for (let tries = 0; tries <= anchors.length; tries++) {
		const byY = (list: number[]) =>
			[...list].sort((p, q) => anchors[p].y - anchors[q].y || p - q);
		const cols = sides.map((list, s) => column(byY(list), s === 0));
		if (cols[0] && cols[1]) {
			const out: Rect[] = new Array(anchors.length);
			sides.forEach((list, s) => {
				byY(list).forEach((i, k) => {
					out[i] = (cols[s] as Rect[])[k];
				});
			});
			const clash = out.some((a, p) =>
				out.some((b, q) => q > p && overlaps(a, b, gap / 2)),
			);
			return clash ? null : out;
		}
		// The full side gives its most central name to the other side.
		const s = cols[0] ? 1 : 0;
		if (sides[s].length === 0) return null;
		const mover = sides[s].reduce((p, q) =>
			Math.abs(anchors[q].x - centre.x) < Math.abs(anchors[p].x - centre.x)
				? q
				: p,
		);
		sides[s] = sides[s].filter((i) => i !== mover);
		sides[1 - s].push(mover);
	}
	return null;
}

/** The first column layout: greedy nearest free slot, in area y order. */
function placeInColumnsGreedy(input: PlaceNamesInput): Rect[] {
	const { anchors, sizes, solid, bounds, gap, keepOut } = input;
	const box = boxOf(solid);
	const maxH = Math.max(...sizes.map((s) => s.h));
	const step = maxH + gap / 2;
	const placed: Rect[] = [];
	const out: Rect[] = new Array(anchors.length);
	const order = anchors.map((a, i) => ({ ...a, i })).sort((p, q) => p.y - q.y);
	for (const { x: ax, y: ay, i } of order) {
		const { w, h } = sizes[i];
		let best: Rect | null = null;
		let bestD = Infinity;
		for (let y = 0; y + h <= bounds.h; y += step)
			for (const x of [0, bounds.w - w]) {
				const r = { x, y, w, h };
				if (
					hitsSolid(r, solid, gap, box) ||
					keepOut.some((k) => overlaps(r, k)) ||
					placed.some((o) => overlaps(r, o, gap / 2))
				)
					continue;
				const d = (x + w / 2 - ax) ** 2 + (y + h / 2 - ay) ** 2;
				if (d < bestD) {
					bestD = d;
					best = r;
				}
			}
		// No free slot left: keep the name on screen at its area's edge.
		const r = best ?? {
			x: ax < bounds.w / 2 ? 0 : bounds.w - w,
			y: Math.min(Math.max(0, ay - h / 2), bounds.h - h),
			w,
			h,
		};
		placed.push(r);
		out[i] = r;
	}
	return out;
}

/**
 * The ellipse about `centre` that every name's centre sits on (within 1 px),
 * for drawing the orbit line; null when the names are not on one ring (the
 * column layout) or there are too few to tell.
 */
export function orbitOf(
	centre: Point,
	rects: Rect[],
): { a: number; b: number } | null {
	if (rects.length < 2) return null;
	const rel = rects.map((r) => ({
		x: r.x + r.w / 2 - centre.x,
		y: r.y + r.h / 2 - centre.y,
	}));
	// Least squares for X / a^2 + Y / b^2 = 1 with X = x^2, Y = y^2.
	let [sxx, sxy, syy, sx, sy] = [0, 0, 0, 0, 0];
	for (const { x, y } of rel) {
		const [X, Y] = [x * x, y * y];
		sxx += X * X;
		sxy += X * Y;
		syy += Y * Y;
		sx += X;
		sy += Y;
	}
	const det = sxx * syy - sxy * sxy;
	if (Math.abs(det) < 1e-9) return null;
	const ia = (sx * syy - sy * sxy) / det;
	const ib = (sy * sxx - sx * sxy) / det;
	if (!(ia > 0 && ib > 0)) return null;
	const a = 1 / Math.sqrt(ia);
	const b = 1 / Math.sqrt(ib);
	for (const { x, y } of rel) {
		const t = Math.hypot(x, y);
		if (t === 0) return null;
		const onRing = 1 / Math.hypot(x / t / a, y / t / b);
		if (Math.abs(t - onRing) > 1) return null;
	}
	return { a, b };
}

/**
 * Move each angle `amount` (0..1) of the way towards an evenly spaced slot,
 * keeping their order around the circle: 0 leaves them at their areas, 1
 * spaces them evenly. The slots are rotated to sit as close as possible to
 * the original angles.
 */
export function spreadAngles(angles: number[], amount: number): number[] {
	const n = angles.length;
	if (n < 2 || amount === 0) return [...angles];
	const step = (Math.PI * 2) / n;
	const order = angles
		.map((a, i) => ({ a: Math.atan2(Math.sin(a), Math.cos(a)), i }))
		.sort((p, q) => p.a - q.a);
	// Best rotation of the slots: circular mean of (angle - k * step).
	let s = 0;
	let c = 0;
	order.forEach(({ a }, k) => {
		s += Math.sin(a - k * step);
		c += Math.cos(a - k * step);
	});
	const start = Math.atan2(s, c);
	const out = [...angles];
	order.forEach(({ a, i }, k) => {
		out[i] = a + amount * wrap(start + k * step - a);
	});
	return out;
}

/** Intro: blocks start moving over the first INTRO_STAGGER s (by seed), each for INTRO_MOVE s. */
export const INTRO_STAGGER = 0.5;
export const INTRO_MOVE = 1;
/** Seconds until every block has arrived; the names show after this. */
export const INTRO_END = INTRO_STAGGER + INTRO_MOVE;

/**
 * A start point on the edge of `box` (the screen, in canvas coordinates):
 * `r` (0..1) picks the side, weighted by length, `q` (0..1) the place along it.
 */
export function edgeStart(
	r: number,
	q: number,
	box: Rect,
): { x: number; y: number } {
	const { x, y, w, h } = box;
	const per = 2 * (w + h);
	const d = r * per;
	if (d < w) return { x: x + q * w, y };
	if (d < w + h) return { x: x + w, y: y + q * h };
	if (d < 2 * w + h) return { x: x + q * w, y: y + h };
	return { x, y: y + q * h };
}

/** How far (0..1, eased out) a block with `seed` is through the intro at `t` seconds. */
export function introAt(t: number, seed: number): number {
	const k = Math.max(0, Math.min(1, (t - seed * INTRO_STAGGER) / INTRO_MOVE));
	return 1 - (1 - k) ** 3;
}

/**
 * Re-orders names down each side of the oval (left: cos < 0, right: the rest)
 * so that, top to bottom, they follow how high their areas sit in the picture.
 * Areas lined up along one direction from the centre (the chin, then the
 * jacket below it) all have about the same angle, and ordering them by angle
 * can flip them. `areas` are offsets from the portrait centre (y down). Each
 * area's height is read from across the portrait (a point 2 × the widest
 * offset away on the other side), so areas level with each other still order
 * by how far round they are. Only spots within a side are swapped.
 */
export function orderBySide(
	angles: number[],
	areas: { x: number; y: number }[],
): number[] {
	const reach = 2 * Math.max(1, ...areas.map((a) => Math.abs(a.x)));
	const out = [...angles];
	for (const left of [true, false]) {
		const side = angles
			.map((_, i) => i)
			.filter((i) => Math.cos(angles[i]) < 0 === left);
		const spots = side
			.map((i) => angles[i])
			.sort((p, q) => Math.sin(p) - Math.sin(q));
		const height = (i: number) =>
			Math.atan2(areas[i].y, reach + Math.abs(areas[i].x));
		const names = [...side].sort((p, q) => height(p) - height(q));
		names.forEach((i, k) => {
			out[i] = spots[k];
		});
	}
	return out;
}
