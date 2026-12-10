import { ImuReportPace, type EvenAppBridge } from '@evenrealities/even_hub_sdk';
import type { Controller } from '../core/controller';
import { readEvent } from './input';
import { runMenu } from './menu-actions';
import { HudSession } from './render';
import { buildView } from './screens';

export const setMotion = (bridge: EvenAppBridge, on: boolean) => {
	void bridge.imuControl(on, ImuReportPace.P200).catch((error) => console.warn('[qm] motion sensor unavailable', error));
};

export function connectGlasses(bridge: EvenAppBridge, controller: Controller, hooks: { onForeground(): void; onExit(): void }): void {
	const session = new HudSession(bridge);
	const render = () => session.render(buildView(controller));

	bridge.onEvenHubEvent((event) => {
		const input = readEvent(event);
		if (!input) return;
		switch (input.kind) {
			case 'gesture':
				console.log('[qm] gesture', input.gesture, controller.state.screen);
				return controller.input(input.gesture);
			case 'menu':
				return runMenu(controller, input.itemID);
			case 'motion':
				return controller.motion(input.x, input.y, input.z);
			case 'foreground':
				// Also fired when the contextual menu opens, so this must be safe to repeat.
				return hooks.onForeground();
			case 'exit':
				return hooks.onExit();
		}
	});

	// Taking the glasses off during a minute means the wearer left it.
	let wearing = false;
	bridge.onDeviceStatusChanged((status) => {
		const now = status.isWearing === true;
		if (wearing && status.isWearing === false && controller.state.screen === 'minute') controller.back();
		wearing = now;
	});

	controller.subscribe(render);
	render();
}
