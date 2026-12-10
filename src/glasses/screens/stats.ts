import { communityText, plural } from '../../../server/shared/copy';
import { lines, type Page } from './page';
import type { PageView } from './types';

export function statsView({ c, s, header, footer, idleMenu }: Page): PageView {
	return {
		frame: 'framed',
		menu: idleMenu,
		header: header('stats'),
		body: lines(
			s.data.total === 0 ?
				['No minutes yet. Take one.']
			:	[
					`Streak: ${plural(c.streak(), 'day')}`,
					`Today: ${c.minutesOn(1)}`,
					`Last 7 days: ${c.minutesOn(7)}`,
					`All time: ${s.data.total}`,
					'',
					`Everyone, 24 h: ${communityText(s.totals)}`,
				],
		),
		footer: footer(''),
	};
}
