import { MAX_SAVED_GESTURES } from '../data';
import { FOCUS_MINUTES, HOME_ITEMS } from './constants';
import type { Controller } from './controller';
import { cardContext, type Env } from './env';
import type { Card, Gesture } from './types';

const wrap = (value: number, length: number) => (value + length) % length;

/**
 * Sends a gesture to whatever has the focus: a card, or the current page. Returns true when it changed state
 * inline and the caller still has to announce it; the commands it calls announce themselves.
 */
export function routeInput(c: Controller, env: Env, gesture: Gesture): boolean {
	const s = env.state;
	if (s.card) return cardInput(c, env, s.card, gesture);
	if (gesture === 'doubleTap') {
		if (s.screen === 'home') env.ports.exit();
		else c.back();
		return false;
	}
	const step = gesture === 'down' ? 1 : gesture === 'up' ? -1 : 0;

	switch (s.screen) {
		case 'home':
			if (step) s.cursor = wrap(s.cursor + step, HOME_ITEMS.length);
			else if (gesture === 'tap') {
				const item = HOME_ITEMS[s.cursor];
				if (item === 'take') c.takeMinute();
				else c.open(item);
				return false;
			}
			break;
		case 'focus':
			if (s.focusDone) {
				if (gesture === 'tap') {
					c.endFocus();
					c.takeMinute();
					return false;
				}
			} else if (s.data.focus) {
				if (gesture === 'tap') s.card = { kind: 'endFocus', yes: false, context: cardContext(s) };
			} else if (step) s.cursor = wrap(s.cursor + step, FOCUS_MINUTES.length);
			else if (gesture === 'tap') {
				c.startFocus(FOCUS_MINUTES[s.cursor]);
				return false;
			}
			break;
		case 'headsup':
			if (step) {
				c.changeGame();
				return false;
			}
			if (gesture === 'tap' && s.headsUp) s.headsUp.ready = true;
			break;
		case 'minute':
			if (s.minute && s.data.active) {
				const t = env.now() - s.minute.startsAt;
				s.minute.game.input?.(gesture, t);
				const saved = s.data.active.gestures;
				if (saved.length < MAX_SAVED_GESTURES) {
					saved.push({ gesture, t: Math.max(0, Math.round(t)) });
					env.persist();
				}
			}
			break;
		case 'result':
		case 'stats':
			if (gesture === 'tap') {
				c.open('home');
				return false;
			}
			break;
	}
	return true;
}

/** A card takes every gesture: nothing reaches the page behind it. */
function cardInput(c: Controller, env: Env, card: Card, gesture: Gesture): boolean {
	// The end of a long press is not a gesture of its own.
	if (gesture === 'holdEnd') return false;
	if (card.kind === 'endFocus') {
		if (gesture === 'holdStart') return false;
		if (gesture === 'up' || gesture === 'down') {
			card.yes = !card.yes;
			return true;
		}
		if (gesture === 'tap' && card.yes) {
			env.state.card = null;
			c.endFocus();
			return false;
		}
	}
	c.closeCard();
	return false;
}
