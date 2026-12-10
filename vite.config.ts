import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [react(), tailwindcss()],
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
