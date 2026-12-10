import { describe, expect, it } from 'vitest';
import { devClockShift } from '../../src/app/dev-clock';
import { NOON } from '../support/leftovers';

describe('dev clock', () => {
	const store = () => {
		const m = new Map<string, string>();
		return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
	};
	it('keeps the same shift across reloads of the same value, and recomputes for another', () => {
		const storage = store();
		const first = devClockShift('14:59:30', NOON, storage)!;
		expect(NOON + first).toBe(new Date(NOON).setHours(14, 59, 30, 0));
		expect(devClockShift('14:59:30', NOON + 20_000, storage)).toBe(first);
		expect(devClockShift('10:00:00', NOON + 20_000, storage)).not.toBe(first);
		expect(devClockShift(null, NOON, storage)).toBeNull();
	});
});
