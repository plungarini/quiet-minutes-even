import { describe, expect, it, vi } from 'vitest';
import { readSaved } from '../../src/core/data';

describe('readSaved timeout', () => {
	it('gives up on hung storage', async () => {
		vi.useFakeTimers();
		const p = readSaved({ get: () => new Promise<string>(() => {}) }, 8_000);
		await vi.advanceTimersByTimeAsync(8_001);
		await expect(p).resolves.toBeNull();
		vi.useRealTimers();
	});
});
