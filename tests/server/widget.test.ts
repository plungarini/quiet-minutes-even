import { describe, expect, it, vi } from 'vitest';
import { getTextWidth, measureTextWrap } from '@evenrealities/pretext';
import { readFileSync } from 'node:fs';
import app from '../../server/index';
import { widgetData } from '../../server/lib/glance';
import { RID, at, column, env, minute, poll, register } from '../support/backend';
import { useBackend } from '../support/backend';

vi.mock('cloudflare:workers', () => ({
	DurableObject: class {
		constructor(
			protected ctx: unknown,
			protected env: unknown,
		) {}
	},
}));

useBackend();

describe('widget, as the Even Realities App uses it', () => {
	const read = (name: string) => JSON.parse(readFileSync(new URL(`../../public/widget/${name}`, import.meta.url), 'utf8'));
	const manifest = read('manifest.json');
	const layout = read(manifest.layout);
	type Box = { containerName: string; width: number; height: number; content: string };

	type Image = { containerName: string; width: number; height: number };
	/** Width and height straight from the BMP header, so the check does not depend on a decoder. */
	const bmpSize = (base64: string) => {
		const bytes = Buffer.from(base64, 'base64');
		expect(bytes.subarray(0, 2).toString()).toBe('BM');
		return { width: bytes.readInt32LE(18), height: bytes.readInt32LE(22), length: bytes.length };
	};

	const render = (response: Record<string, string>) => {
		const data = Object.fromEntries(Object.entries(manifest.data.responseMap as Record<string, string>).map(([key, path]) => [key, response[path.slice(2)]]));
		for (const view of ['card', 'expanded']) {
			for (const box of layout[view].textObject as Box[]) {
				const binding = manifest.bindings[box.containerName];
				const text: string = binding ? data[binding.from.replace('data.', '')] : box.content;
				expect(text, `${view}/${box.containerName}`).toBeTruthy();
				expect(Buffer.byteLength(text)).toBeLessThanOrEqual(512);
				const lines = text.split('\n').map((line) => measureTextWrap(line, box.width).height);
				expect(lines.reduce((a, b) => a + b, 0), `${view}/${box.containerName}: "${text}" ${getTextWidth(text)}px`).toBeLessThanOrEqual(box.height);
			}
			for (const box of layout[view].imageObject as Image[]) {
				const size = bmpSize(data[manifest.bindings[box.containerName].from.replace('data.', '')]!);
				expect([size.width, size.height], `${view}/${box.containerName}`).toEqual([box.width, box.height]);
			}
		}
	};

	/** Config values come from SDK storage under the manifest's keys; a missing one is left out. */
	const request = async (storage: Record<string, string>) => {
		const url = new URL(manifest.data.request.url);
		for (const [param, { from }] of Object.entries(manifest.data.request.query as Record<string, { from: string }>)) {
			const value = storage[manifest.config[from.replace('config.', '')].source.localStorage];
			if (value !== undefined) url.searchParams.set(param, value);
		}
		const response = await app.request(url.pathname + url.search, { headers: { Accept: 'application/json', 'X-EvenHub-Plugin-Version': '1.0.0' } }, env);
		expect(response.status).toBe(200);
		return (await response.json()) as Record<string, string>;
	};

	it('maps the stored values into text that fits both views', async () => {
		at('2026-12-08T11:30:00Z');
		const response = await request({ 'qm.tz': '60', 'qm.streak': '3', 'qm.afterMiss': '3', 'qm.lastDay': '2026-12-07', 'qm.reminders': '9,13,17' });
		expect(response).toMatchObject({ nextLabel: 'Next minute', next: '13:00', streak: '3-day streak', streakNote: 'Today is open' });
		expect(Buffer.byteLength(JSON.stringify(response))).toBeLessThan(256 * 1024);
		render(response);
		render(await request({}));
		render(await request({ 'qm.tz': '0', 'qm.streak': '0', 'qm.lastDay': 'none', 'qm.reminders': 'none' }));
	});

	it('uses the same container ids and names in both views, within the limits', () => {
		// Same ids everywhere; names too, except the full-width rules, which need their own text.
		const ids = (view: string) => [...layout[view].textObject, ...layout[view].imageObject].map((b: { containerID: number; containerName: string }) => `${b.containerID}:${b.containerName.replace(/Wide$/, '')}`);
		expect(ids('expanded')).toEqual(ids('card'));
		for (const view of ['card', 'expanded']) {
			expect(layout[view].textObject.length).toBeLessThanOrEqual(8);
			expect(layout[view].imageObject.length).toBeLessThanOrEqual(4);
			for (const b of [...layout[view].textObject, ...layout[view].imageObject] as { containerName: string; xPosition: number; yPosition: number; width: number; height: number }[]) {
				expect(b.xPosition + b.width, `${view}/${b.containerName} right edge`).toBeLessThanOrEqual(view === 'card' ? 352 : 576);
				expect(b.yPosition + b.height, `${view}/${b.containerName} bottom edge`).toBeLessThanOrEqual(288);
			}
			expect(layout[view].containerTotalNum).toBe(layout[view].textObject.length + layout[view].imageObject.length);
		}
	});

	it('fits extreme values', () => {
		for (const tz of ['-840', '840']) render(widgetData(new URLSearchParams({ tz, streak: '999999', afterMiss: '999999', lastDay: '2026-12-07' }), Date.now()));
	});

	it('has default data within the 32 byte initial budget', () => {
		render(manifest.defaultData.response);
		render(JSON.parse(readFileSync(new URL('../../public/widget/fixture.json', import.meta.url), 'utf8')).response);
		for (const box of layout.card.textObject as Box[]) expect(Buffer.byteLength(manifest.defaultData.response[manifest.bindings[box.containerName].from.replace('data.', '')]), box.containerName).toBeLessThanOrEqual(32);
	});
});

