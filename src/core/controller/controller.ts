import type { Totals } from '../../../server/shared/protocol';
import { computeStreak } from '../../../server/shared/streak';
import { MINUTE_MS, dayKey, nextSlotStart, shiftDay, slotStart } from '../../../server/shared/time';
import { LATE_JOIN_MS } from '../../../server/shared/rules';
import { GAMES, gameById } from '../../games';
import type { SavedData, Settings } from '../data';
import { refillBag, skipOffer } from '../rotation';
import { runClock } from './clock';
import { WAIT_FOR_SHARED_MS } from './constants';
import { cardContext, type Env } from './env';
import { routeInput } from './input';
import { abandon, enterHeadsUp, goHome, restoreMinute, startMinute } from './lifecycle';
import type { ConnectionStatus, Gesture, Ports, State } from './types';

/** The state machine behind both screens. It holds the state and the commands; the rules live in the files beside it. */
export class Controller {
	readonly state: State;
	private readonly env: Env;
	private readonly listeners = new Set<() => void>();
	private version = 0;

	constructor(
		data: SavedData,
		private readonly ports: Ports,
		private readonly forcedGame: string | null = null,
	) {
		this.state = {
			screen: data.focus && !data.focus.done ? 'focus' : 'home',
			cursor: 0,
			data,
			headsUp: null,
			minute: null,
			result: null,
			phoneResult: null,
			focusDone: data.focus?.done === true,
			card: null,
			totals: null,
			totalsStatus: 'loading',
		};
		this.env = {
			state: this.state,
			ports,
			now: () => ports.now(),
			tz: () => ports.tz(),
			persist: () => ports.save(this.state.data),
			offeredGame: () => this.offeredGame(),
			focusRunning: () => this.focusRunning(),
		};
		restoreMinute(this.env);
	}

	// ── observation ──────────────────────────────────────────────────────────

	subscribe = (listener: () => void): (() => void) => {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	};

	getVersion = (): number => this.version;

	private emit(): void {
		if (this.state.card && this.state.card.context !== cardContext(this.state)) this.state.card = null;
		this.version += 1;
		this.listeners.forEach((l) => l());
	}

	now(): number {
		return this.ports.now();
	}

	tz(): number {
		return this.ports.tz();
	}

	roomCount(): number | null {
		return this.ports.room.count;
	}

	/** Connecting until the room answers or fails; only 'offline' should be worded as offline. */
	connection(): ConnectionStatus {
		const { room } = this.ports;
		return room.status ?? (room.count === null ? 'offline' : 'online');
	}

	streak(): number {
		return computeStreak(this.state.data.days, dayKey(this.now(), this.tz()));
	}

	minutesOn(days: number): number {
		const today = dayKey(this.now(), this.tz());
		const from = shiftDay(today, 1 - days);
		return this.state.data.log.filter((e) => dayKey(e.at, this.tz()) >= from).length;
	}

	enabledGames(): string[] {
		const enabled = GAMES.map((g) => g.id).filter((id) => !this.state.data.settings.disabledGames.includes(id));
		return enabled.length ? enabled : [GAMES[0].id];
	}

	/** Changing the game only means something when there is another one to offer. */
	canChangeGame(): boolean {
		return !this.forcedGame && this.enabledGames().length > 1;
	}

	private offeredGame(): string {
		if (this.forcedGame) return this.forcedGame;
		const { data } = this.state;
		data.bag = refillBag(data.bag, this.enabledGames(), data.lastGame);
		return data.bag[0];
	}

	private focusRunning(): boolean {
		return this.state.data.focus !== null && !this.state.focusDone;
	}

	// ── clock ────────────────────────────────────────────────────────────────

	tick(): void {
		runClock(this.env);
		this.emit();
	}

	/** Re-run the screen's side effects after the host brings us back. */
	resume(): void {
		const m = this.state.minute;
		if (m && gameById(m.gameId).usesMotion) this.ports.motion(true);
		this.tick();
	}

	// ── commands (glasses menu and phone) ────────────────────────────────────

	takeMinute(gameId?: string): void {
		if (this.state.screen === 'minute') return;
		const now = this.now();
		const next = nextSlotStart(now);
		const current = slotStart(now);
		if (gameId) {
			abandon(this.env); // a game picked on the phone also withdraws from a pending shared minute
			startMinute(this.env, now, false, gameId);
		} else if (next - now <= WAIT_FOR_SHARED_MS) enterHeadsUp(this.env, next);
		else if (now - current <= LATE_JOIN_MS && this.state.data.handledSlot !== current) {
			startMinute(this.env, current, true, this.offeredGame());
		} else startMinute(this.env, now, false, this.offeredGame());
		this.emit();
	}

	open(screen: 'home' | 'focus' | 'stats'): void {
		abandon(this.env);
		this.state.screen = screen;
		this.state.cursor = 0;
		this.emit();
	}

	/** Back from wherever we are: skips a heads-up, leaves a running minute. */
	back(): void {
		abandon(this.env);
		goHome(this.state);
		this.emit();
	}

	startFocus(minutes: number): void {
		abandon(this.env);
		this.state.data.focus = { endsAt: this.now() + minutes * MINUTE_MS, minutes };
		this.state.focusDone = false;
		this.state.screen = 'focus';
		this.ports.save(this.state.data);
		this.emit();
	}

	endFocus(): void {
		this.state.data.focus = null;
		this.state.focusDone = false;
		if (this.state.screen === 'focus') goHome(this.state);
		this.ports.save(this.state.data);
		this.emit();
	}

	changeGame(): void {
		const h = this.state.headsUp;
		if (this.state.screen !== 'headsup' || !h) return;
		if (!this.canChangeGame()) return;
		const { data } = this.state;
		data.bag = skipOffer(data.bag, this.enabledGames());
		h.gameId = data.bag[0] ?? h.gameId;
		h.ready = false;
		this.ports.save(data);
		this.emit();
	}

	showGestures(): void {
		this.state.card = { kind: 'gestures', context: cardContext(this.state) };
		this.emit();
	}

	closeCard(): void {
		if (!this.state.card) return;
		this.state.card = null;
		this.emit();
	}

	dismissPhoneResult(): void {
		if (!this.state.phoneResult) return;
		this.state.phoneResult = null;
		this.emit();
	}

	updateSettings(patch: Partial<Settings>): void {
		const { data, headsUp } = this.state;
		Object.assign(data.settings, patch);
		const enabled = this.enabledGames();
		data.bag = data.bag.filter((id) => enabled.includes(id));
		if (headsUp && !enabled.includes(headsUp.gameId)) {
			headsUp.gameId = this.offeredGame();
			headsUp.ready = false;
		}
		this.ports.save(data);
		this.emit();
	}

	setTotals(totals: Totals | null): void {
		if (totals) {
			this.state.totals = totals;
			this.state.totalsStatus = 'ready';
		} else this.state.totalsStatus = 'offline';
		this.emit();
	}

	// ── gestures ─────────────────────────────────────────────────────────────

	input(gesture: Gesture): void {
		if (routeInput(this, this.env, gesture)) this.emit();
	}

	motion(x: number, y: number, z: number): void {
		const m = this.state.minute;
		if (m) m.game.motion?.(x, y, z, this.now() - m.startsAt);
	}
}
