#!/usr/bin/env node
/**
 * Portrait grid generator for the home page menu.
 *
 * Turns a photo into public/portrait.png: a 56-column RGBA grid with the
 * background cut out (alpha 0) and the subject opaque. Only that tiny grid is
 * published. Keep the photo itself OUTSIDE this repo: it is never committed,
 * and sharp writes no EXIF or other metadata to the PNG.
 *
 * Usage:  npm run portrait -- <path to photo>
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { cutOut } from "../src/lib/portrait/portrait-core.ts";

const COLS = 56;
// Head and shoulders: full width less the right 10% (a chair), from just
// above the hair to mid-chest.
const CROP = { left: 0, top: 0.04, width: 0.9, height: 0.72 };

const photo = process.argv[2];
if (!photo) {
	console.error("Usage: npm run portrait -- <path to photo>");
	process.exit(1);
}

const oriented = await sharp(photo)
	.rotate()
	.toBuffer({ resolveWithObject: true });
const { width: w, height: h } = oriented.info;
const crop = {
	left: Math.round(w * CROP.left),
	top: Math.round(h * CROP.top),
	width: Math.round(w * CROP.width),
	height: Math.round(h * CROP.height),
};
const rows = Math.round((COLS * crop.height) / crop.width);

const { data } = await sharp(oriented.data)
	.extract(crop)
	.resize(COLS, rows, { fit: "fill", kernel: "cubic" })
	.removeAlpha()
	.raw()
	.toBuffer({ resolveWithObject: true });

const rgba = cutOut(data, COLS, rows);
const out = fileURLToPath(new URL("../public/portrait.png", import.meta.url));
const png = await sharp(Buffer.from(rgba.buffer), {
	raw: { width: COLS, height: rows, channels: 4 },
})
	.png({ compressionLevel: 9 })
	.toBuffer();
writeFileSync(out, png);

let subject = 0;
for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) subject++;
console.log(
	`${COLS}x${rows} grid, ${subject} subject cells of ${COLS * rows}, ${png.length} bytes -> public/portrait.png`,
);
