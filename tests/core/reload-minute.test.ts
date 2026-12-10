import { describe, expect, it } from 'vitest';
import { type SavedData, freshData, parseData } from '../../src/core/data';
import { NOON, makeClient } from '../support/client-core';

describe('minute survives a reload', () => {
	it('resumes a running shared minute and rejoins the room', () => {
		const first = makeClient(5_000, { ...freshData(), handledSlot: 0 });
		first.c.tick();
		expect(first.c.state.screen).toBe('minute');
		const saved = JSON.parse(JSON.stringify(first.c.state.data)) as SavedData;
		expect(saved.active?.shared).toBe(true);

		const second = makeClient(30_000, parseData(JSON.stringify(saved)));
		expect(second.c.state.screen).toBe('minute');
		expect(second.c.state.minute?.startsAt).toBe(NOON);
		expect(second.room.join).toHaveBeenCalledWith(NOON, saved.uid);
	});

	it('counts a minute that ended while the app was away and shows the result', () => {
		const first = makeClient(5_000, { ...freshData(), handledSlot: 0 });
		first.c.tick();
		const saved = JSON.parse(JSON.stringify(first.c.state.data)) as SavedData;
		const second = makeClient(90_000, parseData(JSON.stringify(saved)));
		expect(second.c.state.screen).toBe('result');
		expect(second.c.state.result?.counted).toBe(true);
		expect(second.ports.report).toHaveBeenCalled();
		expect(second.c.state.data.active).toBeNull();
	});

	it('drops a minute that ended long ago', () => {
		const first = makeClient(5_000, { ...freshData(), handledSlot: 0 });
		first.c.tick();
		const saved = JSON.parse(JSON.stringify(first.c.state.data)) as SavedData;
		const second = makeClient(20 * 60_000, parseData(JSON.stringify(saved)));
		expect(second.c.state.minute).toBeNull();
		expect(second.c.state.data.active).toBeNull();
	});

	it('clears the saved minute when it finishes', () => {
		const { c, clock } = makeClient(5_000, { ...freshData(), handledSlot: 0 });
		c.tick();
		clock.t = NOON + 61_000;
		c.tick();
		expect(c.state.data.active).toBeNull();
	});
});
