import { liveCountText } from '../../../server/shared/copy';
import { MINUTE_MS } from '../../../server/shared/time';
import { bar, row } from '../text';
import { lines, type Page } from './page';
import { MAX_LINES, TITLE_WIDTH, type PageView } from './types';

export function minuteView({ c, s, now, footer }: Page): PageView {
	const minute = s.minute!;
	const t = Math.max(0, now - minute.startsAt);
	const { lines: frame, hideClock } = minute.game.frame(t);
	const left = Math.max(0, Math.ceil((MINUTE_MS - t) / 1000));
	const who = minute.shared ? liveCountText(c.roomCount()) : 'your minute';
	return {
		frame: 'quiet',
		menu: 'minute',
		header: hideClock ? who : row(who, `${left} s`, TITLE_WIDTH),
		body: lines(frame.length < MAX_LINES ? ['', ...frame] : frame),
		footer: footer(hideClock ? '' : bar(t / MINUTE_MS, 24)),
	};
}
