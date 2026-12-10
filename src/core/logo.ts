/**
 * The logo as pixels, drawn for the glasses; the phone draws the same shapes as smooth lines.
 * `#` is lit, `.` is empty (see-through on the glasses). One grid pixel is one glasses pixel.
 */

type Point = readonly [number, number];

function canvas(width: number, height: number) {
	const pixels = Array.from({ length: height }, () => Array<string>(width).fill('.'));
	const dot = (x: number, y: number, size: number) => {
		for (let j = y; j < y + size; j++) for (let i = x; i < x + size; i++) if (pixels[j]?.[i]) pixels[j][i] = '#';
	};
	/** A pen stroke through the points; each point is the top left of a square nib `size` wide. */
	const line = (points: readonly Point[], size: number) => {
		for (let i = 1; i < points.length; i++) {
			const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
			const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
			for (let s = 0; s <= steps; s++) dot(Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps), size);
		}
	};
	return { dot, line, rows: () => pixels.map((row) => row.join('')) };
}

/**
 * A pause sign inside the minute, with the tail that makes it a "Q". The tail is only a nudge: any longer
 * and it reads as a search icon. `ring` is the diameter of the circle and `stroke` the width of its lines.
 */
function mark(size: number, ring: number, stroke: number): string[] {
	const art = canvas(size, size);
	const r = ring / 2;
	for (let y = 0; y < ring; y++)
		for (let x = 0; x < ring; x++) {
			const d = Math.hypot(x + 0.5 - r, y + 0.5 - r);
			if (d < r && d >= r - stroke) art.dot(x, y, 1);
		}
	const gap = 2 * Math.round(ring / 14);
	// The bars are short and sit one pixel high, which leaves the tail room to come inside.
	const tall = 2 * Math.round(ring * 0.18);
	const top = (ring - tall) / 2 - 1;
	const left = (ring - gap) / 2 - stroke;
	for (const x of [left, left + stroke + gap]) for (let y = top; y <= top + tall - stroke; y++) art.dot(x, y, stroke);
	// Through the ring, starting inside it: a tail only outside reads as a search icon.
	const from = Math.round(ring * 0.68);
	const to = ring - stroke + 1;
	art.line([[from, from], [to, to]], stroke);
	return art.rows();
}

/** The corner of every glasses page: as tall as the header's text. */
export const SMALL_MARK: readonly string[] = mark(20, 18, 2);
export const MARK: readonly string[] = mark(32, 28, 3);

/** The letters after the "Q" as pen strokes, on a box 10 wide and 14 tall. */
export const LETTERS: Record<string, readonly string[]> = {
	U: ['0,0 0,11 2,13 7,13 9,11 9,0'],
	I: ['0,0 4,0', '2,0 2,13', '0,13 4,13'],
	E: ['9,0 0,0 0,13 9,13', '0,6 7,6'],
	T: ['0,0 8,0', '4,0 4,13'],
	M: ['0,13 0,0 4,6 5,6 9,0 9,13'],
	N: ['0,13 0,0 9,13 9,0'],
	S: ['9,1 8,0 2,0 0,2 0,4 2,6 7,6 9,8 9,11 7,13 1,13 0,12'],
};

const STROKE = 3;

/** One letter, as tall as the ring of the large mark. */
function letter(strokes: readonly string[]): string[] {
	const paths = strokes.map((stroke) =>
		stroke.split(' ').map((point): Point => {
			const [x, y] = point.split(',').map(Number);
			return [Math.round(x * 1.75), Math.round((y * (28 - STROKE)) / 13)];
		}),
	);
	const art = canvas(Math.max(...paths.flat().map(([x]) => x)) + STROKE, MARK.length);
	for (const path of paths) art.line(path, STROKE);
	return art.rows();
}

/** "QUIET MINUTES", where the "Q" is the mark itself. */
export const WORDMARK: readonly string[] = (() => {
	const space = MARK.map(() => '....');
	const glyphs = [...'UIET MINUTES'].map((c) => (c === ' ' ? space : letter(LETTERS[c])));
	return MARK.map((line, y) => line + glyphs.map((glyph) => glyph[y]).join('....'));
})();
