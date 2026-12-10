import type { Ports, State } from './types';

/** What the transition functions may use. The controller builds one and hands it to them. */
export interface Env {
	state: State;
	ports: Ports;
	now(): number;
	tz(): number;
	persist(): void;
	/** The game the next minute would use. */
	offeredGame(): string;
	focusRunning(): boolean;
}

/** Which page a card would be talking about. */
export function cardContext({ screen, data, focusDone }: State): string {
	if (screen !== 'focus') return screen;
	return focusDone ? 'focus:done' : data.focus ? 'focus:running' : 'focus:pick';
}
