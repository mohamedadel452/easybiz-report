import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  detectDefaultEasyBizDbPath,
  findLatestBiReport,
  parseGitHubRepoUrl,
  snapshotDatabaseCopy,
} from '../../scripts/publish-portal.mjs';
import { PortalConfigSchema } from '../store/usePortalConfigStore';

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'easybiz-pub-test-'));

afterAll(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe('Multi-client publisher & customizable repo helpers', () => {
  it('parses HTTPS, SSH, and .github.io GitHub URLs dynamically', () => {
    const standard = parseGitHubRepoUrl('https://github.com/ClientStore/perfume-catalog.git');
    expect(standard).toEqual({
      owner: 'ClientStore',
      repo: 'perfume-catalog',
      basePath: '/perfume-catalog/',
      pagesUrl: 'https://clientstore.github.io/perfume-catalog/',
      settingsUrl: 'https://github.com/ClientStore/perfume-catalog/settings/pages',
      actionsUrl: 'https://github.com/ClientStore/perfume-catalog/actions',
    });

    const ssh = parseGitHubRepoUrl('git@github.com:AhmedOud/oud-portal.git');
    expect(ssh?.basePath).toBe('/oud-portal/');
    expect(ssh?.pagesUrl).toBe('https://ahmedoud.github.io/oud-portal/');

    const userSite = parseGitHubRepoUrl('https://github.com/BrandX/brandx.github.io');
    expect(userSite?.basePath).toBe('/');
    expect(userSite?.pagesUrl).toBe('https://brandx.github.io/');
  });

  it('auto-detects EasyBiz AppData DB path cleanly across client machines', () => {
    const fakeAppData = path.join(tempRoot, 'ClientAppData');
    const expectedDb = path.join(fakeAppData, 'EasyBiz', 'DataStore', 'perfume_erp.db');
    fs.mkdirSync(path.dirname(expectedDb), { recursive: true });
    fs.writeFileSync(expectedDb, 'sqlite-dummy');

    const detected = detectDefaultEasyBizDbPath({
      env: { LOCALAPPDATA: fakeAppData },
      repoRoot: tempRoot,
    });
    expect(detected).toBe(path.resolve(expectedDb));
  });

  it('finds latest BI_Report_*.html and ignores unrelated html files', () => {
    const scanDir = path.join(tempRoot, 'reports');
    fs.mkdirSync(scanDir, { recursive: true });

    const older = path.join(scanDir, 'BI_Report_2026-11-01.html');
    const newer = path.join(scanDir, 'BI_Report_2026-12-20.html');
    const unrelated = path.join(scanDir, 'notes.html');

    fs.writeFileSync(older, '<html>'.padEnd(1500, ' '));
    fs.writeFileSync(unrelated, '<html>'.padEnd(2000, ' '));
    fs.writeFileSync(newer, '<html>'.padEnd(1500, ' '));

    const now = Date.now() / 1000;
    fs.utimesSync(older, now - 100, now - 100);
    fs.utimesSync(newer, now, now);

    expect(findLatestBiReport([scanDir])).toBe(newer);
  });

  it('snapshots DB along with -wal and -shm safely and cleans up temp folder', () => {
    const srcDir = path.join(tempRoot, 'live_db');
    fs.mkdirSync(srcDir, { recursive: true });
    const srcDb = path.join(srcDir, 'perfume_erp.db');
    fs.writeFileSync(srcDb, 'main-db-bytes');
    fs.writeFileSync(`${srcDb}-wal`, 'wal-bytes');
    fs.writeFileSync(`${srcDb}-shm`, 'shm-bytes');

    const snap = snapshotDatabaseCopy(srcDb);
    expect(fs.existsSync(snap.dbPath)).toBe(true);
    expect(fs.existsSync(`${snap.dbPath}-wal`)).toBe(true);
    expect(fs.existsSync(`${snap.dbPath}-shm`)).toBe(true);

    snap.cleanup();
    expect(fs.existsSync(snap.snapDir)).toBe(false);
    // Source DB remains untouched
    expect(fs.existsSync(srcDb)).toBe(true);
  });

  it('validates customizable portal branding schema with safe defaults', () => {
    const def = PortalConfigSchema.parse({});
    expect(def.portalTitle).toBe('بوابة EasyBiz');
    expect(def.enableBiReport).toBe(true);

    const custom = PortalConfigSchema.parse({
      portalTitle: 'بوابة عطور الشرق',
      badgeText: 'ES',
      enableBiReport: false,
    });
    expect(custom.portalTitle).toBe('بوابة عطور الشرق');
    expect(custom.enableBiReport).toBe(false);
  });
});
