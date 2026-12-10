import { describe, expect, it, vi } from 'vitest';
import { type EvenAppBridge, OsEventTypeList, validateEvenHubPageContainer } from '@evenrealities/even_hub_sdk';
import { getTextWidth } from '@evenrealities/pretext';
import { parseData, readSaved } from '../../src/core/data';
import { readEvent } from '../../src/glasses/input';
import { MENU_ITEMS } from '../../src/glasses/menus';
import { HudSession, pageParams } from '../../src/glasses/render';
import { buildView } from '../../src/glasses/screens';
import { assertFits, setup } from '../support/controller';

describe('gestures and screens', () => {
	it('exits only from home on double tap', () => {
		const { c, ports } = setup(10 * 60_000);
		c.open('stats');
		c.input('doubleTap');
		expect(ports.exit).not.toHaveBeenCalled();
		c.input('doubleTap');
		expect(ports.exit).toHaveBeenCalledOnce();
	});

	it('brackets the selected label without moving the others', () => {
		const { c } = setup(10 * 60_000);
		const items = () => buildView(c).body.split('\n').slice(2);
		const before = items();
		expect(before[0].trim()).toBe('[ Take a minute ]');
		c.input('down');
		const after = items();
		expect(after.map((l) => l.trim())).toEqual(['Take a minute', '[ Focus ]', 'Stats']);
		const labelAt = (line: string) => getTextWidth(line.slice(0, line.search(/[A-Z]/)));
		for (const i of [0, 1, 2]) expect(Math.abs(labelAt(after[i]) - labelAt(before[i]))).toBeLessThanOrEqual(2);
		expect(buildView(c).body).not.toContain('▶');
	});

	it('moves the cursor with swipes and wraps', () => {
		const { c } = setup(10 * 60_000);
		c.input('up');
		expect(c.state.cursor).toBe(2);
		c.input('tap');
		expect(c.state.screen).toBe('stats');
		assertFits(c);
		expect(buildView(c).body).toContain('No minutes yet. Take one.');
		c.state.data.total = 1;
		c.setTotals({ minutes24h: 212, people24h: 41, minutes7d: 900 });
		expect(buildView(c).body).toContain('212 minutes by 41 people');
		c.input('tap');
		c.input('down');
		c.input('tap');
		expect(c.state.screen).toBe('focus');
		assertFits(c);
		c.input('down');
		c.input('tap');
		expect(c.state.data.focus?.minutes).toBe(50);
	});

	it('reads host events, including the omitted zero for a click', () => {
		expect(readEvent({ sysEvent: {} })).toEqual({ kind: 'gesture', gesture: 'tap' });
		expect(readEvent({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } })).toEqual({ kind: 'gesture', gesture: 'doubleTap' });
		expect(readEvent({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } })).toEqual({ kind: 'gesture', gesture: 'down' });
		expect(readEvent({ menuItemClickEvent: { itemID: 12 } })).toEqual({ kind: 'menu', itemID: 12 });
		expect(readEvent({ sysEvent: { eventType: OsEventTypeList.FOREGROUND_EXIT_EVENT } })).toBeNull();
		expect(readEvent({})).toBeNull();
	});

	it('declares menus the firmware accepts, with no Close row of their own', () => {
		for (const items of Object.values(MENU_ITEMS)) {
			expect(items.length).toBeLessThanOrEqual(10);
			expect(items.map(([label]) => label)).not.toContain('Close');
			expect(new Set(items.map(([, id]) => id)).size).toBe(items.length);
		}
	});

	it('builds pages the SDK validator accepts', () => {
		const { c } = setup(10 * 60_000);
		for (const open of [() => c.open('home'), () => c.open('stats'), () => c.startFocus(25), () => c.takeMinute('breathe')]) {
			open();
			const params = pageParams(buildView(c));
			expect(validateEvenHubPageContainer(params as never)).toMatchObject({ valid: true });
		}
	});

	it('keeps the logo in the corner and gives the home page the wordmark', async () => {
		const bridge = {
			createStartUpPageContainer: vi.fn().mockResolvedValue(0),
			rebuildPageContainer: vi.fn().mockResolvedValue(true),
			textContainerUpgrade: vi.fn().mockResolvedValue(true),
			updateImageRawData: vi.fn().mockResolvedValue('success'),
		};
		const session = new HudSession(bridge as unknown as EvenAppBridge);
		const { c } = setup(10 * 60_000);
		const drawn = () => bridge.updateImageRawData.mock.calls.map(([u]) => u.containerName);
		const render = async () => {
			session.render(buildView(c));
			await vi.waitFor(() => expect(session.idle).toBe(true));
		};
		await render();
		expect(drawn()).toEqual(['mark', 'wordmark']);
		// A PNG, as the host expects.
		expect(bridge.updateImageRawData.mock.calls[0][0].imageData.slice(1, 4)).toEqual([80, 78, 71]);
		c.open('stats');
		await render();
		expect(drawn().slice(2)).toEqual(['mark']);
		expect(pageParams(buildView(c)).imageObject.map((i) => i.containerName)).toEqual(['mark']);
	});

	it('retries a failed read and says when storage cannot be read', async () => {
		const get = vi.fn().mockRejectedValueOnce(new Error('busy')).mockResolvedValue('saved');
		expect(await readSaved({ get })).toBe('saved');
		expect(await readSaved({ get: () => Promise.reject(new Error('gone')) })).toBeNull();
	});

	it('tolerates damaged storage', () => {
		expect(parseData('{not json').total).toBe(0);
		expect(parseData('{"uid":"<script>","days":"x","settings":{"reminders":[99,9]}}')).toMatchObject({ days: [], settings: { reminders: [9] } });
	});
});
