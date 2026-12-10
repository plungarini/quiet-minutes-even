import { clockText } from '../../../server/shared/time';
import { FOCUS_MINUTES } from '../../core/controller';
import { centre, choices } from '../text';
import { lines, type Page } from './page';
import { BODY_WIDTH, type PageView } from './types';

export function focusView({ s, now, tz, nextAt, header, footer }: Page): PageView {
	const focus = s.data.focus;
	if (s.focusDone) {
		return {
			frame: 'framed',
			menu: 'idle',
			header: header('focus'),
			body: lines(['', 'Focus done.', '', 'Tap to take your minute', `or join the ${clockText(nextAt, tz)} shared minute`]),
			footer: footer(''),
		};
	}
	if (focus) {
		// Only the top line, and in whole minutes, so nothing moves while you work.
		const left = Math.max(1, Math.ceil((focus.endsAt - now) / 60_000));
		return { frame: 'quiet', menu: 'focusing', header: header(`focus  ·  ${left} min left`), body: ' ', footer: ' ' };
	}
	return {
		frame: 'framed',
		menu: 'idle',
		header: header('focus'),
		body: ['', centre('Focus for how long?', BODY_WIDTH), '', ...choices(FOCUS_MINUTES.map((m) => `${m} minutes`), s.cursor, BODY_WIDTH)].join('\n'),
		footer: footer(''),
	};
}
