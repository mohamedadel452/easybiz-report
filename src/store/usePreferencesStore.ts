import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SortRule } from '../lib/searchEngine';
import type { CatalogFilters, ViewMode } from '../types/catalog';

export type ColumnKey =
  | 'favorite'
  | 'name'
  | 'barcode'
  | 'brand'
  | 'category'
  | 'sizeMl'
  | 'basePrice'
  | 'costPrice'
  | 'profit'
  | 'marginPct'
  | 'stockQty'
  | 'stockStatus'
  | 'unitsSold'
  | 'salesRevenue'
  | 'compare';

export interface SavedView {
  id: string;
  name: string;
  filters: CatalogFilters;
  sortRules: SortRule[];
  viewMode: ViewMode;
}

export const ALL_COLUMN_ORDER: ColumnKey[] = [
  'favorite',
  'name',
  'barcode',
  'brand',
  'category',
  'sizeMl',
  'basePrice',
  'costPrice',
  'profit',
  'marginPct',
  'stockQty',
  'stockStatus',
  'unitsSold',
  'salesRevenue',
  'compare',
];

export const DEFAULT_VISIBLE_COLUMNS: Record<ColumnKey, boolean> = {
  favorite: true,
  name: true,
  barcode: true,
  brand: true,
  category: true,
  sizeMl: false,
  basePrice: true,
  costPrice: true,
  profit: true,
  marginPct: true,
  stockQty: true,
  stockStatus: true,
  unitsSold: true,
  salesRevenue: false,
  compare: true,
};

interface PreferencesState {
  // ZERO decrypted catalog data is stored here — UI & non-sensitive IDs only.
  theme: 'light' | 'dark';
  hideCostAndMargin: boolean;
  viewMode: ViewMode;
  hasChosenViewMode: boolean;
  columnOrder: ColumnKey[];
  visibleColumns: Record<ColumnKey, boolean>;
  columnSizing: Record<string, number>;
  pinnedColumns: { left: string[]; right: string[] };
  favoriteIds: number[];
  compareIds: number[];
  savedViews: SavedView[];

  setTheme: (theme: 'light' | 'dark') => void;
  toggleHideCostAndMargin: () => void;
  setViewMode: (mode: ViewMode, explicit?: boolean) => void;
  toggleColumnVisibility: (key: ColumnKey) => void;
  moveColumn: (key: ColumnKey, dir: 'up' | 'down') => void;
  setColumnSizing: (sizing: Record<string, number>) => void;
  togglePinColumn: (key: ColumnKey) => void;
  resetColumns: () => void;
  toggleFavorite: (id: number) => void;
  toggleCompare: (id: number) => void;
  clearCompare: () => void;
  saveView: (view: SavedView) => void;
  deleteView: (id: string) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: 'light',
      hideCostAndMargin: true, // Safe default: hidden until explicitly shown
      viewMode: 'table',
      hasChosenViewMode: false,
      columnOrder: ALL_COLUMN_ORDER,
      visibleColumns: DEFAULT_VISIBLE_COLUMNS,
      columnSizing: {},
      pinnedColumns: { left: ['name'], right: [] },
      favoriteIds: [],
      compareIds: [],
      savedViews: [],

      setTheme: (theme) => set({ theme }),
      toggleHideCostAndMargin: () =>
        set((s) => ({ hideCostAndMargin: !s.hideCostAndMargin })),
      setViewMode: (viewMode, explicit = true) =>
        set({ viewMode, hasChosenViewMode: explicit }),
      toggleColumnVisibility: (key) =>
        set((s) => ({
          visibleColumns: {
            ...s.visibleColumns,
            [key]: !s.visibleColumns[key],
          },
        })),
      moveColumn: (key, dir) =>
        set((s) => {
          const order = [...s.columnOrder];
          const idx = order.indexOf(key);
          if (idx === -1) return s;
          const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= order.length) return s;
          const tmp = order[targetIdx]!;
          order[targetIdx] = order[idx]!;
          order[idx] = tmp;
          return { columnOrder: order };
        }),
      setColumnSizing: (columnSizing) => set({ columnSizing }),
      togglePinColumn: (key) =>
        set((s) => {
          const current = s.pinnedColumns.left;
          const exists = current.includes(key);
          const next = exists
            ? current.filter((c) => c !== key)
            : [...current, key];
          return { pinnedColumns: { left: next, right: [] } };
        }),
      resetColumns: () =>
        set({
          columnOrder: ALL_COLUMN_ORDER,
          visibleColumns: DEFAULT_VISIBLE_COLUMNS,
          columnSizing: {},
          pinnedColumns: { left: ['name'], right: [] },
        }),
      toggleFavorite: (id) =>
        set((s) => {
          const exists = s.favoriteIds.includes(id);
          return {
            favoriteIds: exists
              ? s.favoriteIds.filter((x) => x !== id)
              : [...s.favoriteIds, id],
          };
        }),
      toggleCompare: (id) =>
        set((s) => {
          const exists = s.compareIds.includes(id);
          if (exists) {
            return { compareIds: s.compareIds.filter((x) => x !== id) };
          }
          if (s.compareIds.length >= 4) {
            return { compareIds: [...s.compareIds.slice(1), id] };
          }
          return { compareIds: [...s.compareIds, id] };
        }),
      clearCompare: () => set({ compareIds: [] }),
      saveView: (view) =>
        set((s) => ({
          savedViews: [
            ...s.savedViews.filter((v) => v.name !== view.name),
            view,
          ],
        })),
      deleteView: (id) =>
        set((s) => ({
          savedViews: s.savedViews.filter((v) => v.id !== id),
        })),
    }),
    {
      name: 'easybiz-ui-prefs-v1',
    }
  )
);
