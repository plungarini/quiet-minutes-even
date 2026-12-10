import { describe, expect, it } from 'vitest';
import { shareText } from '../../src/phone/lib/share';

const at = Date.parse('2026-12-10T14:00:10Z');
const CALL = 'Everyone takes a minute together, on the hour. Find Quiet Minutes on Even Hub.';

describe('share text', () => {
	it('names the shared minute, the others and the streak', () => {
		expect(shareText({ at, game: 'breathe', shared: true, n: 13 }, 5, 0)).toBe(`🌱 I took the shared 14:00 quiet minute with 12 others.\n5 days in a row.\n\n${CALL}`);
	});
	it('never claims others it does not know about', () => {
		expect(shareText({ at, game: 'breathe', shared: true, n: null }, 1, 0)).toBe(`🌱 I took the shared 14:00 quiet minute.\n\n${CALL}`);
		expect(shareText({ at, game: 'breathe', shared: true, n: 1 }, 1, 0)).not.toContain('with');
	});
	it('keeps a solo minute solo, in the local time zone', () => {
		expect(shareText({ at, game: 'breathe', shared: false, n: null }, 3, 60)).toBe(`🌱 I took a quiet minute.\n3 days in a row.\n\n${CALL}`);
		expect(shareText({ at, game: 'breathe', shared: true, n: 2 }, 1, 60)).toContain('15:00 quiet minute with 1 other.');
	});
});
