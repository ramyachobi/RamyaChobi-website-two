import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {readFile, writeFile} from 'node:fs/promises';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), {
      name: 'ramyachobi-intro-auto-enter',
      apply: 'build',
      async writeBundle({dir}) {
        if (!dir) return;
        const introPath = path.join(dir, 'ramyachobi-intro.html');
        const intro = await readFile(introPath, 'utf8');
        const finalScene = 'if(n===3)clearInterval(timer)';
        if (!intro.includes(finalScene)) throw new Error('Intro final scene handler is missing');
        await writeFile(introPath, intro
          .replace('ওয়েবসাইটে প্রবেশ করতে বাটনে চাপুন', 'ওয়েবসাইট খুলছে…')
          .replace(finalScene, 'if(n===3){clearInterval(timer);timer=setTimeout(enter,2500)}')
          .replace('function start(){clearInterval(timer);', 'function start(){clearInterval(timer);clearTimeout(timer);')
          .replace('function enter(){clearInterval(timer);', 'function enter(){clearInterval(timer);clearTimeout(timer);'));
      },
    }],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
