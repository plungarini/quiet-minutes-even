import { Raster, circle, ellipse, stroke } from './raster';

export const PLANT_SIZE = 100;

/** Streak days at which the plant reaches its next stage: seed, sprout, leaf, bud, bloom, small tree. */
export const STAGE_DAYS: readonly number[] = [0, 1, 3, 7, 14, 30];
export const plantStage = (streak: number): number => STAGE_DAYS.reduce((stage, days, i) => (streak >= days ? i : stage), 0);

interface Leaf {
	t: number;
	len: number;
}
/** Stem height and leaves per stage: the tree draws its own trunk and canopy. */
const STEM = [0, 14, 30, 44, 50, 38] as const;
const LEAVES: readonly (readonly Leaf[])[] = [
	[],
	[{ t: 1, len: 8 }],
	[{ t: 0.5, len: 13 }, { t: 1, len: 15 }],
	[{ t: 0.35, len: 12 }, { t: 0.65, len: 15 }],
	[{ t: 0.28, len: 13 }, { t: 0.52, len: 14 }],
	[],
];
const BASE = { x: 50, y: 75 };

export interface PlantLook {
	stage: number;
	/** Yesterday was missed: everything leans and lowers a little. Never harsher than that. */
	droop: boolean;
}

export function drawPlant({ stage, droop }: PlantLook): Raster {
	const raster = new Raster(PLANT_SIZE, PLANT_SIZE).paint(4, ellipse(50, 78, 30, 5.5, 0));
	const height = STEM[stage]!;
	const bend = droop ? 0.1 : 0;
	const at = (t: number) => ({ x: BASE.x + bend * height * t * t, y: BASE.y - height * t });
	const heading = (t: number) => Math.atan2(-height, bend * height * 2 * t);

	if (stage === 0) raster.paint(12, ellipse(50, 73, 4.5, 2.8, 0.3));
	const width = stage === 5 ? 5 : 2.4 + stage * 0.3;
	for (let i = 0; i < 16 && height; i++) {
		const [a, b] = [at(i / 16), at((i + 1) / 16)];
		raster.paint(stage === 5 ? 8 : 10, stroke(a.x, a.y, b.x, b.y, width));
	}
	for (const { t, len } of LEAVES[stage]!) {
		for (const side of [-1, 1]) {
			const p = at(t);
			let [dx, dy] = [Math.cos(heading(t) + side * (droop ? 1.2 : 0.95)), Math.sin(heading(t) + side * (droop ? 1.2 : 0.95))];
			if (droop) [dx, dy] = [dx * 0.75, dy * 0.7 + 0.5];
			const angle = Math.atan2(dy, dx);
			raster.paint(13, ellipse(p.x + (Math.cos(angle) * len) / 2, p.y + (Math.sin(angle) * len) / 2, len / 2, len * 0.3, angle));
		}
	}
	const top = at(1);
	if (stage === 3) raster.paint(14, ellipse(top.x + Math.cos(heading(1)) * 6, top.y + Math.sin(heading(1)) * 6, 8, 4.6, heading(1)));
	if (stage === 4) drawBloom(raster, top, droop);
	if (stage === 5) drawCanopy(raster, top, droop);
	return raster;
}

function drawBloom(raster: Raster, top: { x: number; y: number }, droop: boolean): void {
	for (let k = 0; k < 6; k++) {
		const a = (k * Math.PI) / 3 + 0.3;
		raster.paint(droop ? 12 : 15, ellipse(top.x + Math.cos(a) * 7, top.y + Math.sin(a) * 7, 6.2, 3.4, a));
	}
	raster.paint(9, circle(top.x, top.y, 3.6));
}

function drawCanopy(raster: Raster, top: { x: number; y: number }, droop: boolean): void {
	const [sx, sy, shrink] = droop ? [2, 4, 1] : [0, 0, 0];
	const puffs: [number, number, number, number][] = [
		[-11, -2, 11, 10],
		[11, -3, 11, 10],
		[0, -11, 15, 11],
		[-4, -14, 6, 13],
	];
	for (const [dx, dy, r, level] of puffs) raster.paint(level, circle(top.x + dx + sx, top.y + dy + sy, r - shrink));
}
