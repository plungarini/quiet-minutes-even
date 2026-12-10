import type { Controller } from '../../core/controller';
import { gameById, type GestureRow } from '../../games';

/** The gestures of the page behind the card, and of nothing else. */
export function gestureRows(c: Controller): GestureRow[] {
	const s = c.state;
	switch (s.screen) {
		case 'home':
			return [['Swipe', 'choose'], ['Tap', 'open'], ['Double tap', 'exit']];
		case 'headsup':
			return [...(c.canChangeGame() ? [['Swipe', 'change game'] as GestureRow] : []), ['Tap', "I'm ready"], ['Double tap', 'skip this one']];
		case 'minute': {
			if (!s.minute) return [];
			const rows = s.minute.game.gestures?.() ?? gameById(s.minute.gameId).gestures;
			return [...rows, ['Double tap', 'leave the minute']];
		}
		case 'result':
			return [['Tap', 'done'], ['Double tap', 'home']];
		case 'focus':
			if (s.focusDone) return [['Tap', 'take your minute'], ['Double tap', 'home']];
			if (s.data.focus) return [['Tap', 'end focus'], ['Double tap', 'home']];
			return [['Swipe', 'choose a length'], ['Tap', 'start'], ['Double tap', 'back']];
		case 'stats':
			return [['Tap', 'back'], ['Double tap', 'back']];
	}
}
