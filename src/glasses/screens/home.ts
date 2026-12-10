import { clockText } from '../../../server/shared/time';
import { plural } from '../../../server/shared/copy';
import { centre, choices } from '../text';
import type { Page } from './page';
import { BODY_WIDTH, type PageView } from './types';

export function homeView({ c, s, now, tz, nextAt, footer, idleMenu }: Page): PageView {
	const secondsAway = Math.max(1, Math.ceil((nextAt - now) / 1000));
	const away = secondsAway < 60 ? `${secondsAway} s` : `${Math.ceil(secondsAway / 60)} min`;
	const focusing = s.data.focus && !s.focusDone;
	const focusLabel = focusing ? `Focus, ${Math.ceil((s.data.focus!.endsAt - now) / 60_000)} min left` : 'Focus';
	const streakLine =
		s.data.total === 0 ? 'One minute to reset. Start any time.'
		: `Streak ${plural(c.streak(), 'day')}  ·  ${c.minutesOn(1)} today`;
	return {
		frame: 'framed',
		menu: idleMenu,
		header: clockText(now, tz),
		body: [centre(streakLine, BODY_WIDTH), '', ...choices(['Take a minute', focusLabel, 'Stats'], s.cursor, BODY_WIDTH)].join('\n'),
		footer: footer(`Next shared minute ${clockText(nextAt, tz)}  ·  in ${away}`),
	};
}
