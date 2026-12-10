import { describe, expect, it, vi } from 'vitest';
import { getTextWidth, measureTextWrap } from '@evenrealities/pretext';
import { readFileSync } from 'node:fs';
import app from '../../server/index';
import { widgetText } from '../../server/lib/glance';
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

	const render = (response: Record<string, string>) => {
		const data = Object.fromEntries(Object.entries(manifest.data.responseMap as Record<string, string>).map(([key, path]) => [key, response[path.slice(2)]]));
		for (const view of ['card', 'expanded']) {
			for (const box of layout[view].textObject as Box[]) {
				const binding = manifest.bindings[box.containerName];
				const text: string = binding ? data[binding.from.replace('data.', '')] : box.content;
				expect(text, `${view}/${box.containerName}`).toBeTruthy();
				expect(Buffer.byteLength(text)).toBeLessThanOrEqual(512);
				expect(measureTextWrap(text, box.width).height, `${view}/${box.containerName}: "${text}" ${getTextWidth(text)}px`).toBeLessThanOrEqual(box.height);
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
		const response = await request({ 'qm.tz': '60', 'qm.streak': '3', 'qm.afterMiss': '3', 'qm.lastDay': '2026-12-07', 'qm.reminders': '9,13,17' });
		expect(response).toMatchObject({ next: 'Shared minute 13:00', streak: 'Streak 3 days', reminders: 'Reminders 09:00  13:00  17:00' });
		render(response);
		render(await request({}));
		render(await request({ 'qm.tz': '0', 'qm.streak': '0', 'qm.lastDay': 'none', 'qm.reminders': 'none' }));
	});

	it('fits extreme values', () => {
		const huge = { minutes24h: 99_999_999, people24h: 99_999_999, minutes7d: 99_999_999 };
		for (const reminders of ['20,20,20,20', Array.from({ length: 24 }, (_, h) => h).join(',')]) {
			render(widgetText(new URLSearchParams({ tz: '-840', streak: '999999', afterMiss: '999999', lastDay: '2026-12-07', reminders }), huge, Date.now()));
		}
	});

	it('has default data within the 32 byte initial budget', () => {
		render(manifest.defaultData.response);
		for (const text of Object.values(manifest.defaultData.response as Record<string, string>)) expect(Buffer.byteLength(text)).toBeLessThanOrEqual(32);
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
