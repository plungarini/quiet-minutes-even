import { getTextWidth } from '@evenrealities/pretext';

const SPACE = getTextWidth(' ') || 5;
const SAFETY_PX = 4;

const pad = (px: number) => (px > 0 ? ' '.repeat(Math.floor(px / SPACE)) : '');

export function centre(text: string, width: number): string {
	return text ? pad((width - SAFETY_PX - getTextWidth(text)) / 2) + text : '';
}

export function row(left: string, right: string, width: number): string {
	const gap = width - SAFETY_PX - getTextWidth(left) - getTextWidth(right);
	return `${left}${pad(gap) || ' '}${right}`;
}

/** Spaces that take up about the width of "[ ", so a label stays put when it gains its brackets. */
const BRACKET_SPACES = Math.round(getTextWidth('[ ') / SPACE);

/** A selectable list, each label centred on its own line, the selected one in brackets. */
export function choices(labels: readonly string[], cursor: number, width: number): string[] {
	return labels.map((label, i) => {
		const line = centre(label, width);
		if (i !== cursor) return line;
		return `${' '.repeat(Math.max(0, line.length - label.length - BRACKET_SPACES))}[ ${label} ]`;
	});
}

export function bar(progress: number, cells = 16): string {
	const filled = Math.max(0, Math.min(cells, Math.round(progress * cells)));
	return '━'.repeat(filled) + '─'.repeat(cells - filled);
}
