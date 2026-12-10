import { COMPLETE_MIN_MS } from '../../../server/shared/rules';
import { MINUTE_MS, dayKey } from '../../../server/shared/time';
import { gameById } from '../../games';
import { ENDED_AWAY_MS } from './constants';
import type { Env } from './env';
import type { State } from './types';

export function goHome(state: State): void {
	state.screen = 'home';
	state.cursor = 0;
	state.result = null;
}

export function enterHeadsUp(env: Env, startsAt: number): void {
	const { state } = env;
	state.screen = 'headsup';
	state.headsUp = { startsAt, gameId: env.offeredGame(), ready: false };
	env.ports.room.join(startsAt, state.data.uid);
	env.persist();
}

export function startMinute(env: Env, startsAt: number, shared: boolean, gameId: string): void {
	const { state: s } = env;
	const game = gameById(gameId);
	s.minute = { startsAt, joinedAt: env.now(), shared, gameId: game.id, game: game.create() };
	s.headsUp = null;
	s.result = null;
	s.phoneResult = null;
	s.screen = 'minute';
	s.data.lastGame = game.id;
	s.data.bag = s.data.bag.filter((id) => id !== game.id);
	s.data.active = { startsAt, joinedAt: s.minute.joinedAt, shared, gameId: game.id, gestures: [] };
	if (shared) {
		s.data.handledSlot = startsAt;
		env.ports.room.join(startsAt, s.data.uid);
	}
	if (game.usesMotion) env.ports.motion(true);
	env.persist();
}

export function finishMinute(env: Env): void {
	const { state: s, ports } = env;
	const m = s.minute!;
	const counted = m.startsAt + MINUTE_MS - m.joinedAt >= COMPLETE_MIN_MS;
	const n = m.shared ? ports.room.count : null;
	if (m.shared) ports.room.close();
	if (gameById(m.gameId).usesMotion) ports.motion(false);

	if (counted) {
		const day = dayKey(m.startsAt, env.tz());
		if (!s.data.days.includes(day)) s.data.days = [...s.data.days, day].slice(-400);
		s.data.log = [...s.data.log, { at: m.startsAt, game: m.gameId, shared: m.shared, n }].slice(-300);
		s.data.total += 1;
		ports.report({ at: m.startsAt, shared: m.shared, game: m.gameId });
	}
	s.result = { at: m.startsAt, shownAt: env.now(), shared: m.shared, n, gameId: m.gameId, summary: m.game.summary(), counted };
	s.phoneResult = s.result;
	s.minute = null;
	s.data.active = null;
	s.screen = 'result';
	// A finished focus block was waiting for exactly this minute.
	if (s.focusDone) {
		s.data.focus = null;
		s.focusDone = false;
	}
	env.persist();
}

/** Drop a pending or running minute because the wearer chose to go elsewhere. */
export function abandon(env: Env): void {
	const { state: s, ports } = env;
	if (s.headsUp) {
		s.data.handledSlot = s.headsUp.startsAt;
		ports.room.leave();
		s.headsUp = null;
		env.persist();
	}
	if (s.minute) {
		if (s.minute.shared) ports.room.leave();
		if (gameById(s.minute.gameId).usesMotion) ports.motion(false);
		s.minute = null;
		s.data.active = null;
		env.persist();
	}
	s.result = null;
	s.card = null;
}

/** After a reload: pick up a minute that is still running where it was, drop one that has ended. */
export function restoreMinute(env: Env): void {
	const { state: s, ports } = env;
	const a = s.data.active;
	if (!a) return;
	const now = env.now();
	if (now >= a.startsAt + MINUTE_MS + ENDED_AWAY_MS || now < a.startsAt - MINUTE_MS) {
		s.data.active = null;
		return;
	}
	const game = gameById(a.gameId);
	s.minute = { startsAt: a.startsAt, joinedAt: a.joinedAt, shared: a.shared, gameId: game.id, game: game.create() };
	// Replay what the player did, so the fresh game is where the old one was.
	for (const g of a.gestures) s.minute.game.input?.(g.gesture, g.t);
	s.screen = 'minute';
	// It ended while the app was away: count it and show the result, as if we had been watching.
	if (now >= a.startsAt + MINUTE_MS) {
		finishMinute(env);
		return;
	}
	if (a.shared) ports.room.join(a.startsAt, s.data.uid);
	if (game.usesMotion) ports.motion(true);
}
