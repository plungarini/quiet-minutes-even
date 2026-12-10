/** The Worker. In dev, Vite proxies /api to `wrangler dev` so the phone can reach it too. */
export const API_URL: string =
	import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? `${location.origin}/api` : 'https://quiet-minutes-even.plungarini.workers.dev');
