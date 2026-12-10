import { breathe } from './breathe';
import { farGaze } from './far-gaze';
import { fiveSenses } from './five-senses';
import { stillness } from './stillness';
import { stretch } from './stretch';
import { timeSense } from './time-sense';
import type { Game } from './types';

export type { Game, GameFrame, GameGesture, GameInstance, GestureRow } from './types';

/** Add new games here. Rotation, HUD, settings and tests pick them up from this list. */
export const GAMES: readonly Game[] = [breathe, farGaze, stretch, fiveSenses, stillness, timeSense];

export const gameById = (id: string): Game => GAMES.find((g) => g.id === id) ?? GAMES[0];
