import type { SortRule } from './searchEngine';
import {
  DEFAULT_FILTERS,
  StockStatusSchema,
  type CatalogFilters,
  type QuickPresetId,
  type SortField,
  type ViewMode,
} from '../types/catalog';

export type AppSection =
  | 'catalog'
  | 'bi-report'
  | 'overview'
  | 'favorites'
  | 'compare'
  | 'print';

const VALID_SECTIONS = new Set<AppSection>([
  'catalog',
  'bi-report',
  'overview',
  'favorites',
  'compare',
  'print',
]);

const VALID_PRESETS = new Set<QuickPresetId>([
  'all',
  'in_stock',
  'low_stock',
  'out_of_stock',
  'top_sellers',
  'needs_review',
]);

export interface ParsedHashState {
  section: AppSection;
  filters: CatalogFilters;
  sortRules: SortRule[];
  viewMode: ViewMode | null;
}

export function parseHashState(hashStr: string): ParsedHashState {
  const cleaned = hashStr.startsWith('#') ? hashStr.slice(1) : hashStr;
  const [rawSection, rawQuery] = cleaned.split('?');

  const sectionCandidate = (rawSection || '').replace(/^\/+/, '') as AppSection;
  const section: AppSection = VALID_SECTIONS.has(sectionCandidate)
    ? sectionCandidate
    : 'catalog';

  const params = new URLSearchParams(rawQuery || '');
  const filters: CatalogFilters = { ...DEFAULT_FILTERS };

  const q = params.get('q');
  if (q) filters.query = q;

  const cats = params.get('cat');
  if (cats) filters.categories = cats.split('|').filter(Boolean);

  const brands = params.get('brand');
  if (brands) filters.brands = brands.split('|').filter(Boolean);

  const statuses = params.get('status');
  if (statuses) {
    filters.stockStatuses = statuses
      .split('|')
      .map((s) => StockStatusSchema.safeParse(s))
      .filter((r) => r.success)
      .map((r) => r.data);
  }

  const minP = params.get('minP');
  if (minP !== null && minP !== '' && Number.isFinite(Number(minP))) {
    filters.minPrice = Number(minP);
  }

  const maxP = params.get('maxP');
  if (maxP !== null && maxP !== '' && Number.isFinite(Number(maxP))) {
    filters.maxPrice = Number(maxP);
  }

  if (params.get('fav') === '1') filters.onlyFavorites = true;
  if (params.get('review') === '1') filters.onlyNeedsReview = true;

  const preset = params.get('preset') as QuickPresetId | null;
  if (preset && VALID_PRESETS.has(preset)) {
    filters.preset = preset;
  }

  const sortRules: SortRule[] = [];
  const sortRaw = params.get('sort');
  if (sortRaw) {
    for (const part of sortRaw.split(',')) {
      const [field, dir] = part.split(':');
      if (field) {
        sortRules.push({
          field: field as SortField,
          desc: dir === 'desc',
        });
      }
    }
  }

  const viewParam = params.get('view');
  const viewMode: ViewMode | null =
    viewParam === 'cards' || viewParam === 'table' ? viewParam : null;

  return { section, filters, sortRules, viewMode };
}

export function serializeHashState(state: {
  section: AppSection;
  filters: CatalogFilters;
  sortRules: SortRule[];
  viewMode: ViewMode;
}): string {
  const params = new URLSearchParams();
  const { filters, sortRules, section, viewMode } = state;

  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (filters.categories.length > 0) params.set('cat', filters.categories.join('|'));
  if (filters.brands.length > 0) params.set('brand', filters.brands.join('|'));
  if (filters.stockStatuses.length > 0) {
    params.set('status', filters.stockStatuses.join('|'));
  }
  if (filters.minPrice !== null) params.set('minP', String(filters.minPrice));
  if (filters.maxPrice !== null) params.set('maxP', String(filters.maxPrice));
  if (filters.onlyFavorites) params.set('fav', '1');
  if (filters.onlyNeedsReview) params.set('review', '1');
  if (filters.preset !== 'all') params.set('preset', filters.preset);
  if (sortRules.length > 0) {
    params.set(
      'sort',
      sortRules.map((r) => `${r.field}:${r.desc ? 'desc' : 'asc'}`).join(',')
    );
  }
  if (viewMode === 'cards') params.set('view', 'cards');

  const queryStr = params.toString();
  return `#/${section}${queryStr ? `?${queryStr}` : ''}`;
}
