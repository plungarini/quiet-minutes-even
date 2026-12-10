import type { MenuKind } from '../menus';

export interface HudView {
	/** Framed pages draw a border; quiet pages (the minute itself) draw almost nothing. */
	frame: 'framed' | 'quiet';
	menu: MenuKind;
	header: string;
	body: string;
	footer: string;
	/** Text of the window in front of the page, or null when it is closed. */
	card: string | null;
	/** The home page: the pixel wordmark sits above the body text, inside the frame. */
	wordmark: boolean;
}

/** What a page builds; the card and the wordmark flag are added around it. */
export type PageView = Omit<HudView, 'card' | 'wordmark'>;

export const HEADER_WIDTH = 544;
/** The header stops short of the logo in the top right corner. */
export const TITLE_WIDTH = 516;
export const BODY_WIDTH = 544;
export const CARD_WIDTH = 448;
/** The body holds this many lines inside its frame. */
export const MAX_LINES = 6;
