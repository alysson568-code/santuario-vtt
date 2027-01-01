import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Nunca embutir imagem no JS (o padrão embute arquivos < 4 KB como
    // data:): toda arte vira arquivo /assets/<nome>-<hash>.webp, baixa só
    // quando aparece na tela e fica no cache imutável (vercel.json + sw.js).
    // Sem isso o bundle de abertura passava de 11 MB com as artes em base64.
    assetsInlineLimit: 0,
  },
});
