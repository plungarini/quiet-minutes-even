import { describe, expect, it, vi } from 'vitest';
import { type EvenAppBridge, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { HOUR_MS } from '../../server/shared/time';
import { connectGlasses } from '../../src/glasses/connect';
import { MENU_ID } from '../../src/glasses/menus';
import { HudSession, pageParams } from '../../src/glasses/render';
import { buildView } from '../../src/glasses/screens';
import { checkCard, setup } from '../support/controller';

describe('the gesture card', () => {
	it('fits and closes on every screen', () => {
		const { c, advance } = setup(10 * 60_000);
		checkCard(c);
		c.open('stats');
		checkCard(c);
		c.open('focus');
		checkCard(c);
		c.startFocus(25);
		checkCard(c);
		advance(25 * 60_000 + 500);
		checkCard(c);
		c.takeMinute('breathe');
		advance(61_000);
		expect(c.state.screen).toBe('result');
		checkCard(c);

		const shared = setup(HOUR_MS - 59_000);
		shared.c.tick();
		checkCard(shared.c);
	});

	it('swallows the gesture that closes it, so home does not exit', () => {
		const { c, ports } = setup(10 * 60_000);
		for (const gesture of ['doubleTap', 'down', 'tap'] as const) {
			c.showGestures();
			c.input(gesture);
			expect(c.state).toMatchObject({ card: null, screen: 'home', cursor: 0 });
		}
		expect(ports.exit).not.toHaveBeenCalled();
	});

	it('leaves the minute running and goes when the screen changes', () => {
		const { c, advance } = setup(10 * 60_000);
		c.takeMinute('breathe');
		c.showGestures();
		c.input('holdEnd'); // the tail of a long press leaves it open
		advance(30_000);
		expect(c.state.card).not.toBeNull();
		advance(31_000);
		expect(c.state).toMatchObject({ card: null, screen: 'result' });
	});

	it('says there is nothing to tap in Stillness without a sensor', () => {
		const { c } = setup(10 * 60_000);
		c.takeMinute('stillness');
		c.showGestures();
		expect(buildView(c).card).toContain('just be still');
		c.motion(0, 0, 1);
		expect(buildView(c).card).toContain('set the centre again');
	});

	it('opens from the menu and closes on any other menu action', () => {
		const { c } = setup(10 * 60_000);
		let emit: (event: EvenHubEvent) => void = () => {};
		const bridge = {
			onEvenHubEvent: (listener: typeof emit) => (emit = listener),
			onDeviceStatusChanged: () => {},
			createStartUpPageContainer: vi.fn().mockResolvedValue(0),
			rebuildPageContainer: vi.fn().mockResolvedValue(true),
			textContainerUpgrade: vi.fn().mockResolvedValue(true),
			updateImageRawData: vi.fn().mockResolvedValue('success'),
		};
		connectGlasses(bridge as unknown as EvenAppBridge, c, { onForeground: () => {}, onExit: () => {} });
		emit({ menuItemClickEvent: { itemID: MENU_ID.gestures } });
		expect(c.state.card).not.toBeNull();
		emit({ menuItemClickEvent: { itemID: MENU_ID.home } });
		expect(c.state.card).toBeNull();
	});

	it('rebuilds the page to add or remove the card and upgrades it otherwise', async () => {
		const bridge = {
			createStartUpPageContainer: vi.fn().mockResolvedValue(0),
			rebuildPageContainer: vi.fn().mockResolvedValue(true),
			textContainerUpgrade: vi.fn().mockResolvedValue(true),
			updateImageRawData: vi.fn().mockResolvedValue('success'),
		};
		const session = new HudSession(bridge as unknown as EvenAppBridge);
		const { c, advance } = setup(10 * 60_000);
		const render = async () => {
			session.render(buildView(c));
			// The first draw decodes the images, which takes real time: wait until everything is sent.
			do await new Promise((resolve) => setTimeout(resolve));
			while (!session.idle);
		};
		c.startFocus(25);
		await render();
		c.input('tap');
		await render();
		expect(bridge.rebuildPageContainer).toHaveBeenCalledTimes(1);

		const page = pageParams(buildView(c));
		const [, , body, footer, card] = page.textObject;
		expect(page.containerTotalNum).toBe(6); // with the corner logo
		expect([body.content, body.borderWidth, footer.content]).toEqual([' ', 0, ' ']);
		expect(card).toMatchObject({ xPosition: 48, yPosition: 75, width: 480, height: 140, borderColor: 13, zOrderIndex: 4 });

		advance(2_000); // the countdown moves behind the card: nothing is sent for it
		await render();
		expect(bridge.textContainerUpgrade).not.toHaveBeenCalled();
		c.input('down');
		await render();
		expect(bridge.textContainerUpgrade).toHaveBeenCalledOnce();
		expect(bridge.textContainerUpgrade.mock.calls[0][0]).toMatchObject({ containerName: 'card' });
		c.input('doubleTap');
		await render();
		expect(bridge.rebuildPageContainer).toHaveBeenCalledTimes(2);
	});
});
