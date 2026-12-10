import { describe, expect, it } from 'vitest';
import { freshData } from '../../src/core/data';
import { GAMES } from '../../src/games';
import { makeClient } from '../support/client-core';

describe('single enabled game', () => {
	it('does not offer or perform a change', () => {
		const data = { ...freshData(), handledSlot: 0 };
		data.settings.disabledGames = GAMES.slice(1).map((g) => g.id);
		const { c } = makeClient(-20_000, data);
		c.tick();
		expect(c.state.screen).toBe('headsup');
		expect(c.canChangeGame()).toBe(false);
		const before = c.state.headsUp!.gameId;
		c.changeGame();
		expect(c.state.headsUp!.gameId).toBe(before);
	});
});
