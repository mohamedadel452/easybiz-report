import { defineConfig } from '@playwright/test';
import fs from 'node:fs';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const executablePath = fs.existsSync(edgePath)
  ? edgePath
  : fs.existsSync(chromePath)
  ? chromePath
  : undefined;

export default defineConfig({
  testDir: './src/tests/e2e',
  timeout: 45_000,
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173/easybiz-report/',
    headless: true,
    launchOptions: executablePath ? { executablePath } : undefined,
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173/easybiz-report/',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
