import { describe, expect, it } from 'vitest';
import { CatalogSearchEngine } from '../lib/searchEngine';
import { DEFAULT_FILTERS } from '../types/catalog';
import { createSyntheticPayload } from './fixtures/syntheticCatalog';

describe('CatalogSearchEngine ranking, bilingual aliases & filters', () => {
  const payload = createSyntheticPayload();
  const engine = new CatalogSearchEngine(payload.products);

  it('ranks exact barcode match first', () => {
    const results = engine.query(
      { ...DEFAULT_FILTERS, query: '6291108735411' },
      [],
      new Set()
    );
    expect(results[0]?.id).toBe(2);
    expect(results[0]?.name).toContain('Lattafa Khamrah');
  });

  it('matches bilingual Arabic/English brand aliases (لطافة -> Lattafa)', () => {
    const results = engine.query(
      { ...DEFAULT_FILTERS, query: 'lattafa' },
      [],
      new Set()
    );
    expect(results.some((p) => p.id === 2)).toBe(true);

    const reverse = engine.query(
      { ...DEFAULT_FILTERS, query: 'عساف' },
      [],
      new Set()
    );
    expect(reverse[0]?.id).toBe(3);
  });

  it('filters stock status, price range, and favorites accurately', () => {
    const outOnly = engine.query(
      { ...DEFAULT_FILTERS, stockStatuses: ['out_of_stock'] },
      [],
      new Set()
    );
    expect(outOnly.map((p) => p.id)).toEqual([3]);

    const range = engine.query(
      { ...DEFAULT_FILTERS, minPrice: 400, maxPrice: 1000 },
      [],
      new Set()
    );
    expect(range.map((p) => p.id).sort()).toEqual([1, 2]);

    const favs = engine.query(
      { ...DEFAULT_FILTERS, onlyFavorites: true },
      [],
      new Set([4])
    );
    expect(favs.map((p) => p.id)).toEqual([4]);
  });

  it('supports multi-column sort cleanly', () => {
    const sorted = engine.query(
      DEFAULT_FILTERS,
      [
        { field: 'stockStatus', desc: false },
        { field: 'basePrice', desc: true },
      ],
      new Set()
    );
    // in_stock (id 1: 450, id 4: 220), then low_stock (id 2: 980), then out_of_stock (id 3: 1650)
    expect(sorted.map((p) => p.basePrice)).toEqual([450, 220, 980, 1650]);
  });
});
