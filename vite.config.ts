import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `npm run dev:https` serves over HTTPS on your LAN so a phone can use the camera + motion sensors.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'https' ? [basicSsl()] : [])],
  base: './', // relative paths: works on GitHub Pages / Netlify / any sub-folder
  server: { host: true },
  preview: { host: true },
  build: { chunkSizeWarningLimit: 1000 }, // three.js alone is ~700 kB
}));
