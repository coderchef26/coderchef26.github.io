import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	assignZones,
	type Cell,
	cellsOf,
	cutOut,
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
