import { MenuContainerProperty, MenuItemProperty } from '@evenrealities/even_hub_sdk';

export const MENU_ID = {
	take: 1,
	endFocus: 2,
	change: 3,
	skip: 4,
	leave: 5,
	gestures: 6,
	home: 10,
	focus: 11,
	stats: 12,
} as const;

export type MenuKind = 'idle' | 'focusing' | 'headsup' | 'headsupSolo' | 'minute';

type Item = [label: string, id: number];

const GESTURES: Item = ['Gestures', MENU_ID.gestures];

// Page actions first, then the gesture card, every page (the device adds its own Close row).
const PAGES: Item[] = [
	['Home', MENU_ID.home],
	['Focus', MENU_ID.focus],
	['Stats', MENU_ID.stats],
];

export const MENU_ITEMS: Record<MenuKind, Item[]> = {
	idle: [['Take a minute', MENU_ID.take], GESTURES, ...PAGES],
	focusing: [['End focus', MENU_ID.endFocus], ['Take a minute', MENU_ID.take], GESTURES, ...PAGES],
	headsup: [['Change game', MENU_ID.change], ['Skip this one', MENU_ID.skip], GESTURES, ...PAGES],
	// Only one game is on, so there is nothing to change to.
	headsupSolo: [['Skip this one', MENU_ID.skip], GESTURES, ...PAGES],
	minute: [['Leave minute', MENU_ID.leave], GESTURES, ...PAGES],
};

export const buildMenu = (kind: MenuKind) =>
	new MenuContainerProperty({
		menuItems: MENU_ITEMS[kind].map(([itemName, itemID]) => new MenuItemProperty({ itemName, itemID })),
	});
