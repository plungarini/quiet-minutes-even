import { waitForEvenAppBridge, type EvenAppBridge } from '@evenrealities/even_hub_sdk';
import type { QueueStorage } from '../net/api';

const BRIDGE_WAIT_MS = 6_000;

export async function findBridge(): Promise<EvenAppBridge | null> {
	const bridge = await Promise.race([
		waitForEvenAppBridge(),
		new Promise<null>((resolve) => setTimeout(() => resolve(null), BRIDGE_WAIT_MS)),
	]);
	// The SDK hands out a bridge in a plain browser too, where every write fails. Only when there is no
	// Flutter handler and a write is refused is there no host, so the browser's own storage is used.
	if (bridge && !('flutter_inappwebview' in window) && !(await bridge.setLocalStorage('qm.probe', '1'))) return null;
	return bridge;
}

export function storageFor(bridge: EvenAppBridge | null): QueueStorage {
	if (bridge) return { get: (k) => bridge.getLocalStorage(k), set: (k, v) => bridge.setLocalStorage(k, v) };
	return {
		get: async (k) => localStorage.getItem(k) ?? '',
		set: async (k, v) => localStorage.setItem(k, v),
	};
}
