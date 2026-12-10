import type { Controller } from '../../core/controller';
import { centre, choices } from '../text';
import { gestureRows } from './gesture-rows';
import { CARD_WIDTH } from './types';

/** The text of the window in front of the page, or null when none is open. */
export function cardText(c: Controller): string | null {
	const { card } = c.state;
	if (!card) return null;
	const middle = (text: string) => centre(text, CARD_WIDTH);
	if (card.kind === 'endFocus') {
		return [middle('End focus?'), '', ...choices(['No', 'Yes'], card.yes ? 1 : 0, CARD_WIDTH)].join('\n');
	}
	return [middle('Gestures'), '', ...gestureRows(c).map(([label, value]) => middle(`${label}: ${value}`))].join('\n');
}
