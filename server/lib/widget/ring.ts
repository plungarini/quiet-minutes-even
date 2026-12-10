import { Raster, arc, circle, ringShape } from './raster';

export const RING_SIZE = 100;
const C = RING_SIZE / 2;
const R = 32;

/**
 * The hour as a calm ring, read like a clock face: the shared minute is at 12 o'clock, the arc and its bright
 * dot show how far into the hour it was when drawn. A minute of staleness moves the dot about six degrees, so the
 * widget never has to be live to look right.
 */
export function drawRing(progress: number): Raster {
	const sweep = Math.min(1, Math.max(0, progress));
	const angle = sweep * 2 * Math.PI;
	return new Raster(RING_SIZE, RING_SIZE)
		.paint(4, ringShape(C, C, R, 2.5))
		.paint(15, arc(C, C, R, 5, Math.max(sweep, 0.01)))
		.paint(15, circle(C + R * Math.sin(angle), C - R * Math.cos(angle), 5.5))
		.paint(0, circle(C + R * Math.sin(angle), C - R * Math.cos(angle), 2.5));
}
