import { describe, expect, it } from 'vitest';
import { HOUR_MS } from '../../server/shared/time';
import { setup } from '../support/controller';

describe('crossing over', () => {
	it('lets a result clear itself during a focus block', () => {
		const { c, advance } = setup(600_000);
		c.startFocus(25);
		c.takeMinute();
		advance(61_000);
		expect(c.state.screen).toBe('result');
		advance(60_500);
		expect(c.state.screen).toBe('home');
		expect(c.state.data.focus).not.toBeNull();
	});
	it('withdraws from the shared minute when a game is picked during the heads-up', () => {
		const { c, room, advance } = setup(HOUR_MS - 90_000);
		advance(35_000);
		expect(c.state.screen).toBe('headsup');
		c.takeMinute('breathe');
		expect(room.leave).toHaveBeenCalled();
		expect(c.state.minute).toMatchObject({ shared: false, gameId: 'breathe' });
	});
	it('clears a finished focus block once the minute after it is done', () => {
		const { c, advance } = setup(600_000);
		c.startFocus(25);
		advance(25 * 60_000 + 500);
		expect(c.state.focusDone).toBe(true);
		c.takeMinute('breathe');
		advance(61_000);
		expect(c.state.screen).toBe('result');
		expect(c.state.data.focus).toBeNull();
	});
});
