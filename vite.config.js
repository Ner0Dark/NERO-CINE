import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5200, open: true },
  build: {
    // Conservative syntax target for older Smart TV web runtimes.
    target: 'es2017'
  }
});
