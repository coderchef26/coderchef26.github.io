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
