import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {readFile, writeFile} from 'node:fs/promises';
import {defineConfig} from 'vite';

const favicon = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAGAAAABgAQMAAADYVuV7AAAABlBMVEX01YwjRTKyLAkTAAAA7UlEQVR42u2TMU7EMBRE3/dGsMUKIqrtCDegpMxRuEl8NB+BG5CSCgVpiwiFHQo7trWwDbTryk+2x/P/2CbKcFzgz/Bh1maYYP592whLvXLMEE6kBWACLFFW8wmUz0kpyEFCWiLcS0hThGvJQYLlp7cxG3LAoPk2akpeCiZ5yYFBEId+FfD499WbILyucNyMY65n2e2nhxXmx6v5rq5nl6E36iZWrfL4/4VVC7TQlJWgM2e2L5/bDM3hrQTsvroug0F/xmipR/B0E9OSwiBJMgkpBW+Sgy5ff2qnjbMGXOwYsAcHmwjP6blcfmMZ3+nDXPNXipOzAAAAAElFTkSuQmCC', 'base64');
const faviconLink = '<link rel="icon" type="image/png" sizes="96x96" href="/favicon.png">';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), {
      name: 'ramyachobi-intro-auto-enter',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace('</head>', `  ${faviconLink}
  </head>`);
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'favicon.png', source: favicon });
      },
      async writeBundle({dir}) {
        if (!dir) return;
        const introPath = path.join(dir, 'ramyachobi-intro.html');
        const intro = await readFile(introPath, 'utf8');
        const finalScene = 'if(n===3)clearInterval(timer)';
        const needsAutoEntry = intro.includes(finalScene);
        const brandedIntro = intro.replace('</head>', `${faviconLink}
</head>`);
        await writeFile(introPath, needsAutoEntry ? brandedIntro
          .replace('ওয়েবসাইটে প্রবেশ করতে বাটনে চাপুন', 'ওয়েবসাইট খুলছে…')
          .replace(finalScene, 'if(n===3){clearInterval(timer);timer=setTimeout(enter,2500)}')
          .replace('function start(){clearInterval(timer);', 'function start(){clearInterval(timer);clearTimeout(timer);')
          .replace('function enter(){clearInterval(timer);', 'function enter(){clearInterval(timer);clearTimeout(timer);') : brandedIntro);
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
