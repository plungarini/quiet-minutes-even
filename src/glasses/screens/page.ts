import { clockText, nextSlotStart } from '../../../server/shared/time';
import type { Controller, State } from '../../core/controller';
import type { MenuKind } from '../menus';
import { centre, row } from '../text';
import { BODY_WIDTH, HEADER_WIDTH, TITLE_WIDTH } from './types';

/** What every page needs to know about "now", worked out once. */
export interface Page {
	c: Controller;
	s: State;
	now: number;
	tz: number;
	/** Start of the next shared minute. */
	nextAt: number;
	/** The top line: the clock on the left, the title on the right. */
	header(title: string): string;
	footer(text: string): string;
	/** The menu of the pages that are not a minute: it differs while a focus block runs. */
	idleMenu: MenuKind;
}

export function pageOf(c: Controller): Page {
	const s = c.state;
	const now = c.now();
	const tz = c.tz();
	return {
		c,
		s,
		now,
		tz,
		nextAt: nextSlotStart(now),
		header: (title) => row(clockText(now, tz), title, TITLE_WIDTH),
		footer: (text) => centre(text, HEADER_WIDTH) || ' ',
		idleMenu: s.data.focus && !s.focusDone ? 'focusing' : 'idle',
	};
}

/** Centres each line in the body; an empty body still needs one space to draw. */
export const lines = (items: string[]) => items.map((l) => centre(l, BODY_WIDTH)).join('\n') || ' ';
