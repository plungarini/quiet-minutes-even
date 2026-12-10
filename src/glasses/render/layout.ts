import type { HudView } from '../screens';

/** The G2 screen is 576 x 288. Each region is one text container. */
export const SHIELD = { containerID: 0, containerName: 'shield', xPosition: 0, yPosition: 0, width: 576, height: 288 };
export const REGIONS = {
	header: { containerID: 1, containerName: 'header', xPosition: 12, yPosition: 0, width: 528, height: 36, paddingLength: 4 },
	body: { containerID: 2, containerName: 'body', xPosition: 0, yPosition: 38, width: 576, height: 214, paddingLength: 15 },
	footer: { containerID: 3, containerName: 'footer', xPosition: 12, yPosition: 253, width: 552, height: 35, paddingLength: 4 },
	// In front of the body, only on the page while open; its height and y follow the text.
	card: { containerID: 4, containerName: 'card', xPosition: 48, yPosition: 38, width: 480, height: 214, paddingLength: 15 },
} as const;
export type Region = keyof typeof REGIONS;

export const FRAME = { borderWidth: 1, borderColor: 13, borderRadius: 12 };

/**
 * On the home page the wordmark takes the top of the frame. Padding is the same on all sides of a text
 * box, so the frame and the text under the wordmark are two boxes. This leaves about 22 px above the
 * wordmark and below the last line.
 */
export const HOME_TEXT = { xPosition: 16, yPosition: 99, width: 544, height: 145, paddingLength: 0, borderWidth: 0 };
export const HOME_FRAME = { ...REGIONS.body, ...FRAME, containerID: 7, containerName: 'frame' };

const LINE_HEIGHT = 27;

/** As tall as the card's text, centred on the body area. */
export function cardBox(card: string) {
	const { yPosition, height, paddingLength } = REGIONS.card;
	const fit = card.split('\n').length * LINE_HEIGHT + 2 * (paddingLength + FRAME.borderWidth);
	return { yPosition: yPosition + Math.floor((height - fit) / 2), height: fit };
}

export const cardHeight = (view: HudView) => (view.card === null ? 0 : cardBox(view.card).height);

/** Black is transparent on G2, so nothing may be drawn behind an open card. */
export const onScreen = (view: HudView): HudView => (view.card === null ? view : { ...view, frame: 'quiet', body: ' ', footer: ' ', wordmark: false });
