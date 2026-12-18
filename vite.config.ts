import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import {defineConfig, type Plugin} from 'vite';

// Vite copies public/ as is, so the contact form key has to be filled in after the build.
const fillFormKey = (outDir = 'dist'): Plugin => ({
  name: 'fill-form-key',
  apply: 'build',
  configResolved(config) { outDir = config.build.outDir; },
  closeBundle() {
    const file = path.resolve(__dirname, outDir, 'outsource/index.html');
    const key = process.env.VITE_WEB3FORMS_KEY;
    if (!key) return console.warn('VITE_WEB3FORMS_KEY is not set: the /outsource contact form will not send.');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('%VITE_WEB3FORMS_KEY%', key));
  },
});

export default defineConfig(() => {
  return {
    base: '/',
    plugins: [react(), tailwindcss(), fillFormKey()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
