import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	assignZones,
	type Cell,
	cellsOf,
	cutOut,
	edgeStart,
	hitZone,
	introAt,
	orbitOf,
	orderBySide,
	placeNames,
	project,
	type Rect,
	specular,
	spreadAngles,
	surfaceOf,
} from "../src/lib/portrait/portrait-core.ts";

const N = 12;
const GREY: RGB = [220, 220, 222];
const WARM: RGB = [180, 120, 90];
type RGB = [number, number, number];

/** 12 x 12 RGB image: grey everywhere, a warm 6 x 6 "subject" at 3..8. */
function image(overrides: [number, number, RGB][] = []): Uint8Array {
	const px = new Uint8Array(N * N * 3);
	for (let y = 0; y < N; y++)
		for (let x = 0; x < N; x++) {
			const c = x >= 3 && x <= 8 && y >= 3 && y <= 8 ? WARM : GREY;
			px.set(c, (y * N + x) * 3);
		}
	for (const [x, y, c] of overrides) px.set(c, (y * N + x) * 3);
	return px;
}

const alpha = (rgba: Uint8ClampedArray, x: number, y: number) =>
	rgba[(y * N + x) * 4 + 3];

describe("cutOut", () => {
	it("removes light grey background connected to the edges", () => {
		const out = cutOut(image(), N, N);
		for (let i = 0; i < N; i++) {
			assert.equal(alpha(out, i, 0), 0);
			assert.equal(alpha(out, 0, i), 0);
			assert.equal(alpha(out, i, N - 1), 0);
			assert.equal(alpha(out, N - 1, i), 0);
		}
		for (let y = 3; y <= 8; y++)
			for (let x = 3; x <= 8; x++) assert.equal(alpha(out, x, y), 255);
	});

	it("keeps a bright highlight enclosed by the subject", () => {
		const out = cutOut(image([[5, 5, [235, 235, 238]]]), N, N);
		assert.equal(alpha(out, 5, 5), 255);
	});

	it("drops subject islands smaller than the largest shape", () => {
		const out = cutOut(image([[1, 1, [40, 40, 40]]]), N, N);
		assert.equal(alpha(out, 1, 1), 0);
	});

	it("keeps dim, washed-out skin inside the face oval even when it touches the background", () => {
		const out = cutOut(image([[7, 2, [180, 175, 185]]]), N, N);
		assert.equal(alpha(out, 7, 2), 255);
	});

	it("removes strong background inside the face oval", () => {
		const out = cutOut(
			image([
				[7, 1, [240, 228, 200]],
				[7, 2, [240, 228, 200]],
			]),
			N,
			N,
		);
		assert.equal(alpha(out, 7, 1), 0);
		assert.equal(alpha(out, 7, 2), 0);
	});

	it("zeroes the colour of background cells", () => {
		const out = cutOut(image(), N, N);
		for (let i = 0; i < N * N; i++)
			if (out[i * 4 + 3] === 0)
				assert.deepEqual(
					[out[i * 4], out[i * 4 + 1], out[i * 4 + 2]],
					[0, 0, 0],
				);
	});
});

/** A cols x rows block where every cell is solid. */
function block(cols: number, rows: number): Cell[] {
	const rgba = new Uint8ClampedArray(cols * rows * 4);
	for (let i = 0; i < cols * rows; i++) rgba.set([120, 90, 70, 255], i * 4);
	return cellsOf(rgba, cols, rows);
}

const dist2 = (c: Cell, p: { x: number; y: number }) =>
	(c.x - p.x) ** 2 + (c.y - p.y) ** 2;

describe("zones", () => {
	it("cellsOf skips transparent cells", () => {
		const rgba = new Uint8ClampedArray([
			10, 20, 30, 255, 0, 0, 0, 0, 40, 50, 60, 255,
		]);
		const cells = cellsOf(rgba, 3, 1);
		assert.equal(cells.length, 2);
		assert.deepEqual(
			cells.map((c) => c.x),
			[0, 2],
		);
		assert.deepEqual(cells[1], { x: 2, y: 0, r: 40, g: 50, b: 60 });
	});

	it("assignZones is deterministic", () => {
		const cells = block(20, 50);
		assert.deepEqual(assignZones(cells, 10), assignZones(cells, 10));
	});

	it("every zone is used and zones are ordered top to bottom", () => {
		const { zoneOf, centroids } = assignZones(block(20, 50), 10);
		assert.equal(new Set(zoneOf).size, 10);
		assert.equal(centroids.length, 10);
		for (let i = 0; i < centroids.length - 1; i++)
			assert.ok(
				centroids[i].y <= centroids[i + 1].y,
				`centroid ${i} (y ${centroids[i].y}) below centroid ${i + 1} (y ${centroids[i + 1].y})`,
			);
	});

	it("each cell belongs to its nearest centroid", () => {
		const cells = block(20, 50);
		const { zoneOf, centroids } = assignZones(cells, 10);
		cells.forEach((c, i) => {
			const own = dist2(c, centroids[zoneOf[i]]);
			for (const other of centroids)
				assert.ok(
					dist2(c, other) >= own - 1e-9,
					`cell (${c.x}, ${c.y}) is closer to another centroid`,
				);
		});
	});
});