describe('widget states', () => {
	const data = (query: Record<string, string>, iso: string) => widgetData(new URLSearchParams({ tz: '0', ...query }), Date.parse(iso));

	it('says what happens now, and what is left of the streak', () => {
		expect(data({}, '2026-12-08T12:00:30Z')).toMatchObject({ nextLabel: 'Shared minute', next: 'Now' });
		expect(data({}, '2026-12-08T12:10:00Z')).toMatchObject({ nextLabel: 'Next minute', next: '13:00' });
		const done = data({ streak: '5', afterMiss: '5', lastDay: '2026-12-08' }, '2026-12-08T09:00:00Z');
		expect(done).toMatchObject({ streak: '5-day streak', streakNote: 'Today is done' });
		const missed = data({ streak: '5', afterMiss: '2', lastDay: '2026-12-06' }, '2026-12-08T09:00:00Z');
		expect(missed).toMatchObject({ streak: '2-day streak', streakNote: 'Pick it back up today' });
		expect(data({}, '2026-12-08T09:00:00Z')).toMatchObject({ streak: 'No streak yet', streakNote: 'Start one today' });
	});

	it('draws a different plant for each stage and for a missed day', () => {
		const plant = (streak: string, afterMiss = streak, lastDay = '2026-12-08') => data({ streak, afterMiss, lastDay }, '2026-12-08T09:00:00Z').plant;
		const stages = ['0', '1', '3', '7', '14', '30'].map((n) => plant(n));
		expect(new Set(stages).size).toBe(6);
		expect(plant('14', '14', '2026-12-06')).not.toBe(plant('14', '14', '2026-12-07'));
	});

	it('quotes one prompt for everyone during the hour', () => {
		const { prompt } = data({}, '2026-12-08T09:05:00Z');
		expect(prompt.trim()).toMatch(/^".+"$/);
		expect(data({}, '2026-12-08T09:05:00Z').promptWide.trim()).toBe(prompt.trim());
		expect(prompt.length).toBeGreaterThan(prompt.trim().length);
		expect(data({}, '2026-12-08T09:55:00Z').prompt).toBe(prompt);
		expect(data({}, '2026-12-08T10:05:00Z').prompt).not.toBe(prompt);
	});
});

describe('notification cycle', () => {
	it('registers, notifies inside the window once, and stays quiet otherwise', async () => {
		expect(await poll()).toBeNull();
		await register('tz=60&reminders=13,15');

		at('2026-12-08T11:56:59Z');
		expect(await poll()).toBeNull();
		at('2026-12-08T11:57:00Z');
		const first = await poll();
		expect(first).toMatchObject({ available: true, title: 'Quiet Minutes', description: 'Shared minute at 13:00, in 3 min. Open to join.' });
		// Not acknowledged yet (glasses off, say): the same event is offered again.
		at('2026-12-08T11:59:00Z');
		expect((await poll())?.id).toBe(first!.id);
		expect(await poll([first!.id])).toBeNull();
		expect(await poll()).toBeNull();

		at('2026-12-08T12:00:00Z');
		expect(await poll([first!.id])).toBeNull();
		at('2026-12-08T12:58:00Z'); // 14:00 local is not a reminder hour
		expect(await poll()).toBeNull();
		at('2026-12-08T13:58:00Z');
		const second = await poll();
		expect(second?.id).not.toBe(first!.id);
		expect(second?.description).toContain('15:00');
	});

	it('honours each timezone, including half hours, and a changed one', async () => {
		await register('tz=-300&reminders=13', 'new-york-recipient');
		await register('tz=330&reminders=13', 'new-delhi-recipient');
		at('2026-12-08T07:58:00Z'); // 13:30 in Delhi at 08:00Z
		expect((await poll([], 'new-delhi-recipient'))?.description).toContain('13:30');
		expect(await poll([], 'new-york-recipient')).toBeNull();
		at('2026-12-08T17:58:00Z');
		expect((await poll([], 'new-york-recipient'))?.description).toContain('13:00');

		await register('tz=0&reminders=13', 'new-york-recipient');
		expect(await poll([], 'new-york-recipient')).toBeNull();
		await register('tz=0&reminders=none', 'new-delhi-recipient');
		at('2026-12-08T12:58:00Z');
		expect(await poll([], 'new-delhi-recipient')).toBeNull();
	});

	it('answers a junk body or recipient with no notification', async () => {
		await register('tz=0&reminders=12', 'short');
		expect(column('SELECT rid FROM recipients')).toEqual([]);
		at('2026-12-08T11:58:00Z');
		for (const body of ['null', 'nope', '7', '{"receivedIds":"x"}']) {
			const response = await app.request('/notifications', { method: 'POST', headers: { 'X-EvenHub-Recipient-Id': RID }, body }, env);
			expect([response.status, await response.json()], body).toEqual([200, { notification: null }]);
		}
	});
});

describe('notification acknowledgement', () => {
	it('honours every acknowledged id, not only the last', async () => {
		await register('tz=0&reminders=12');
		at('2026-12-08T11:58:00Z');
		const id = (await poll())!.id;
		// Newest first: the id this poll offers is not the last in the list.
		expect(await poll(['qm-9999999', id, 'qm-1'])).toBeNull();
		expect(await poll()).toBeNull();
		expect(column(`SELECT acked FROM recipients WHERE rid = '${RID}'`)[0]).toBe(`qm-9999999,${id},qm-1`);
	});
});
