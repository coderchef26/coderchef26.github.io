import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cutOut } from "../src/lib/portrait/portrait-core.ts";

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
