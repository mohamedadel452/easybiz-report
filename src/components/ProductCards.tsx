import { GitCompareArrows, Heart } from 'lucide-react';
import {
  formatCurrency,
  formatInt,
  formatPercent,
  STOCK_STATUS_BADGE_CLASSES,
  STOCK_STATUS_LABELS,
} from '../lib/format';
import { usePreferencesStore } from '../store/usePreferencesStore';
import type { ProductRecord } from '../types/catalog';

interface ProductCardsProps {
  products: ProductRecord[];
  onOpenProduct: (product: ProductRecord) => void;
}

export function ProductCards({ products, onOpenProduct }: ProductCardsProps) {
  const {
    hideCostAndMargin,
    favoriteIds,
    compareIds,
    toggleFavorite,
    toggleCompare,
  } = usePreferencesStore();

  const favoriteSet = new Set(favoriteIds);
  const compareSet = new Set(compareIds);

  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        لا توجد منتجات مطابقة للفلاتر أو البحث الحالي.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {products.slice(0, 120).map((product) => {
        const isFav = favoriteSet.has(product.id);
        const isCmp = compareSet.has(product.id);

        return (
          <article
            key={product.id}
            onClick={() => onOpenProduct(product)}
            className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-amber-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-600"
          >
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                  <bdi dir="auto">{product.name}</bdi>
                </h3>
                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                  <bdi dir="auto">{product.brand}</bdi>
                  {product.sizeMl ? (
                    <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] num-tabular dark:bg-slate-800">
                      <bdi dir="ltr">{product.sizeMl} ml</bdi>
                    </span>
                  ) : null}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite(product.id);
                  }}
                  className={`rounded-lg p-1.5 ${
                    isFav
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-300 hover:text-rose-500'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  aria-label={isCmp ? 'إزالة من المقارنة' : 'إضافة للمقارنة'}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleCompare(product.id);
                  }}
                  className={`rounded-lg border p-1 ${
                    isCmp
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-slate-200 text-slate-400 dark:border-slate-700'
                  }`}
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="num-tabular text-base font-bold text-slate-900 dark:text-slate-100">
                {formatCurrency(product.basePrice)}
              </span>

              <span
                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  STOCK_STATUS_BADGE_CLASSES[product.stockStatus]
                }`}
              >
                {STOCK_STATUS_LABELS[product.stockStatus]} (
                <span className="num-tabular">{formatInt(product.stockQty)}</span>)
              </span>
            </div>

            {!hideCostAndMargin && (
              <div className="mb-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-950">
                <span className="text-slate-500">
                  التكلفة:{' '}
                  <strong className="num-tabular text-slate-700 dark:text-slate-200">
                    {formatCurrency(product.costPrice)}
                  </strong>
                </span>
                <span className="text-emerald-700 dark:text-emerald-400">
                  الهامش:{' '}
                  <strong className="num-tabular">
                    {formatPercent(product.marginPct)}
                  </strong>
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <span className="num-tabular font-mono">
                <bdi dir="ltr">{product.barcode || 'بدون باركود'}</bdi>
              </span>
              <span className="num-tabular">
                مباع: {formatInt(product.unitsSold)} قطعة
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
