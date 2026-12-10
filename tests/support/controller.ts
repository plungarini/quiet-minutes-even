import { getTextWidth } from '@evenrealities/pretext';
import { validateEvenHubPageContainer } from '@evenrealities/even_hub_sdk';
import { expect, vi } from 'vitest';
import { Controller, type Ports } from '../../src/core/controller';
import { freshData, type SavedData } from '../../src/core/data';
import { BODY_WIDTH, CARD_WIDTH, HEADER_WIDTH, MAX_LINES, buildView } from '../../src/glasses/screens';
import { pageParams } from '../../src/glasses/render';

export const NOON = Date.parse('2026-12-08T12:00:00Z');

export function setup(offsetMs: number, data: SavedData = { ...freshData(), handledSlot: NOON }) {
	const clock = { t: NOON + offsetMs };
	const room = { join: vi.fn(), leave: vi.fn(), close: vi.fn(), count: 3 as number | null };
	const ports: Ports = {
		now: () => clock.t,
		tz: () => 60,
		room,
		save: vi.fn(),
		report: vi.fn(),
		motion: vi.fn(),
		exit: vi.fn(),
	};
	const c = new Controller(data, ports);
	const advance = (ms: number) => {
		for (let left = ms; left > 0; left -= 250) {
			clock.t += Math.min(250, left);
			c.tick();
		}
	};
	return { c, clock, room, ports, advance };
}

export const assertFits = (c: Controller) => {
	const view = buildView(c);
	const body = view.body.split('\n');
	expect(body.length, view.body).toBeLessThanOrEqual(MAX_LINES);
	for (const line of body) expect(getTextWidth(line), line).toBeLessThanOrEqual(BODY_WIDTH);
	for (const line of [view.header, view.footer]) expect(getTextWidth(line), line).toBeLessThanOrEqual(HEADER_WIDTH);
	const card = view.card?.split('\n') ?? [];
	expect(card.length, view.card ?? '').toBeLessThanOrEqual(MAX_LINES);
	for (const line of card) expect(getTextWidth(line), line).toBeLessThanOrEqual(CARD_WIDTH);
};

/** The page as it is, then with its gesture card, which a tap closes. */
export const checkCard = (c: Controller) => {
	assertFits(c);
	const before = c.state.screen;
	c.showGestures();
	expect(buildView(c).card).toContain('Gestures');
	assertFits(c);
	expect(validateEvenHubPageContainer(pageParams(buildView(c)) as never)).toMatchObject({ valid: true });
	c.input('tap');
	expect(c.state.card).toBeNull();
	expect(c.state.screen).toBe(before);
};

