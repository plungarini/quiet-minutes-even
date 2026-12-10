import { describe, expect, it } from 'vitest';
import { Controller } from '../../src/core/controller';
import { type SavedData, freshData, parseData } from '../../src/core/data';
import { make } from '../support/leftovers';

describe('gestures survive a reload', () => {
	const reload = (c: Controller, at: number) => {
		const saved = JSON.parse(JSON.stringify(c.state.data)) as SavedData;
		return make(at, parseData(JSON.stringify(saved)));
	};
	it('replays the taps into the fresh game', () => {
		const first = make(5_000, { ...freshData(), handledSlot: 0 });
		first.c.tick();
		first.advance(2_000);
		first.c.input('tap');
		first.advance(1_000);
		first.c.input('tap');
		expect(first.c.state.data.active?.gestures).toHaveLength(2);
		const second = reload(first.c, 10_000);
		expect(second.c.state.minute?.game.frame(10_000).lines.join('')).toContain('●  ●  ○  ○  ○');
		second.advance(51_000);
		expect(second.c.state.result?.summary).toContain('2 things');
	});
	it('validates stored gestures and caps them', () => {
		const d = freshData();
		const raw = JSON.stringify({
			...d,
			active: {
				startsAt: 1,
				joinedAt: 1,
				shared: false,
				gameId: 'x',
				gestures: [{ gesture: 'tap', t: 100.4 }, { gesture: 'bogus', t: 1 }, { gesture: 'tap', t: -5 }, { gesture: 'tap', t: 'a' }, null, ...Array.from({ length: 500 }, () => ({ gesture: 'up', t: 5 }))],
			},
		});
		const g = parseData(raw).active!.gestures;
		expect(g[0]).toEqual({ gesture: 'tap', t: 100 });
		expect(g).toHaveLength(200);
		expect(parseData(JSON.stringify({ ...d, active: { startsAt: 1, joinedAt: 1, gameId: 'x' } })).active?.gestures).toEqual([]);
	});
});
