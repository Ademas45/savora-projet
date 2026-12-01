import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'admin-route-fallback',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          // Ne réécrire que l'entrée de la console, pas ses modules (/admin/main.tsx, /admin/AdminApp.tsx…).
          if (req.url && /^\/admin\/?(?:\?|$)/.test(req.url)) req.url = '/admin/index.html';
          next();
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        public: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin/index.html'),
      },
    },
  },
});
