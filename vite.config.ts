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

export default defineConfig({
	plugins: [react(), tailwindcss(), dropScreenshots()],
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