type Pt = { x: number; y: number };

/** Every integer point inside the ellipse with radii (rx, ry) about c. */
function solidEllipse(c: Pt, rx: number, ry: number): Pt[] {
	const pts: Pt[] = [];
	for (let y = Math.ceil(c.y - ry); y <= c.y + ry; y++)
		for (let x = Math.ceil(c.x - rx); x <= c.x + rx; x++)
			if (((x - c.x) / rx) ** 2 + ((y - c.y) / ry) ** 2 <= 1)
				pts.push({ x, y });
	return pts;
}

/** n anchors evenly around the ellipse (rx, ry) about c. */
function ring(c: Pt, rx: number, ry: number, n: number): Pt[] {
	return Array.from({ length: n }, (_, i) => {
		const t = (i / n) * Math.PI * 2 - Math.PI / 2;
		return { x: c.x + rx * Math.cos(t), y: c.y + ry * Math.sin(t) };
	});
}

const intersects = (a: Rect, b: Rect) =>
	a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const contains = (r: Rect, p: Pt) =>
	p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const centreOf = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

function assertClearLayout(
	rects: Rect[],
	solid: Pt[],
	bounds: { w: number; h: number },
	keepOut: Rect[],
) {
	for (let i = 0; i < rects.length; i++)
		for (let j = i + 1; j < rects.length; j++)
			assert.ok(!intersects(rects[i], rects[j]), `names ${i} and ${j} overlap`);
	rects.forEach((r, i) => {
		assert.ok(
			!solid.some((p) => contains(r, p)),
			`name ${i} sits on the portrait`,
		);
		assert.ok(
			!keepOut.some((k) => intersects(r, k)),
			`name ${i} hits a keep-out area`,
		);
		assert.ok(
			r.x >= 0 && r.y >= 0 && r.x + r.w <= bounds.w && r.y + r.h <= bounds.h,
			`name ${i} is off screen: ${JSON.stringify(r)}`,
		);
	});
}

const WIDE = (() => {
	const centre = { x: 500, y: 400 };
	return {
		centre,
		anchors: ring(centre, 100, 200, 10),
		sizes: Array.from({ length: 10 }, () => ({ w: 110, h: 28 })),
		solid: solidEllipse(centre, 150, 250),
		bounds: { w: 1000, h: 800 },
		gap: 16,
		keepOut: [{ x: 300, y: 760, w: 400, h: 40 }],
	};
})();

