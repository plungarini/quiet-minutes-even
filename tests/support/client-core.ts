import { vi } from 'vitest';
import { Controller, type Ports } from '../../src/core/controller';
import { freshData, type SavedData } from '../../src/core/data';

export const NOON = Date.parse('2026-12-08T12:00:00Z');

export function makeClient(offsetMs: number, data: SavedData = { ...freshData(), handledSlot: NOON }) {
	const clock = { t: NOON + offsetMs };
	const room = { join: vi.fn(), leave: vi.fn(), close: vi.fn(), count: 3 as number | null };
	const ports: Ports = { now: () => clock.t, tz: () => 60, room, save: vi.fn(), report: vi.fn(), motion: vi.fn(), exit: vi.fn() };
	return { c: new Controller(data, ports), clock, room, ports };
}

