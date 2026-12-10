import type { CompletedMinute, Totals } from '../../../server/shared/protocol';
import type { GameGesture, GameInstance } from '../../games';
import type { SavedData } from '../data';

export type Screen = 'home' | 'headsup' | 'minute' | 'result' | 'focus' | 'stats';
export type ConnectionStatus = 'connecting' | 'online' | 'offline';
export type Gesture = GameGesture | 'doubleTap';

export interface RoomPort {
	join(startsAt: number, uid: string): void;
	/** Withdraw from the count. */
	leave(): void;
	/** Disconnect and stay counted. */
	close(): void;
	readonly count: number | null;
	/** Connecting until the first answer or failure. Without it, a missing count means offline. */
	readonly status?: ConnectionStatus;
}

/** Everything the controller needs from the outside world. */
export interface Ports {
	/** Server-synced time in ms. */
	now(): number;
	/** Minutes east of UTC. */
	tz(): number;
	room: RoomPort;
	save(data: SavedData): void;
	report(minute: CompletedMinute): void;
	motion(on: boolean): void;
	exit(): void;
}

export interface ActiveMinute {
	startsAt: number;
	joinedAt: number;
	shared: boolean;
	gameId: string;
	game: GameInstance;
}

export interface Result {
	at: number;
	shownAt: number;
	shared: boolean;
	n: number | null;
	gameId: string;
	summary: string;
	counted: boolean;
}

/** A window in front of the page. `context` is the page it was opened on: it never outlives it. */
export type Card = { context: string } & ({ kind: 'gestures' } | { kind: 'endFocus'; yes: boolean });

export interface State {
	screen: Screen;
	cursor: number;
	data: SavedData;
	headsUp: { startsAt: number; gameId: string; ready: boolean } | null;
	minute: ActiveMinute | null;
	result: Result | null;
	/** The last result as the phone shows it: it outlives the glasses result until dismissed. */
	phoneResult: Result | null;
	focusDone: boolean;
	card: Card | null;
	totals: Totals | null;
	/** 'loading' until the first answer; 'offline' when the last request failed (old totals, if any, stay). */
	totalsStatus: 'loading' | 'ready' | 'offline';
}
