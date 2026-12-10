import { describe, expect, it, vi } from 'vitest';
import { type EvenAppBridge } from '@evenrealities/even_hub_sdk';
import { HOUR_MS } from '../../server/shared/time';
import { freshData } from '../../src/core/data';
import { GAMES } from '../../src/games';
import { HudSession } from '../../src/glasses/render';
import { buildView } from '../../src/glasses/screens';
import { NOON, assertFits, checkCard, setup } from '../support/controller';

describe('the shared minute', () => {
	it('withdraws when the phone wakes too late after the heads-up', () => {
		const { c, clock, room } = setup(HOUR_MS - 59_000);
		c.tick();
		clock.t = NOON + HOUR_MS + 20_000;
		c.tick();
		expect(c.state.screen).toBe('home');
		expect(c.state.headsUp).toBeNull();
		expect(room.leave).toHaveBeenCalled();
	});

	it('offers another game when the offered one is switched off', () => {
		const { c } = setup(HOUR_MS - 59_000);
		c.tick();
		const offered = c.state.headsUp!.gameId;
		c.updateSettings({ disabledGames: [offered] });
		expect(c.state.headsUp!.gameId).not.toBe(offered);
		expect(c.state.data.bag).not.toContain(offered);
	});

	it('shows only the progress bar under every game that keeps the clock', () => {
		const { c, advance } = setup(10 * 60_000);
		for (const id of GAMES.map((g) => g.id).filter((id) => id !== 'time-sense')) {
			c.takeMinute(id);
			for (let i = 0; i < 4; i++) {
				expect(buildView(c).footer.trim()).toMatch(/^[━─]+$/);
				checkCard(c);
				advance(12_000);
			}
			c.back();
		}
	});

	it('hides the countdown and the bar while time sense is being played, upgrading in place', async () => {
		const bridge = {
			createStartUpPageContainer: vi.fn().mockResolvedValue(0),
			rebuildPageContainer: vi.fn().mockResolvedValue(true),
			textContainerUpgrade: vi.fn().mockResolvedValue(true),
			updateImageRawData: vi.fn().mockResolvedValue('success'),
		};
		const session = new HudSession(bridge as unknown as EvenAppBridge);
		const render = async () => {
			session.render(buildView(c));
			await new Promise((resolve) => setTimeout(resolve));
		};
		const { c, advance } = setup(10 * 60_000);
		c.takeMinute('time-sense');
		await render();
		for (const step of [0, 3_000, 7_000]) {
			advance(step);
			expect(buildView(c).header).toBe('your minute');
			expect(buildView(c).footer).toBe(' ');
			checkCard(c);
		}
		c.input('tap');
		await render();
		expect(buildView(c).body).toContain('You tapped at 7.0 s');
		expect(buildView(c).header).toBe('your minute');
		advance(46_000); // past the last round the clock is back
		await render();
		expect(buildView(c).header).toMatch(/ \d+ s$/);
		expect(buildView(c).footer.trim()).toMatch(/^[━─]+$/);
		expect(bridge.rebuildPageContainer).not.toHaveBeenCalled();
		expect(bridge.textContainerUpgrade.mock.calls.map(([u]) => u.containerName)).toContain('footer');
	});

	it('gives a heads-up, runs on the hour, counts it and reports the room size', () => {
		const { c, room, ports, advance } = setup(HOUR_MS - 90_000);
		advance(10_000);
		expect(c.state.screen).toBe('home');
		advance(25_000);
		expect(c.state.screen).toBe('headsup');
		expect(room.join).toHaveBeenCalledWith(NOON + HOUR_MS, c.state.data.uid);
		assertFits(c);
		advance(56_000);
		expect(c.state.screen).toBe('minute');
		expect(buildView(c).header).toContain('you and 2 others');
		advance(60_000);
		expect(c.state.screen).toBe('result');
		expect(c.state.result).toMatchObject({ counted: true, n: 3, shared: true });
		expect(buildView(c).body).toContain('You and 2 others');
		expect(c.streak()).toBe(1);
		expect(ports.report).toHaveBeenCalledOnce();
		assertFits(c);
	});

	it('lets a late opener join within fifteen seconds only', () => {
		expect(run(HOUR_MS + 10_000).c.state.screen).toBe('minute');
		expect(run(HOUR_MS + 20_000).c.state.screen).toBe('home');
		function run(offset: number) {
			const s = setup(offset, freshData());
			s.c.tick();
			return s;
		}
	});

	it('skips with a double tap and does not offer that hour again', () => {
		const { c, room, advance } = setup(HOUR_MS - 59_000);
		c.tick();
		c.input('doubleTap');
		expect(c.state.screen).toBe('home');
		expect(room.leave).toHaveBeenCalled();
		advance(70_000);
		expect(c.state.screen).toBe('home');
	});

	it('does not count a minute that was left', () => {
		const { c, ports, advance } = setup(10 * 60_000);
		c.takeMinute();
		advance(30_000);
		c.input('doubleTap');
		expect(c.state.screen).toBe('home');
		expect(c.state.data.total).toBe(0);
		expect(ports.report).not.toHaveBeenCalled();
	});

	it('still completes when the phone slept past the end', () => {
		const { c, clock } = setup(10 * 60_000);
		c.takeMinute();
		clock.t += 5 * 60_000;
		c.tick();
		expect(c.state.screen).toBe('result');
		expect(c.state.data.total).toBe(1);
	});

	it('offers a different game every time', () => {
		const { c, advance } = setup(2 * 60_000);
		const played: string[] = [];
		for (let i = 0; i < 6; i++) {
			c.takeMinute();
			played.push(c.state.minute!.gameId);
			advance(60_000);
			c.input('tap');
		}
		expect(new Set(played).size).toBe(6);
	});
});
