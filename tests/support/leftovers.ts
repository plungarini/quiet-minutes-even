import { vi } from 'vitest';
import { Controller, type Ports } from '../../src/core/controller';
import { freshData, type SavedData } from '../../src/core/data';

export const NOON = Date.parse('2026-12-08T12:00:00Z');

export function make(offsetMs: number, data: SavedData = { ...freshData(), handledSlot: NOON }, status?: 'connecting' | 'online' | 'offline') {
	const clock = { t: NOON + offsetMs };
	const room = { join: vi.fn(), leave: vi.fn(), close: vi.fn(), count: null as number | null, status };
	const ports: Ports = { now: () => clock.t, tz: () => 60, room, save: vi.fn(), report: vi.fn(), motion: vi.fn(), exit: vi.fn() };
	const c = new Controller(data, ports, 'five-senses');
	const advance = (ms: number) => {
		for (let left = ms; left > 0; left -= 250) {
			clock.t += Math.min(250, left);
			c.tick();
		}
	};
	return { c, clock, room, ports, advance };
}

