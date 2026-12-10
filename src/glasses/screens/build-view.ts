import type { Controller } from '../../core/controller';
import { cardText } from './card';
import { focusView } from './focus';
import { headsUpView } from './headsup';
import { homeView } from './home';
import { minuteView } from './minute';
import { pageOf, type Page } from './page';
import { resultView } from './result';
import { statsView } from './stats';
import type { HudView, PageView } from './types';

function pageView(p: Page): PageView {
	const { s } = p;
	if (s.screen === 'headsup' && s.headsUp) return headsUpView(p);
	if (s.screen === 'minute' && s.minute) return minuteView(p);
	if (s.screen === 'result' && s.result) return resultView(p);
	if (s.screen === 'focus') return focusView(p);
	if (s.screen === 'stats') return statsView(p);
	return homeView(p);
}

/** Everything the glasses show right now, as text. */
export function buildView(c: Controller): HudView {
	return { ...pageView(pageOf(c)), card: cardText(c), wordmark: c.state.screen === 'home' };
}
