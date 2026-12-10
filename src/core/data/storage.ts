export const STORAGE_KEY = 'qm.data';

const READ_TRIES = 3;
const READ_RETRY_MS = 500;
const READ_TIMEOUT_MS = 8_000;

type Reader = { get(key: string): Promise<string> };

/** Null when storage cannot be read, which is not the same as empty: the saved data must then be left alone. */
export async function readSaved(storage: Reader, timeoutMs = READ_TIMEOUT_MS): Promise<string | null> {
	// Host storage that never answers must not hold the app on its loading screen.
	return Promise.race([readWithRetries(storage), new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs))]);
}

async function readWithRetries(storage: Reader): Promise<string | null> {
	for (let attempt = 1; attempt <= READ_TRIES; attempt++) {
		try {
			return await storage.get(STORAGE_KEY);
		} catch {
			if (attempt < READ_TRIES) await new Promise((resolve) => setTimeout(resolve, READ_RETRY_MS));
		}
	}
	return null;
}
