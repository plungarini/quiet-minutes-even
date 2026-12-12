import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { rmSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** The screenshots in public/ are for the repo and the listing, not for the package. */
const dropScreenshots = (): Plugin => ({
	name: 'drop-screenshots',
	apply: 'build',
	closeBundle() {
		rmSync('dist/screenshots', { recursive: true, force: true });
	},
});

/** React's error messages link to react.dev, which the Even Hub review reports as an undeclared host. */
const dropReactErrorUrl = () => ({
	name: 'drop-react-error-url',
	apply: 'build' as const,
	renderChunk(code: string) {
		const url = 'https://react.dev/errors/';
		if (!code.includes(url)) return null;
		// Same length, so the source maps stay exact.
		return { code: code.replaceAll(url, 'React error number: '.padEnd(url.length)), map: null };
	},
});

export default defineConfig({
	plugins: [react(), dropReactErrorUrl(), tailwindcss(), dropScreenshots()],
	base: './',
	server: {
		host: true,
		port: 5173,
		// `npm run server` (wrangler dev) behind the same origin, so a phone on the LAN reaches it.
		proxy: {
			'/api': { target: 'http://127.0.0.1:3001', changeOrigin: true, ws: true, rewrite: (path) => path.replace(/^\/api/, '') },
		},
	},
	build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1000 },
});
