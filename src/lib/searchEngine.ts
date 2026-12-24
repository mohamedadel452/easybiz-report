import MiniSearch from 'minisearch';
import type { CatalogFilters, ProductRecord, SortField } from '../types/catalog';
import {
  expandQueryWithAliases,
  normalizeArabicText,
  normalizeDigits,
} from './arabic';

export interface SortRule {
  field: SortField;
  desc: boolean;
}

interface IndexedProduct {
  id: number;
  nameNorm: string;
  brandNorm: string;
  categoryNorm: string;
  descriptionNorm: string;
  barcodeNorm: string;
  aliasWords: string;
}

export class CatalogSearchEngine {
  private products: ProductRecord[] = [];
  private byId = new Map<number, ProductRecord>();
  private normMap = new Map<number, IndexedProduct>();
  private miniSearch: MiniSearch<IndexedProduct>;

  constructor(products: ProductRecord[] = []) {
    this.miniSearch = this.createMiniSearch();
    this.setProducts(products);
  }

  private createMiniSearch(): MiniSearch<IndexedProduct> {
    return new MiniSearch<IndexedProduct>({
      fields: [
        'barcodeNorm',
        'nameNorm',
        'brandNorm',
        'categoryNorm',
        'aliasWords',
        'descriptionNorm',
      ],
      storeFields: ['id'],
      tokenize: (text) => normalizeArabicText(text).split(' ').filter(Boolean),
      processTerm: (term) => normalizeArabicText(term),
    });
  }

  setProducts(products: ProductRecord[]): void {
    this.products = products;
    this.byId.clear();
    this.normMap.clear();
    this.miniSearch = this.createMiniSearch();

    const docs: IndexedProduct[] = products.map((p) => {
      const nameNorm = normalizeArabicText(p.name);
      const brandNorm = normalizeArabicText(p.brand);
      const categoryNorm = normalizeArabicText(p.category);
      const descriptionNorm = normalizeArabicText(p.description);
      const barcodeNorm = normalizeDigits(p.barcode).toLowerCase();

      const aliasTokens = expandQueryWithAliases(
        `${nameNorm} ${brandNorm} ${categoryNorm}`
      ).join(' ');

      const doc: IndexedProduct = {
        id: p.id,
        nameNorm,
        brandNorm,
        categoryNorm,
        descriptionNorm,
        barcodeNorm,
        aliasWords: aliasTokens,
      };
      this.byId.set(p.id, p);
      this.normMap.set(p.id, doc);
      return doc;
    });

    if (docs.length > 0) {
      this.miniSearch.addAll(docs);
    }
  }

