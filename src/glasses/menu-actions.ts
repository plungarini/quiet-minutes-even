import type { Controller } from '../core/controller';
import { MENU_ID } from './menus';

/** Runs the item the wearer picked in the glasses' contextual menu. */
export function runMenu(controller: Controller, itemID: number): void {
	if (itemID === MENU_ID.gestures) return controller.showGestures();
	controller.closeCard();
	switch (itemID) {
		case MENU_ID.take:
			return controller.takeMinute();
		case MENU_ID.endFocus:
			return controller.endFocus();
		case MENU_ID.change:
			return controller.changeGame();
		case MENU_ID.skip:
		case MENU_ID.leave:
			return controller.back();
		case MENU_ID.home:
			return controller.open('home');
		case MENU_ID.focus:
			return controller.open('focus');
		case MENU_ID.stats:
			return controller.open('stats');
	}
}
