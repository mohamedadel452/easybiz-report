import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  decryptCatalogBufferNode,
  encryptCatalogPayload,
  extractCatalogFromSqlite,
} from '../../scripts/build-data.mjs';
import { buildProductsCsv, sanitizeCsvCell } from '../lib/csv';
import { CatalogPayloadSchema } from '../types/catalog';
import { createSyntheticSqliteDb, createSyntheticPayload } from './fixtures/syntheticCatalog';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'easybiz-pipeline-'));
const tempDbPath = path.join(tempDir, 'synthetic_test.db');

afterAll(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('SQLite allowlist extractor & encryption pipeline', () => {
  it('extracts only allowlisted catalog columns, strips .0 barcodes, collapses spaces, and ignores draft invoices & PII', () => {
    createSyntheticSqliteDb(tempDbPath);

    const payload = extractCatalogFromSqlite(tempDbPath, {
      generatedAt: '2026-12-24T12:00:00.000Z',
      hasBiReport: true,
    });

    const parsed = CatalogPayloadSchema.parse(payload);
    expect(parsed.meta.totalProducts).toBe(6);
    expect(parsed.meta.dataThrough).toBe('2026-12-21');

    // Confirm sensitive data from users/customers/settings never leaks
    const serialized = JSON.stringify(parsed);
    expect(serialized).not.toContain('FORBIDDEN_SUPER_USER');
    expect(serialized).not.toContain('FORBIDDEN_HASH_SECRET_999');
    expect(serialized).not.toContain('FORBIDDEN_CUSTOMER_NAME');
    expect(serialized).not.toContain('FORBIDDEN_BOT_TOKEN_XYZ');

    // Confirm TUBBEES cleaning & draft invoice exclusion (unitsSold = 42, NOT 542)
    const tubbees = parsed.products.find((p) => p.id === 1);
    expect(tubbees).toBeDefined();
    expect(tubbees?.name).toBe('TUBBEES STRAWBERRY 50ml');
    expect(tubbees?.barcode).toBe('777394000215');
    expect(tubbees?.categoryBrandSame).toBe(true);
    expect(tubbees?.unitsSold).toBe(42);
    expect(tubbees?.sizeMl).toBe(50);

    // Confirm zero/test product review flag
    const bad = parsed.products.find((p) => p.id === 5);
    expect(bad?.needsReview).toBe(true);
    expect(bad?.reviewReasons.length).toBeGreaterThanOrEqual(2);

    // Confirm monthly stock-in aggregates ignore outbound 'إذن صرف/تالف 📤'
    const sim = parsed.meta.stockInMonthly ?? [];
    expect(sim.length).toBe(2);
    expect(sim[0]?.month).toBe('2026-12');
    expect(sim[0]?.units).toBe(5);
    expect(sim[0]?.costValue).toBe(3400);
    expect(sim[1]?.month).toBe('2026-11');
    expect(sim[1]?.units).toBe(10);
    expect(sim[1]?.costValue).toBe(2900);
  });

  it('encrypts with PBKDF2-SHA256 + AES-256-GCM and rejects wrong password or tampered header', () => {
    const payload = createSyntheticPayload();
    const encrypted = encryptCatalogPayload(payload, {
      username: 'Owner',
      password: 'VeryStrongPassword#2026',
      iterations: 100_000,
    });

    expect(encrypted.subarray(0, 4).toString('ascii')).toBe('EBC1');

    const decrypted = decryptCatalogBufferNode(encrypted, {
      username: 'owner', // case-insensitive username match
      password: 'VeryStrongPassword#2026',
    });
    expect(decrypted).toEqual(payload);

    expect(() =>
      decryptCatalogBufferNode(encrypted, {
        username: 'owner',
        password: 'WrongPassword#123456',
      })
    ).toThrow();

    // Tamper header byte inside AAD (iteration count) -> GCM must fail
    const tampered = Buffer.from(encrypted);
    tampered[5] = (tampered[5] ?? 0) ^ 0xff;
    expect(() =>
      decryptCatalogBufferNode(tampered, {
        username: 'owner',
        password: 'VeryStrongPassword#2026',
      })
    ).toThrow();
  }, 20_000);

  it('rejects passwords shorter than 16 characters', () => {
    const payload = createSyntheticPayload();
    expect(() =>
      encryptCatalogPayload(payload, {
        username: 'admin',
        password: 'short_password',
        iterations: 100_000,
      })
    ).toThrow();
  });

  it('protects CSV export against formula injection and hides cost/margin when toggled', () => {
    expect(sanitizeCsvCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(sanitizeCsvCell('+1234')).toBe("'+1234");
    expect(sanitizeCsvCell('-SUM(A1:A2)')).toBe("'-SUM(A1:A2)");
    expect(sanitizeCsvCell('@SUM')).toBe("'@SUM");

    const payload = createSyntheticPayload();
    const hiddenCsv = buildProductsCsv(payload.products, { hideCostAndMargin: true });
    expect(hiddenCsv.startsWith('\uFEFF')).toBe(true);
    expect(hiddenCsv).not.toContain('التكلفة');
    expect(hiddenCsv).not.toContain('290.00');

    const fullCsv = buildProductsCsv(payload.products, { hideCostAndMargin: false });
    expect(fullCsv).toContain('التكلفة');
    expect(fullCsv).toContain('290.00');
  });
});