const angle = (c: Pt, p: Pt) => Math.atan2(p.y - c.y, p.x - c.x);
const angleDiff = (a: number, b: number) =>
	Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe("geometry", () => {
	const view = { cx: 100, cy: 50, cell: 10 };

	it("project with no tilt is a plain scale about the centre", () => {
		const p = project(2, -3, 0, { x: 0, y: 0 }, view);
		assert.ok(Math.abs(p.x - 120) < 1e-9, `x ${p.x}`);
		assert.ok(Math.abs(p.y - 20) < 1e-9, `y ${p.y}`);
		assert.ok(Math.abs(p.scale - 1) < 1e-9, `scale ${p.scale}`);
	});

	it("tilting right brings positive-depth points right", () => {
		assert.ok(project(0, 0, 10, { x: 1, y: 0 }, view).x > view.cx);
	});

	it("specular peaks when the normal faces the half vector", () => {
		const tilt = { x: 0.4, y: -0.3 };
		const [hx, hy, hz] = [0.9 * tilt.x, 0.9 * tilt.y, 2];
		const len = Math.hypot(hx, hy, hz);
		const peak = specular({ nx: hx / len, ny: hy / len, nz: hz / len }, tilt);
		assert.ok(Math.abs(peak - 1) <= 0.001, `peak ${peak}`);
		assert.equal(specular({ nx: 0, ny: 0, nz: -1 }, tilt), 0);
	});

	it("surfaceOf domes the face and faces the normal outward", () => {
		const centre = surfaceOf({ x: 59, y: 36, r: 0, g: 0, b: 0 }, 100, 100);
		const edge = surfaceOf({ x: 95, y: 36, r: 0, g: 0, b: 0 }, 100, 100);
		assert.ok(Math.abs(centre.z - 9) < 1e-9, `centre z ${centre.z}`);
		assert.ok(edge.z < centre.z);
		assert.ok(Math.abs(centre.nz - 1) < 1e-9);
		assert.ok(edge.nx > 0);
	});

	it("hitZone returns -1 beyond maxDist", () => {
		const points = [
			{ x: 0, y: 0, zone: 3 },
			{ x: 10, y: 0, zone: 7 },
		];
		assert.equal(hitZone(points, 1, 0, 5), 3);
		assert.equal(hitZone(points, 9, 0, 5), 7);
		assert.equal(hitZone(points, 50, 50, 5), -1);
	});

	it("placeNames: no overlaps, nothing on the portrait, inside bounds", () => {
		const rects = placeNames(WIDE);
		assert.equal(rects.length, 10);
		assertClearLayout(rects, WIDE.solid, WIDE.bounds, WIDE.keepOut);
	});

	it("placeNames puts every name on one ellipse", () => {
		const rects = placeNames(WIDE);
		assert.ok(orbitOf(WIDE.centre, rects), "orbitOf finds no ring");
		const c = rects.map(centreOf);
		// Least-squares fit of x^2/a^2 + y^2/b^2 = 1 about the centre through every name.
		const rel = c.map((p) => ({
			x: p.x - WIDE.centre.x,
			y: p.y - WIDE.centre.y,
		}));
		let [sxx, sxy, syy, sx, sy] = [0, 0, 0, 0, 0];
		for (const r of rel) {
			const [X, Y] = [r.x ** 2, r.y ** 2];
			sxx += X * X;
			sxy += X * Y;
			syy += Y * Y;
			sx += X;
			sy += Y;
		}
		const det = sxx * syy - sxy * sxy;
		const a = 1 / Math.sqrt((sx * syy - sy * sxy) / det);
		const b = 1 / Math.sqrt((sy * sxx - sx * sxy) / det);
		rel.forEach((r, i) => {
			// Distance from the ellipse along the ray from the centre.
			const t = Math.hypot(r.x, r.y);
			const onRing = 1 / Math.sqrt((r.x / t / a) ** 2 + (r.y / t / b) ** 2);
			assert.ok(
				Math.abs(t - onRing) <= 1,
				`name ${i} is ${(t - onRing).toFixed(2)} px off the ring`,
			);
		});
	});

	it("placeNames keeps each name on its anchor's side", () => {
		const rects = placeNames(WIDE);
		rects.forEach((r, i) => {
			const d = angleDiff(
				angle(WIDE.centre, centreOf(r)),
				angle(WIDE.centre, WIDE.anchors[i]),
			);
			assert.ok(
				d <= Math.PI / 3,
				`name ${i} is ${((d * 180) / Math.PI).toFixed(1)} deg from its area`,
			);
		});
	});

	it("placeNames fits a narrow screen", () => {
		const centre = { x: 180, y: 330 };
		const input = {
			centre,
			anchors: ring(centre, 70, 140, 10),
			sizes: Array.from({ length: 10 }, () => ({ w: 96, h: 26 })),
			solid: solidEllipse(centre, 110, 180),
			bounds: { w: 360, h: 740 },
			gap: 16,
			keepOut: [{ x: 40, y: 710, w: 280, h: 30 }],
		};
		const rects = placeNames(input);
		assert.equal(rects.length, 10);
		assertClearLayout(rects, input.solid, input.bounds, input.keepOut);
	});

	it("placeNames keeps each column in its areas' top-to-bottom order", () => {
		// Too wide for a ring on 360 px; the jacket blocks the lower slots, so
		// the lowest name can't sit beside its area.
		const solid: Pt[] = [];
		for (let x = 100; x <= 260; x += 4)
			for (let y = 100; y <= 300; y += 4) solid.push({ x, y });
		for (let x = 30; x <= 330; x += 4)
			for (let y = 300; y <= 420; y += 4) solid.push({ x, y });
		const anchors = [
			{ x: 150, y: 200 },
			{ x: 150, y: 210 },
			{ x: 150, y: 220 },
			{ x: 100, y: 400 },
			{ x: 220, y: 150 },
			{ x: 220, y: 250 },
		];
		const input = {
			centre: { x: 180, y: 260 },
			anchors,
			sizes: anchors.map(() => ({ w: 70, h: 26 })),
			solid,
			bounds: { w: 360, h: 440 },
			gap: 16,
			keepOut: [],
		};
		const rects = placeNames(input);
		assertClearLayout(rects, input.solid, input.bounds, input.keepOut);
		for (const left of [true, false]) {
			const side = rects
				.map((r, i) => ({ r, i }))
				.filter(({ r }) => (r.x === 0) === left);
			const byName = [...side].sort((p, q) => p.r.y - q.r.y).map(({ i }) => i);
			const byArea = [...side]
				.sort((p, q) => anchors[p.i].y - anchors[q.i].y)
				.map(({ i }) => i);
			assert.deepEqual(byName, byArea, left ? "left column" : "right column");
		}
		// Every name stays on its area's side.
		rects.forEach((r, i) => {
			assert.equal(
				r.x === 0,
				anchors[i].x < 180,
				`name ${i} on the wrong side`,
			);
		});
	});
});

