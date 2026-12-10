import { ImageContainerProperty, TextContainerProperty } from '@evenrealities/even_hub_sdk';
import { CORNER_MARK, HOME_WORDMARK } from '../logo';
import { buildMenu } from '../menus';
import type { HudView } from '../screens';
import { FRAME, HOME_FRAME, HOME_TEXT, REGIONS, SHIELD, cardBox, onScreen, type Region } from './layout';

/** The images a view needs: the corner mark always, the wordmark on the home page. */
export const imagesFor = (view: HudView) => (view.wordmark ? [CORNER_MARK, HOME_WORDMARK] : [CORNER_MARK]);

/** The SDK description of a whole page. */
export function pageParams(page: HudView) {
	const view = onScreen(page);
	const text = (region: Region, zOrderIndex: number, textColor: number, extra: Partial<TextContainerProperty> = {}) =>
		new TextContainerProperty({ ...REGIONS[region], zOrderIndex, textColor, isEventCapture: 0, content: view[region] ?? ' ', ...extra });
	const card = view.card === null ? [] : [text('card', 4, 4, { ...FRAME, ...cardBox(view.card) })];
	const body = view.wordmark ? HOME_TEXT : view.frame === 'framed' ? FRAME : { borderWidth: 0 };
	const frame = view.wordmark ? [new TextContainerProperty({ ...HOME_FRAME, zOrderIndex: 7, isEventCapture: 0, content: ' ' })] : [];
	const images = imagesFor(view);
	return {
		containerTotalNum: 4 + card.length + frame.length + images.length,
		imageObject: images.map(({ box }) => new ImageContainerProperty({ ...box, zOrderIndex: box.containerID })),
		textObject: [
			// Invisible capture layer: it never has content to scroll, so every swipe reaches us.
			new TextContainerProperty({ ...SHIELD, zOrderIndex: 0, isEventCapture: 1, content: ' ' }),
			text('header', 1, 2),
			text('body', 2, 4, body),
			...frame,
			text('footer', 3, 2),
			...card,
		],
		menuObject: buildMenu(view.menu),
	};
}
