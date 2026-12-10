import { describe, expect, it } from 'vitest';
import { makeClient } from '../support/client-core';

describe('totals status', () => {
	it('goes loading, ready, offline and keeps the last good totals', () => {
		const { c } = makeClient(60_000);
		expect(c.state.totalsStatus).toBe('loading');
		const totals = { today: 5 } as never;
		c.setTotals(totals);
		expect(c.state.totalsStatus).toBe('ready');
		c.setTotals(null);
		expect(c.state.totalsStatus).toBe('offline');
		expect(c.state.totals).toBe(totals);
		c.setTotals(totals);
		expect(c.state.totalsStatus).toBe('ready');
	});
});
