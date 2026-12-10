import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // GitHub Pages serves the site from /job-application-tracker/; the Pages build sets BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
});
