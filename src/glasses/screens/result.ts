import { plural, resultCountText } from '../../../server/shared/copy';
import { lines, type Page } from './page';
import type { PageView } from './types';

export function resultView({ c, s, header, footer, idleMenu }: Page): PageView {
	const r = s.result!;
	return {
		frame: 'framed',
		menu: idleMenu,
		header: header('quiet minutes'),
		body: lines([
			'',
			r.counted ? 'Minute complete' : 'Joined too late to count',
			// "Offline: your minute still counts" would contradict a minute that did not count.
			!r.shared ? 'A minute just for you' : r.counted || r.n !== null ? resultCountText(r.n) : '',
			r.summary,
			'',
			`Streak ${plural(c.streak(), 'day')}  ·  ${c.minutesOn(1)} today`,
		]),
		footer: footer(''),
	};
}
