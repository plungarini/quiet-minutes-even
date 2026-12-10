import { clockText } from '../../../server/shared/time';
import { gameById } from '../../games';
import { lines, type Page } from './page';
import type { PageView } from './types';

export function headsUpView({ c, s, now, tz, header, footer }: Page): PageView {
	const headsUp = s.headsUp!;
	const game = gameById(headsUp.gameId);
	const at = clockText(headsUp.startsAt, tz);
	const seconds = Math.max(0, Math.ceil((headsUp.startsAt - now) / 1000));
	const wait = seconds >= 60 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : `${seconds} s`;
	// Only a failed connection means the minute runs on its own; while connecting, say nothing about it.
	const offline = c.connection() === 'offline';
	return {
		frame: 'quiet',
		menu: c.canChangeGame() ? 'headsup' : 'headsupSolo',
		header: header(offline ? 'offline' : 'quiet minutes'),
		body: lines([
			`${offline ? 'Minute' : 'Shared minute'} in ${wait}`,
			offline ? `Starts at ${at}, on your own` : `Starts together at ${at}`,
			game.name,
			game.tagline,
			'',
			headsUp.ready ? `● ready  ·  starts at ${at}` : 'Tap when ready',
		]),
		footer: footer(''),
	};
}
