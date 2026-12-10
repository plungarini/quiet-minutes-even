/** A tiny anti-aliased greyscale canvas. Levels run 0 (unlit) to 15, the glasses' 16 greys. */
export type Sdf = (x: number, y: number) => number;

export class Raster {
	private readonly levels: Float32Array;

	constructor(
		readonly width: number,
		readonly height: number,
	) {
		this.levels = new Float32Array(width * height);
	}

	/** Paints `level` where the signed distance is negative, softening the edge over one pixel. */
	paint(level: number, shape: Sdf): this {
		for (let y = 0; y < this.height; y++) {
			for (let x = 0; x < this.width; x++) {
				const cover = Math.min(1, Math.max(0, 0.5 - shape(x + 0.5, y + 0.5)));
				if (cover > 0) this.levels[y * this.width + x] += (level - this.levels[y * this.width + x]) * cover;
			}
		}
		return this;
	}

	/** One byte per pixel, rounded to a whole level, top row first. */
	pixels(): Uint8Array {
		return Uint8Array.from(this.levels, (v) => Math.min(15, Math.max(0, Math.round(v))));
	}
}

export const circle = (cx: number, cy: number, r: number): Sdf => (x, y) => Math.hypot(x - cx, y - cy) - r;

export const ringShape = (cx: number, cy: number, r: number, thickness: number): Sdf => (x, y) =>
	Math.abs(Math.hypot(x - cx, y - cy) - r) - thickness / 2;

/** A line with round ends. */
export const stroke = (ax: number, ay: number, bx: number, by: number, width: number): Sdf => (x, y) => {
	const dx = bx - ax;
	const dy = by - ay;
	const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
	return Math.hypot(x - ax - dx * t, y - ay - dy * t) - width / 2;
};

/** An ellipse turned by `angle` radians. Close to exact for the slender shapes used here. */
export const ellipse = (cx: number, cy: number, rx: number, ry: number, angle: number): Sdf => {
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	return (x, y) => {
		const u = ((x - cx) * cos + (y - cy) * sin) / rx;
		const v = (-(x - cx) * sin + (y - cy) * cos) / ry;
		return (Math.hypot(u, v) - 1) * Math.min(rx, ry);
	};
};

/** An arc starting at 12 o'clock and running clockwise `sweep` turns (0 to 1), with round ends. */
export function arc(cx: number, cy: number, r: number, thickness: number, sweep: number): Sdf {
	const end = Math.min(1, Math.max(0, sweep)) * 2 * Math.PI;
	const cap = (a: number) => circle(cx + r * Math.sin(a), cy - r * Math.cos(a), thickness / 2);
	const [from, to] = [cap(0), cap(end)];
	return (x, y) => {
		const turn = (Math.atan2(x - cx, -(y - cy)) + 2 * Math.PI) % (2 * Math.PI);
		const body = turn <= end ? Math.abs(Math.hypot(x - cx, y - cy) - r) - thickness / 2 : Infinity;
		return Math.min(body, from(x, y), to(x, y));
	};
}
