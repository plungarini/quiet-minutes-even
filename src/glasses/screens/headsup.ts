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
		frame: 'framed',
		menu: c.canChangeGame() ? 'headsup' : 'headsupSolo',
		header: header(offline ? 'offline' : 'quiet minutes'),
		body: lines([
			`Starts in ${wait}`,
			'',
			game.name,
			game.tagline,
			'',
			headsUp.ready ? '●  Ready' : '[ Tap when ready ]',
		]),
		footer: footer(offline ? `On your own at ${at}` : `Shared minute at ${at}  ·  everyone together`),
	};
}
