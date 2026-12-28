import {mkdirSync,copyFileSync} from 'node:fs';
import {join} from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react(),{
    name: 'downloads-page',
    apply: 'build',
    writeBundle({dir}) {
      // O host estático precisa de um arquivo físico para o acesso direto.
      mkdirSync(join(dir,'downloads'),{recursive:true});
      copyFileSync(join(dir,'index.html'),join(dir,'downloads','index.html'));
    }
  }],
  server: { port: 5200, open: true },
  build: {
    // A LG UN8000 de 2020 usa webOS TV 5.x, baseado em Chromium 68.
    target: 'chrome68',
    cssTarget: 'chrome68',
    sourcemap: false
  }
});