describe("orbit", () => {
	const centre = { x: 500, y: 400 };
	const at = (t: number, a: number, b: number): Rect => ({
		x: centre.x + a * Math.cos(t) - 50,
		y: centre.y + b * Math.sin(t) - 12,
		w: 100,
		h: 24,
	});

	it("orbitOf recovers the ellipse the names sit on", () => {
		const rects = [0.3, 1.2, 2.0, 2.9, 4.1, 5.3].map((t) => at(t, 300, 200));
		const o = orbitOf(centre, rects);
		assert.ok(o, "expected an orbit");
		assert.ok(Math.abs(o.a - 300) < 0.5, `a ${o.a}`);
		assert.ok(Math.abs(o.b - 200) < 0.5, `b ${o.b}`);
	});

	it("orbitOf is null when the names are in columns", () => {
		const rects = [0, 40, 80, 600, 640].flatMap((y) => [
			{ x: 0, y, w: 100, h: 24 },
			{ x: 900, y, w: 100, h: 24 },
		]);
		assert.equal(orbitOf(centre, rects), null);
	});

	it("orbitOf is null for fewer than two names", () => {
		assert.equal(orbitOf(centre, [at(1, 300, 200)]), null);
	});
});

describe("spreadAngles", () => {
	const TAU = Math.PI * 2;
	const norm = (a: number) => ((a % TAU) + TAU) % TAU;
	const gaps = (angles: number[]) => {
		const s = angles.map(norm).sort((a, b) => a - b);
		return s.map((a, i) => norm((s[(i + 1) % s.length] ?? a) - a) || TAU);
	};
	// Bunched at the top and bottom, like the real portrait's areas.
	const bunched = [-1.7, -1.5, -1.3, -1.1, 0.2, 1.2, 1.4, 1.6, 1.8, 2.9];

	it("leaves the angles alone at amount 0", () => {
		spreadAngles(bunched, 0).forEach((a, i) => {
			assert.ok(Math.abs(norm(a) - norm(bunched[i])) < 1e-9);
		});
	});

	it("spaces them evenly at amount 1, keeping their order", () => {
		const out = spreadAngles(bunched, 1);
		for (const g of gaps(out))
			assert.ok(Math.abs(g - TAU / bunched.length) < 1e-9, `gap ${g}`);
		// Cyclic order: sort by angle, then rotate so the list starts at name 0.
		const order = (xs: number[]) => {
			const o = xs
				.map((a, k) => ({ a: norm(a), k }))
				.sort((p, q) => p.a - q.a)
				.map((p) => p.k);
			const z = o.indexOf(0);
			return [...o.slice(z), ...o.slice(0, z)];
		};
		assert.deepEqual(order(out), order(bunched));
	});

	it("part way: each moves towards its slot and the tightest gap widens", () => {
		const half = spreadAngles(bunched, 0.5);
		const full = spreadAngles(bunched, 1);
		half.forEach((a, i) => {
			const toSlot = Math.atan2(
				Math.sin(full[i] - bunched[i]),
				Math.cos(full[i] - bunched[i]),
			);
			const moved = Math.atan2(
				Math.sin(a - bunched[i]),
				Math.cos(a - bunched[i]),
			);
			assert.ok(Math.abs(moved - toSlot / 2) < 1e-9, `name ${i}`);
		});
		assert.ok(Math.min(...gaps(half)) > Math.min(...gaps(bunched)));
	});
});

