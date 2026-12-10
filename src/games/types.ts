/**
 * A game fills one minute. It is pure: time and gestures go in, text comes out.
 * No bridge, DOM or timers, so every game can be unit tested.
 * To add one: create a file here and list it in `index.ts`.
 */
export type GameGesture = 'tap' | 'up' | 'down' | 'holdStart' | 'holdEnd';

/** One row of the gesture card: the gesture, then what it does. */
export type GestureRow = [gesture: string, does: string];

export interface GameFrame {
	/** At most 6 lines; the HUD centres each one. */
	lines: string[];
	/** Hides the minute countdown and progress bar, when seeing them would give the answer away. */
	hideClock?: boolean;
	/** A tap does nothing right now, so the phone's Tap button is disabled. */
	tapIdle?: boolean;
}

export interface GameInstance {
	/** `t` is milliseconds since the minute started (0 to 60000). */
	frame(t: number): GameFrame;
	input?(gesture: GameGesture, t: number): void;
	/** Head motion samples, only when the game sets `usesMotion`. */
	motion?(x: number, y: number, z: number, t: number): void;
	/** One short line for the result card. */
	summary(): string;
	/** Replaces the game's `controls` hint while it returns text. */
	controls?(): string | undefined;
	/** Replaces the game's `gestures` rows while it returns them. */
	gestures?(): GestureRow[] | undefined;
}

export interface Game {
	/** Stable key, used in storage. */
	id: string;
	name: string;
	/** Shown in the heads-up, at most 44 characters. */
	tagline: string;
	/** Hint on the phone while playing. */
	controls: string;
	/** Rows of the glasses gesture card; "Double tap: leave" is added for you. At most 3. */
	gestures: GestureRow[];
	/** Reacts to a tap, so the phone view offers a Tap button. */
	usesTap?: boolean;
	/** Reacts to press and release, so the phone view offers a Hold button. */
	usesHold?: boolean;
	/** Longer text for the phone. */
	about: string;
	usesMotion?: boolean;
	create(): GameInstance;
}

/** The static facts of a game: everything in `Game` except how it plays. Lives in each game's `config.ts`. */
export type GameConfig = Omit<Game, 'create'>;
