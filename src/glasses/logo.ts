import { SMALL_MARK, WORDMARK } from '../core/logo';

// The PNG writer follows birdie/src/hud/home-image.ts: 8-bit greyscale, which the host turns into 4-bit.

/** Short of full white, so the logo does not outshine the text around it. */
const LEVEL: Record<string, number> = { '#': 160, '.': 0 };

function crc32(bytes: Uint8Array): number {
	let c = 0xffffffff;
	for (const byte of bytes) {
		c ^= byte;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	}
	return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
	const out = new Uint8Array(12 + data.length);
	const view = new DataView(out.buffer);
	view.setUint32(0, data.length);
	out.set([...type].map((c) => c.charCodeAt(0)), 4);
	out.set(data, 8);
	view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
	return out;
}

async function png(grid: readonly string[]): Promise<number[]> {
	const width = grid[0].length;
	const header = new Uint8Array(13);
	const view = new DataView(header.buffer);
	view.setUint32(0, width);
	view.setUint32(4, grid.length);
	header[8] = 8; // bit depth; the other fields stay 0: greyscale, no interlace
	// Each scanline starts with filter byte 0 (none).
	const rows = new Uint8Array(grid.flatMap((line) => [0, ...[...line].map((pixel) => LEVEL[pixel])]));
	const packed = new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'));
	const data = new Uint8Array(await new Response(packed).arrayBuffer());
	return [137, 80, 78, 71, 13, 10, 26, 10, ...chunk('IHDR', header), ...chunk('IDAT', data), ...chunk('IEND', new Uint8Array(0))];
}

function image(containerID: number, containerName: string, grid: readonly string[], xPosition: number, yPosition: number) {
	let bytes: Promise<number[]> | null = null;
	return {
		box: { containerID, containerName, xPosition, yPosition, width: grid[0].length, height: grid.length },
		bytes: () => (bytes ??= png(grid)),
	};
}

/** Top right corner of every page, level with the header text. */
export const CORNER_MARK = image(5, 'mark', SMALL_MARK, 544, 9);
/** The home page leaves room for it above its text (see the home layout in session.ts). */
export const HOME_WORDMARK = image(6, 'wordmark', WORDMARK, Math.round((576 - WORDMARK[0].length) / 2), 61);
