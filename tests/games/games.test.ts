import { getTextWidth } from '@evenrealities/pretext';
import { describe, expect, it } from 'vitest';
import { GAMES, gameById, type GameGesture } from '../../src/games';
import { BODY_WIDTH } from '../../src/glasses/screens';

const run = (id: string) => gameById(id).create();
const text = (instance: ReturnType<typeof run>, t: number) => instance.frame(t).lines.join('\n');

describe.each(GAMES.map((g) => [g.id, g] as const))('%s', (_id, game) => {
	it('has copy that fits', () => {
		expect(game.tagline.length).toBeLessThanOrEqual(44);
		expect(getTextWidth(game.controls)).toBeLessThan(540);
		expect(game.gestures.length).toBeLessThanOrEqual(3);
	});

	it('fits the HUD at every moment of the minute, with and without input', () => {
		for (const gestures of [[], ['tap', 'holdStart', 'holdEnd', 'up', 'down']] as GameGesture[][]) {
			const instance = game.create();
			for (let t = 0; t <= 60_000; t += 250) {
				if (t % 1_500 === 0) gestures.forEach((g) => instance.input?.(g, t));
				if (gestures.length && game.usesMotion) instance.motion?.(Math.sin(t) * 0.5, Math.cos(t) * 0.5, 1, t);
				const { lines } = instance.frame(t);
				expect(lines.length).toBeLessThanOrEqual(6);
				for (const line of lines) expect(getTextWidth(line)).toBeLessThan(BODY_WIDTH);
			}
			expect(instance.summary().length).toBeGreaterThan(0);
			expect(instance.summary().length).toBeLessThanOrEqual(48);
			expect(getTextWidth(instance.summary())).toBeLessThan(BODY_WIDTH);
		}
	});
});

describe('game behaviour', () => {
	it('breathe follows in 4, hold 2, out 6, hold 2, four times', () => {
		const g = run('breathe');
		expect(text(g, 1_000)).toContain('Starting in 3');
		// The intro is 4 s, then each breath is 14 s.
		expect(text(g, 4_500)).toContain('Breathe in  ·  4');
		expect(text(g, 4_500)).toContain('[ in 4 ]  ·  hold 2  ·  out 6  ·  hold 2');
		expect(text(g, 8_500)).toContain('Hold your breath  ·  2');
		expect(text(g, 10_500)).toContain('Breathe out  ·  6');
		expect(text(g, 16_500)).toContain('Hold  ·  2');
		expect(text(g, 18_500)).toContain('[ in 4 ]');
		// The circle is full while holding and empty after breathing out.
		expect(g.frame(8_500).lines[1]).toContain('●  ●  ●  ●  ●  ●  ●');
		expect(g.frame(17_000).lines[1]).toBe('●');
		expect(g.summary()).toBe('You took four slow breaths');
	});

	it('far gaze moves through its three phases', () => {
		const g = run('far-gaze');
		expect(text(g, 1_000)).toContain('farthest');
		expect(text(g, 10_000)).toContain('Keep looking far away');
		expect(text(g, 25_000)).toContain('Blink');
		expect(text(g, 45_000)).toContain('Follow the dot');
	});

	it('stretch advances with time and taps, and stops at the last move', () => {
		const g = run('stretch');
		expect(text(g, 0)).toContain('Stand up');
		g.input!('tap', 1_000); // too soon after the move began
		expect(text(g, 1_000)).toContain('Stand up');
		g.input!('tap', 6_000);
		expect(text(g, 6_000)).toContain('Roll your shoulders');
		for (let i = 0; i < 10; i++) g.input!('tap', 7_000);
		expect(text(g, 59_000)).toContain('Reach up');
	});

	it('stretch gives a tapped-to move its full fifteen seconds', () => {
		const g = run('stretch');
		g.input!('tap', 14_000);
		expect(text(g, 28_000)).toContain('Roll your shoulders');
		expect(text(g, 29_000)).toContain('Tilt your head');
		expect(text(g, 59_000)).toContain('Reach up');
	});

	it('five senses counts taps and moves on when a set is complete', () => {
		const g = run('five-senses');
		for (let i = 0; i < 5; i++) g.input!('tap', 1_000 + i);
		expect(text(g, 2_000)).toContain('things you can touch');
		expect(g.summary()).toBe('You noticed 5 things around you');
		expect(text(g, 59_000)).toContain('slow breath');
	});

	it('stillness follows the head and recentres on tap', () => {
		const g = run('stillness');
		expect(text(g, 5_000)).toContain('one point');
		expect(g.controls!()).toContain('Nothing to tap');
		g.motion!(0, 0, 1, 5_000);
		g.motion!(0, 0, 1, 6_000);
		expect(text(g, 6_000)).toContain('◎');
		g.motion!(0.4, 0, 1, 6_200);
		const home = g.frame(6_200).lines[2];
		const [before, after] = home.split('○');
		expect(home).toContain('●');
		expect(getTextWidth(before)).toBe(getTextWidth(after));
		expect(text(g, 6_200)).toContain('keep it in the ring');
		expect(text(g, 11_000)).toContain('tap to bring the dot back');
		g.input!('tap', 11_100);
		expect(text(g, 11_100)).toContain('◎');
		expect(text(g, 11_100)).toContain('still 1 s');
		expect(g.summary()).toBe('You held your head still for 1 second');
	});

	it('time sense counts down, then times without showing any clock', () => {
		const g = run('time-sense');
		const ask = 'Tap when you think 7 seconds have passed';
		for (const [t, count] of [[0, 3], [1_000, 2], [2_750, 1]]) {
			expect(g.frame(t)).toEqual({ lines: ['Round 1 of 3', '', ask, '', `Starting in ${count}`], hideClock: true, tapIdle: true });
		}
		g.input!('tap', 2_000); // too early to be a guess
		const timing = g.frame(3_000);
		expect(timing).toEqual({ lines: ['Round 1 of 3', '', '●  GO, timing now  ●', '', ask], hideClock: true });
		expect(g.frame(9_000)).toEqual(timing);
	});

	it('time sense states the tap, the goal and the difference', () => {
		const g = run('time-sense');
		g.input!('tap', 8_500);
		expect(g.frame(8_600)).toEqual({ lines: ['Round 1 of 3', '', 'You tapped at 5.5 s', 'Goal: 7 s', '1.5 s early'], hideClock: true, tapIdle: true });
		expect(g.summary()).toBe('Your time guess was off by 1.5 s');
		g.input!('tap', 24_700); // round 2 began at 11.5 s: 10.2 s after GO
		expect(text(g, 24_800)).toContain('So close');
		expect(g.summary()).toBe('Your time guesses were off by 0.8 s on average');
	});

	it('time sense says when no tap came, and fits all three rounds in the minute', () => {
		const g = run('time-sense');
		expect(g.frame(13_500).lines).toEqual(['Round 1 of 3', '', 'You did not tap', 'Goal: 7 s', 'Time ran out']);
		expect(text(g, 16_500)).toContain('Round 2 of 3');
		expect(text(g, 36_000)).toContain('Round 3 of 3');
		expect(text(g, 55_500)).toContain('Goal: 13 s');
		expect(g.frame(58_500)).toEqual({ lines: ['', '', 'All three rounds done', '', 'Breathe out'], tapIdle: true });
		expect(g.summary()).toBe('No taps this time');
	});
});
