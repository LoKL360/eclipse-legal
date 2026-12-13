import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

const rootDir = import.meta.dirname;

export default defineConfig(() => {
  return {
    // Relative paths, so the same build works at a user page
    // (name.github.io) and at a project page (name.github.io/repo/).
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      host: '127.0.0.1',
      cors: true,
      // Local stand-in for the Supabase MangaDex function.
      proxy: {
        '/mdx': {
          target: 'https://api.mangadex.org',
          changeOrigin: true,
          // MangaDex answers a browser user agent with a redirect, so send a
          // plain client name instead.
          headers: { 'User-Agent': 'EclipseStream/2.0' },
          rewrite: (path) => path.replace(/^\/mdx/, ''),
        },
        '/mdcovers': {
          target: 'https://uploads.mangadex.org',
          changeOrigin: true,
          headers: { 'User-Agent': 'EclipseStream/2.0' },
          rewrite: (path) => path.replace(/^\/mdcovers/, ''),
        },
      },
    },
  };
});
