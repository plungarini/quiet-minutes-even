import { describe, expect, it } from 'vitest';
import { liveCountText, resultCountText } from '../../server/shared/copy';
import { computeStreak } from '../../server/shared/streak';
import { clockText, dayKey, nextSlotStart, shiftDay } from '../../server/shared/time';
import { refillBag, skipOffer } from '../../src/core/rotation';

const days = (...offsets: number[]) => offsets.map((o) => shiftDay('2026-12-20', -o));

describe('streak', () => {
	it('is zero with no minutes', () => expect(computeStreak([], '2026-12-20')).toBe(0));
	it('counts consecutive days', () => expect(computeStreak(days(0, 1, 2), '2026-12-20')).toBe(3));
	it('is not broken by today still being open', () => expect(computeStreak(days(1, 2), '2026-12-20')).toBe(2));
	it('forgives one missed day', () => expect(computeStreak(days(0, 1, 3, 4), '2026-12-20')).toBe(4));
	it('forgives yesterday', () => expect(computeStreak(days(2, 3), '2026-12-20')).toBe(2));
	it('breaks on two missed days in a row', () => expect(computeStreak(days(0, 3, 4), '2026-12-20')).toBe(1));
	it('forgives only one miss in seven days', () => expect(computeStreak(days(0, 2, 4, 5), '2026-12-20')).toBe(2));
	it('forgives again after seven days', () => expect(computeStreak(days(0, 2, 3, 4, 5, 6, 7, 8, 10), '2026-12-20')).toBe(9));
});

describe('time', () => {
	const at = Date.parse('2026-12-08T13:10:00Z');
	it('finds the next top of the hour', () => expect(new Date(nextSlotStart(at)).toISOString()).toBe('2026-12-08T14:00:00.000Z'));
	it('formats in the wearer time zone', () => {
		expect(clockText(at, 60)).toBe('14:10');
		expect(dayKey(Date.parse('2026-12-08T23:30:00Z'), 60)).toBe('2026-12-09');
	});
});

describe('count wording never invents people', () => {
	it('says offline when unknown', () => {
		expect(liveCountText(null)).toBe('offline');
		expect(resultCountText(null)).toContain('Offline');
	});
	it('stays plain when small', () => {
		expect(liveCountText(1)).toBe('just you so far');
		expect(resultCountText(3)).toBe('You and 2 others');
		expect(resultCountText(41)).toBe('You were one of 41');
	});
});

describe('rotation', () => {
	const all = ['a', 'b', 'c', 'd'];
	it('deals every game once before repeating, never twice in a row', () => {
		let bag: string[] = [];
		let last: string | null = null;
		const dealt: string[] = [];
		for (let i = 0; i < 400; i++) {
			bag = refillBag(bag, all, last);
			last = bag.shift()!;
			dealt.push(last);
		}
		for (let i = 0; i < dealt.length; i += 4) expect(new Set(dealt.slice(i, i + 4)).size).toBe(4);
		expect(dealt.some((g, i) => g === dealt[i + 1])).toBe(false);
	});
	it('offers a different game when skipped, even from a bag of one', () => {
		expect(skipOffer(['a', 'b'], all)[0]).toBe('b');
		expect(skipOffer(['a'], all)[0]).not.toBe('a');
		expect(skipOffer(['a'], ['a'])).toEqual(['a']);
	});
	it('drops games that were switched off', () => expect(refillBag(['a', 'b'], ['b'], null)).toEqual(['b']));
});