  query(
    filters: CatalogFilters,
    sortRules: SortRule[],
    favoriteIds: Set<number>
  ): ProductRecord[] {
    const trimmedQuery = filters.query.trim();
    const normQuery = normalizeArabicText(trimmedQuery);
    const digitQuery = normalizeDigits(trimmedQuery).toLowerCase();

    let scoreMap: Map<number, number> | null = null;
    let candidates: ProductRecord[];

    if (normQuery.length > 0) {
      scoreMap = new Map<number, number>();
      const queryWords = normQuery.split(' ').filter(Boolean);
      const expandedTerms = expandQueryWithAliases(normQuery);

      // 1. MiniSearch fuzzy + token retrieval across expanded query
      const searchStr = Array.from(new Set([...queryWords, ...expandedTerms])).join(' ');
      const msResults = this.miniSearch.search(searchStr, {
        prefix: true,
        fuzzy: (term) => (term.length > 3 ? 0.2 : false),
        combineWith: 'OR',
      });

      for (const hit of msResults) {
        scoreMap.set(Number(hit.id), hit.score);
      }

      // 2. Deterministic exact / prefix / Arabic-alias tier boosting across all products
      for (const p of this.products) {
        const idx = this.normMap.get(p.id);
        if (!idx) continue;

        let tierScore = scoreMap.get(p.id) ?? 0;
        let matchedDirectly = false;

        if (digitQuery && idx.barcodeNorm === digitQuery) {
          tierScore += 10000;
          matchedDirectly = true;
        } else if (digitQuery && idx.barcodeNorm.includes(digitQuery) && digitQuery.length >= 4) {
          tierScore += 6000;
          matchedDirectly = true;
        }

        if (idx.nameNorm === normQuery) {
          tierScore += 5000;
          matchedDirectly = true;
        } else if (idx.nameNorm.startsWith(normQuery)) {
          tierScore += 2500;
          matchedDirectly = true;
        } else if (
          queryWords.length > 0 &&
          queryWords.every((w) => {
            if (idx.nameNorm.includes(w)) return true;
            const aliases = expandQueryWithAliases(w);
            return aliases.some((a) => idx.nameNorm.includes(a));
          })
        ) {
          tierScore += 1200;
          matchedDirectly = true;
        }

        if (
          expandedTerms.some(
            (term) =>
              idx.brandNorm.includes(term) || idx.categoryNorm.includes(term)
          )
        ) {
          tierScore += 600;
          matchedDirectly = true;
        }

        if (idx.descriptionNorm.includes(normQuery)) {
          tierScore += 200;
          matchedDirectly = true;
        }

        if (matchedDirectly || scoreMap.has(p.id)) {
          scoreMap.set(p.id, tierScore);
        }
      }

      candidates = [];
      for (const [id] of scoreMap) {
        const prod = this.byId.get(id);
        if (prod) candidates.push(prod);
      }
    } else {
      candidates = this.products.slice();
    }

    // Apply structured filters & quick presets
    const catSet = new Set(filters.categories);
    const brandSet = new Set(filters.brands);
    const statusSet = new Set(filters.stockStatuses);

    const filtered = candidates.filter((p) => {
      if (catSet.size > 0 && !catSet.has(p.category)) return false;
      if (brandSet.size > 0 && !brandSet.has(p.brand)) return false;
      if (statusSet.size > 0 && !statusSet.has(p.stockStatus)) return false;
      if (filters.minPrice !== null && p.basePrice < filters.minPrice) return false;
      if (filters.maxPrice !== null && p.basePrice > filters.maxPrice) return false;
      if (filters.onlyFavorites && !favoriteIds.has(p.id)) return false;
      if (filters.onlyNeedsReview && !p.needsReview) return false;

      switch (filters.preset) {
        case 'in_stock':
          return p.stockStatus === 'in_stock';
        case 'low_stock':
          return p.stockStatus === 'low_stock';
        case 'out_of_stock':
          return p.stockStatus === 'out_of_stock';
        case 'needs_review':
          return p.needsReview;
        case 'top_sellers':
          return p.unitsSold > 0;
        case 'all':
        default:
          return true;
      }
    });

    // Apply ranking + multi-column sort
    const activeSort: SortRule[] =
      sortRules.length > 0
        ? sortRules
        : filters.preset === 'top_sellers'
        ? [{ field: 'salesRevenue', desc: true }]
        : [{ field: 'id', desc: false }];

    const collator = new Intl.Collator('ar', { sensitivity: 'base', numeric: true });

    filtered.sort((a, b) => {
      if (scoreMap && sortRules.length === 0) {
        const sa = scoreMap.get(a.id) ?? 0;
        const sb = scoreMap.get(b.id) ?? 0;
        if (sb !== sa) return sb - sa;
      }

      for (const rule of activeSort) {
        const cmp = compareField(a, b, rule.field, collator);
        if (cmp !== 0) return rule.desc ? -cmp : cmp;
      }

      return a.id - b.id;
    });

    return filtered;
  }
}

const STOCK_RANK: Record<ProductRecord['stockStatus'], number> = {
  in_stock: 0,
  low_stock: 1,
  out_of_stock: 2,
};

function compareField(
  a: ProductRecord,
  b: ProductRecord,
  field: SortField,
  collator: Intl.Collator
): number {
  switch (field) {
    case 'name':
      return collator.compare(a.name, b.name);
    case 'brand':
      return collator.compare(a.brand, b.brand);
    case 'category':
      return collator.compare(a.category, b.category);
    case 'sizeMl':
      return (a.sizeMl ?? 0) - (b.sizeMl ?? 0);
    case 'basePrice':
      return a.basePrice - b.basePrice;
    case 'costPrice':
      return a.costPrice - b.costPrice;
    case 'profit':
      return a.profit - b.profit;
    case 'marginPct':
      return (a.marginPct ?? -9999) - (b.marginPct ?? -9999);
    case 'stockQty':
      return a.stockQty - b.stockQty;
    case 'stockStatus':
      return STOCK_RANK[a.stockStatus] - STOCK_RANK[b.stockStatus];
    case 'unitsSold':
      return a.unitsSold - b.unitsSold;
    case 'salesRevenue':
      return a.salesRevenue - b.salesRevenue;
    case 'id':
    default:
      return a.id - b.id;
  }
}
