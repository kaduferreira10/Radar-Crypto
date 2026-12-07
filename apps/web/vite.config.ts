import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Caminhos relativos no build de demonstração (servido de uma pasta qualquer).
  base: process.env.VITE_SNAPSHOT === '1' ? './' : '/',
  build: { sourcemap: process.env.VITE_SNAPSHOT !== '1' },
});