describe("intro", () => {
	const box = { x: -20, y: -60, w: 400, h: 800 };
	const onPerimeter = (p: Pt) => {
		const left = Math.abs(p.x - box.x) < 1e-9;
		const right = Math.abs(p.x - (box.x + box.w)) < 1e-9;
		const top = Math.abs(p.y - box.y) < 1e-9;
		const bottom = Math.abs(p.y - (box.y + box.h)) < 1e-9;
		const inX = p.x >= box.x - 1e-9 && p.x <= box.x + box.w + 1e-9;
		const inY = p.y >= box.y - 1e-9 && p.y <= box.y + box.h + 1e-9;
		return ((left || right) && inY) || ((top || bottom) && inX);
	};

	it("edgeStart puts every block on the screen edge, from all four sides", () => {
		const sides = new Set<string>();
		for (let i = 0; i < 400; i++) {
			const p = edgeStart(i / 400, ((i * 37) % 400) / 400, box);
			assert.ok(onPerimeter(p), `(${p.x}, ${p.y}) is not on the edge`);
			if (p.y === box.y) sides.add("top");
			if (p.x === box.x + box.w) sides.add("right");
			if (p.y === box.y + box.h) sides.add("bottom");
			if (p.x === box.x) sides.add("left");
		}
		assert.equal(sides.size, 4);
	});

	it("introAt runs 0 to 1, never backwards, and is done by INTRO_END", () => {
		for (const seed of [0, 0.3, 0.99]) {
			assert.equal(introAt(0, seed), 0);
			let last = 0;
			for (let t = 0; t <= 3; t += 0.05) {
				const k = introAt(t, seed);
				assert.ok(k >= last - 1e-12 && k <= 1, `seed ${seed} t ${t}: ${k}`);
				last = k;
			}
			assert.equal(introAt(1.6, seed), 1);
		}
	});

	it("introAt staggers blocks by seed", () => {
		assert.ok(introAt(0.3, 0) > introAt(0.3, 0.9));
	});
});

describe("orderBySide", () => {
	const deg = (d: number) => (d * Math.PI) / 180;
	const round = (a: number[]) => a.map((t) => Math.round((t * 180) / Math.PI));

	it("orders names down a side by how high their areas sit", () => {
		// Areas on a line from the chin to the jacket's bottom-left corner:
		// education (near the middle), blog, contact (lowest, furthest out).
		const areas = [
			{ x: -4, y: 12 },
			{ x: -23, y: 47 },
			{ x: -50, y: 71 },
		];
		// By angle they spread to 107°, 130°, 146°: contact ends up highest.
		const out = orderBySide([deg(107), deg(130), deg(146)], areas);
		assert.deepEqual(round(out), [146, 130, 107]);
	});

	it("only swaps spots within a side, so the set of spots is kept", () => {
		const areas = [
			{ x: 40, y: -68 },
			{ x: -12, y: -69 },
			{ x: 1, y: 77 },
			{ x: -50, y: 71 },
			{ x: 46, y: 75 },
		];
		const angles = [deg(298), deg(266), deg(80), deg(146), deg(52)];
		const out = orderBySide(angles, areas);
		assert.deepEqual(
			[...round(out)].sort((a, b) => a - b),
			[...round(angles)].sort((a, b) => a - b),
		);
		out.forEach((t, i) => {
			assert.equal(
				Math.cos(t) < 0,
				Math.cos(angles[i]) < 0,
				`name ${i} changed side`,
			);
		});
	});

	it("leaves names alone when they already match their areas", () => {
		// Right side, top to bottom: experience, skills, about, sponsor, azmara.
		const areas = [
			{ x: 40, y: -68 },
			{ x: 39, y: -14 },
			{ x: 39, y: 36 },
			{ x: 46, y: 75 },
			{ x: 1, y: 77 },
		];
		const angles = [deg(298), deg(332), deg(35), deg(52), deg(80)];
		assert.deepEqual(round(orderBySide(angles, areas)), round(angles));
	});
});
