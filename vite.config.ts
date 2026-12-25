import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

function inferRepoBasePath(): string {
  if (process.env.VITE_BASE_PATH) {
    return process.env.VITE_BASE_PATH;
  }
  try {
    if (fs.existsSync(path.resolve(process.cwd(), 'public/CNAME'))) {
      return '/';
    }
    const gitConfigPath = path.resolve(process.cwd(), '.git/config');
    if (fs.existsSync(gitConfigPath)) {
      const text = fs.readFileSync(gitConfigPath, 'utf8');
      const match = text.match(/url\s*=\s*.*[:/]([^/\s]+?)(?:\.git)?\s*$/m);
      if (match?.[1]) {
        const repoName = match[1].trim();
        return repoName.endsWith('.github.io') ? '/' : `/${repoName}/`;
      }
    }
  } catch {
    // fallback safely
  }
  return '/easybiz-report/';
}

function strictProductionCsp() {
  const csp = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "worker-src 'self'",
    "frame-src 'self'",
    "base-uri 'self'",
    "form-action 'none'",
    "object-src 'none'"
  ].join('; ');

  return {
    name: 'strict-production-csp',
    apply: 'build' as const,
    transformIndexHtml(html: string) {
      return html.replace(
        '<meta name="viewport"',
        `<meta http-equiv="Content-Security-Policy" content="${csp}" />\n    <meta name="viewport"`
      );
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? inferRepoBasePath() : '/',
  plugins: [react(), tailwindcss(), strictProductionCsp()],
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'zustand', 'zod'],
          table: ['@tanstack/react-table', '@tanstack/react-virtual'],
        },
      },
    },
  },
}));
