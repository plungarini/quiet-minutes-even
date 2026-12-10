import { describe, expect, it } from 'vitest';
import { HOUR_MS } from '../../server/shared/time';
import { freshData } from '../../src/core/data';
import { GAMES } from '../../src/games';
import { buildView } from '../../src/glasses/screens';
import { setup } from '../support/controller';

describe('round two wording', () => {
	it('heads-up says tap when ready, and goes solo wording when offline', () => {
		const { c, room } = setup(HOUR_MS - 59_000, { ...freshData(), handledSlot: 0 });
		c.tick();
		expect(buildView(c).body).toContain('Tap when ready');
		expect(buildView(c).footer).toContain('everyone together');
		room.count = null;
		const v = buildView(c);
		expect(v.header).toContain('offline');
		expect(v.footer).toContain('On your own');
		c.input('tap');
		expect(buildView(c).body).toContain('Ready');
	});

	it('home counts seconds under a minute', () => {
		const { c } = setup(HOUR_MS - 30_000);
		c.open('home');
		expect(buildView(c).footer).toContain('in 30 s');
	});

	it('five senses tail counts down', () => {
		const g = GAMES.find((x) => x.id === 'five-senses')!.create();
		for (let i = 0; i < 15; i++) g.input!('tap', 30_000);
		expect(g.frame(36_000).lines.join('|')).toContain('Rest  ·  24');
	});
});
