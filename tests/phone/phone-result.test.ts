import { describe, expect, it } from 'vitest';
import { make } from '../support/leftovers';

describe('phone result', () => {
	it('outlives the glasses result until a new minute or a dismissal', () => {
		const { c, advance } = make(600_000);
		c.takeMinute();
		advance(61_000);
		expect(c.state.screen).toBe('result');
		advance(61_000);
		expect(c.state.screen).toBe('home');
		expect(c.state.result).toBeNull();
		expect(c.state.phoneResult?.counted).toBe(true);
		c.dismissPhoneResult();
		expect(c.state.phoneResult).toBeNull();
		c.takeMinute();
		advance(61_000);
		c.takeMinute();
		expect(c.state.phoneResult).toBeNull();
	});
});
