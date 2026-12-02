import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {readFile, writeFile} from 'node:fs/promises';
import {defineConfig} from 'vite';

const favicon = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAGAAAABgAgMAAACf9p+rAAAACVBMVEX/+OjtSTwlIhgZcS0EAAABa0lEQVR42u2VLW7DMBiGn1qdZBUNFAwaVjnFdoORRYM5yneUwCraIXqKqmgyHymKAipvwI7tJA4cqVrU6Mn7vd+fnU1H+ad4gDsF2/yhhl1bUNRAXwjlAGjWPF6WYADgu2CujnCWpcICHJClh14pUPyznYC6BgwAfZMBF8tAQnYeXFIscJKFqrrwIiZwlYzHPMwsq2bMWabAxTJsaom3C28ae44K79vGkNGxAVASvW0AbtKpnY+g5pFAcDGrquvSRVB1iAfWh3d1PWrspO2XtAkhlOixmL40qEvqixkCMLHwYalw0B3HaeVgoEK147AyYBHQ4yrk5mq6M/Gvz1mGpcLw8xXGmu+uQziBdoVN/IXT0mOAG1zjciWF4vr0flPFU/u8LZ/a0wd7uvI5f/3fu8TxVgQa9otLRqpZGK29ogJUmh2oNje3K+ZpRPN03QowuUkONOcyUPBZ9pA188MaULLW3alk8/gI3yv4AzqdWq4hc/+MAAAAAElFTkSuQmCC', 'base64');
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
