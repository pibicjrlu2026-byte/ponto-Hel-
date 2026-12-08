import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A chave do Gemini NÃO entra no bundle do navegador (issue #51): antes o
// `define` copiava GEMINI_API_KEY para o JavaScript público. Ela só é lida
// pelo server.ts, no servidor.
export default defineConfig(() => {
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
