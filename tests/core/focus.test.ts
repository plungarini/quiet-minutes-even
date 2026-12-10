import { describe, expect, it } from 'vitest';
import { parseData } from '../../src/core/data';
import { buildView } from '../../src/glasses/screens';
import { assertFits, setup } from '../support/controller';

describe('focus', () => {
	it('keeps shared minutes quiet until it ends', () => {
		const { c, ports, advance } = setup(50 * 60_000);
		c.startFocus(25);
		advance(11 * 60_000);
		expect(c.state.screen).toBe('focus');
		assertFits(c);
		advance(14 * 60_000);
		expect(c.state.focusDone).toBe(true);
		assertFits(c);
		c.input('tap');
		expect(c.state.screen).toBe('minute');
		expect(c.state.data.focus).toBeNull();
	});

	it('announces a finished block only once', () => {
		const first = setup(10 * 60_000);
		first.c.startFocus(25);
		first.advance(25 * 60_000 + 500);
		const second = setup(40 * 60_000, parseData(JSON.stringify(first.c.state.data)));
		second.c.tick();
		expect(second.c.state).toMatchObject({ screen: 'home', focusDone: true });
	});

	it('asks before ending early, with No as the default', () => {
		const { c } = setup(10 * 60_000);
		c.startFocus(50);
		c.input('tap');
		expect(buildView(c).card).toContain('End focus?');
		expect(buildView(c).card).toContain('[ No ]');
		assertFits(c);
		c.input('tap'); // No
		expect(c.state).toMatchObject({ card: null, screen: 'focus' });
		c.input('tap');
		c.input('down');
		expect(buildView(c).card).toContain('[ Yes ]');
		c.input('doubleTap');
		expect(c.state).toMatchObject({ card: null, screen: 'focus' });
		expect(c.state.data.focus).not.toBeNull();
		c.input('tap');
		c.input('up');
		c.input('tap');
		expect(c.state.data.focus).toBeNull();
		expect(c.state.screen).toBe('home');
	});

	it('drops the question when the block finishes underneath it', () => {
		const { c, advance } = setup(10 * 60_000);
		c.startFocus(25);
		c.input('tap');
		advance(25 * 60_000 + 500);
		expect(c.state).toMatchObject({ card: null, focusDone: true });
	});

	it('survives a restart', () => {
		const first = setup(10 * 60_000);
		first.c.startFocus(25);
		const restored = parseData(JSON.stringify(first.c.state.data));
		const second = setup(12 * 60_000, restored);
		expect(second.c.state.screen).toBe('focus');
	});
});
