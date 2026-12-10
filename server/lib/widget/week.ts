import { Raster, circle, ringShape } from './raster';

export const WEEK_WIDTH = 100;
export const WEEK_HEIGHT = 24;

/** Seven days ending today (rightmost): a filled dot for a minute taken, a thin ring for one missed. */
export function drawWeek(done: readonly boolean[], todayOpen: boolean): Raster {
	const raster = new Raster(WEEK_WIDTH, WEEK_HEIGHT);
	const margin = 9;
	const step = (WEEK_WIDTH - 2 * margin) / 6;
	done.slice(-7).forEach((taken, i) => {
		const cx = margin + step * i;
		const today = i === 6;
		if (taken) raster.paint(15, circle(cx, 12, 5));
		else raster.paint(today ? 11 : 5, ringShape(cx, 12, 4.2, 1.6));
		if (today && todayOpen) raster.paint(4, ringShape(cx, 12, 7.5, 1));
	});
	return raster;
}
