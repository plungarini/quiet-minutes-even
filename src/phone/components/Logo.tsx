import { LETTERS } from '../../core/logo';

// The glasses logo is pixels. On the phone the same shapes are smooth lines of one width, so the
// tail is exactly as thick as the ring (a diagonal of pixels comes out heavier).

const STROKE = 3.5;
const HEIGHT = 30;
/** The ring is 28 across, as on the glasses. */
const RING = 28;

const MARK_PATHS = [
	// pause bars
	'M10.5 9.75V16.25',
	'M17.5 9.75V16.25',
	// tail, through the ring and short of the bars
	'M20.2 20.2L25.8 25.8',
];

/** "UIET MINUTES" after the mark: each letter is its pen strokes, moved into place. */
const { paths: LETTER_PATHS, width: WORD_WIDTH } = (() => {
	const paths: string[] = [];
	let x = 32;
	for (const c of 'UIET MINUTES') {
		if (c === ' ') {
			x += 8;
			continue;
		}
		let right = 0;
		for (const stroke of LETTERS[c]) {
			const points = stroke.split(' ').map((point) => {
				const [px, py] = point.split(',').map(Number);
				right = Math.max(right, px * 1.75);
				return `${x + STROKE / 2 + px * 1.75} ${STROKE / 2 + (py * (RING - STROKE)) / 13}`;
			});
			paths.push(`M${points.join('L')}`);
		}
		x += right + STROKE + 4;
	}
	return { paths, width: x - 4 };
})();

function Logo({ paths, width, height }: { paths: string[]; width: number; height: number }) {
	return (
		<svg
			viewBox={`0 0 ${width} ${HEIGHT}`}
			width={(height * width) / HEIGHT}
			height={height}
			fill="none"
			stroke="currentColor"
			strokeWidth={STROKE}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<circle cx={RING / 2} cy={RING / 2} r={(RING - STROKE) / 2} />
			<path d={paths.join('')} />
		</svg>
	);
}

export const Mark = ({ size }: { size: number }) => <Logo paths={MARK_PATHS} width={HEIGHT} height={size} />;

export const Wordmark = ({ height }: { height: number }) => <Logo paths={[...MARK_PATHS, ...LETTER_PATHS]} width={WORD_WIDTH} height={height} />;
