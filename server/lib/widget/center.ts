import { getTextWidth } from '@evenrealities/pretext';

/** Text containers are left aligned, so a line is centred in `widthPx` with leading spaces. */
export function centered(text: string, widthPx: number): string {
	const space = getTextWidth(' ') || 5;
	return ' '.repeat(Math.max(0, Math.round((widthPx - getTextWidth(text)) / 2 / space))) + text;
}
