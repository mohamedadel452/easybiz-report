import { z } from 'zod';

export const StockStatusSchema = z.enum(['in_stock', 'low_stock', 'out_of_stock']);
export type StockStatus = z.infer<typeof StockStatusSchema>;

export const ProductRecordSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  barcode: z.string(),
  category: z.string(),
  brand: z.string(),
  categoryBrandSame: z.boolean(),
  sizeMl: z.number().nullable(),
  basePrice: z.number(),
  costPrice: z.number(),
  profit: z.number(),
  marginPct: z.number().nullable(),
  minLimit: z.number(),
  stockQty: z.number(),
  stockStatus: StockStatusSchema,
  description: z.string(),
  unitsSold: z.number(),
  salesRevenue: z.number(),
  lastSoldDate: z.string().nullable(),
  needsReview: z.boolean(),
  reviewReasons: z.array(z.string()),
});

export type ProductRecord = z.infer<typeof ProductRecordSchema>;

export const CatalogMetaSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  dataThrough: z.string().nullable(),
  currency: z.literal('EGP'),
  totalProducts: z.number().int().nonnegative(),
  totalStockUnits: z.number().nonnegative(),
  totalStockCostValue: z.number().nonnegative(),
  totalStockRetailValue: z.number().nonnegative(),
  categories: z.array(z.string()),
  brands: z.array(z.string()),
  categoryBrandOverlapRatio: z.number().min(0).max(1),
  hasBiReport: z.boolean().optional(),
});

export type CatalogMeta = z.infer<typeof CatalogMetaSchema>;

export const CatalogPayloadSchema = z.object({
  meta: CatalogMetaSchema,
  products: z.array(ProductRecordSchema),
});

export type CatalogPayload = z.infer<typeof CatalogPayloadSchema>;

export type SortField =
  | 'name'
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
  | 'id';

export type ViewMode = 'table' | 'cards';

export type QuickPresetId =
  | 'all'
  | 'in_stock'
  | 'low_stock'
  | 'out_of_stock'
  | 'top_sellers'
  | 'needs_review';

export interface CatalogFilters {
  query: string;
  categories: string[];
  brands: string[];
  stockStatuses: StockStatus[];
  minPrice: number | null;
  maxPrice: number | null;
  onlyFavorites: boolean;
  onlyNeedsReview: boolean;
  preset: QuickPresetId;
}

export const DEFAULT_FILTERS: CatalogFilters = {
  query: '',
  categories: [],
  brands: [],
  stockStatuses: [],
  minPrice: null,
  maxPrice: null,
  onlyFavorites: false,
  onlyNeedsReview: false,
  preset: 'all',
};
