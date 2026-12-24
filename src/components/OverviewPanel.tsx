import { useMemo } from 'react';
import {
  AlertTriangle,
  Boxes,
  Package,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatCurrency, formatInt } from '../lib/format';
import { usePreferencesStore } from '../store/usePreferencesStore';
import type { CatalogPayload, StockStatus } from '../types/catalog';

interface OverviewPanelProps {
  payload: CatalogPayload;
  onJumpToFilter: (patch: {
    brand?: string;
    stockStatus?: StockStatus;
    needsReview?: boolean;
  }) => void;
}

export function OverviewPanel({ payload, onJumpToFilter }: OverviewPanelProps) {
  const { hideCostAndMargin } = usePreferencesStore();
  const { meta, products } = payload;

  const stats = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let needsReview = 0;

    const byBrand = new Map<
      string,
      { brand: string; count: number; stock: number; revenue: number }
    >();

    for (const p of products) {
      if (p.stockStatus === 'in_stock') inStock++;
      else if (p.stockStatus === 'low_stock') lowStock++;
      else outOfStock++;

      if (p.needsReview) needsReview++;

      const entry = byBrand.get(p.brand) ?? {
        brand: p.brand,
        count: 0,
        stock: 0,
        revenue: 0,
      };
      entry.count++;
      entry.stock += p.stockQty;
      entry.revenue += p.salesRevenue;
      byBrand.set(p.brand, entry);
    }

    const topBrands = Array.from(byBrand.values())
      .sort((a, b) => b.revenue - a.revenue || b.count - a.count)
      .slice(0, 10);

    return { inStock, lowStock, outOfStock, needsReview, topBrands };
  }, [products]);

  const maxBrandRev = Math.max(1, ...stats.topBrands.map((b) => b.revenue));

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>إجمالي الأصناف</span>
            <Package className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 num-tabular text-2xl font-bold">{formatInt(meta.totalProducts)}</p>
          <p className="mt-1 text-xs text-slate-500">
            الماركات: <span className="num-tabular font-medium">{meta.brands.length}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>إجمالي القطع المتاحة</span>
            <Boxes className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 num-tabular text-2xl font-bold">{formatInt(meta.totalStockUnits)}</p>
          <p className="mt-1 text-xs text-slate-500">
            متوفر: <span className="num-tabular font-semibold text-emerald-700 dark:text-emerald-400">{stats.inStock}</span> • نافذ:{' '}
            <span className="num-tabular font-semibold text-rose-600 dark:text-rose-400">{stats.outOfStock}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>القيمة البيعية للمخزون</span>
            <TrendingUp className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 num-tabular text-2xl font-bold">
            {formatCurrency(meta.totalStockRetailValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">محسوبة بسعر البيع الأساسي</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>قيمة التكلفة بالمخزون</span>
            <Wallet className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-2 num-tabular text-2xl font-bold">
            {hideCostAndMargin
              ? 'مخفية'
              : formatCurrency(meta.totalStockCostValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {hideCostAndMargin
              ? 'فعّل زر إظهار التكلفة من الأعلى'
              : 'مجموع (الكمية × التكلفة)'}
          </p>
        </div>
      </div>

      {/* Clickable Stock Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-bold">صحة المخزون (اضغط للتصفية)</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => onJumpToFilter({ stockStatus: 'in_stock' })}
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-right transition hover:border-emerald-400 dark:border-emerald-900/60 dark:bg-emerald-950/40"
            >
              <span className="block text-xs text-emerald-700 dark:text-emerald-300">متوفر</span>
              <span className="mt-1 block num-tabular text-xl font-bold text-emerald-800 dark:text-emerald-200">
                {formatInt(stats.inStock)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToFilter({ stockStatus: 'low_stock' })}
              className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-right transition hover:border-amber-400 dark:border-amber-900/60 dark:bg-amber-950/40"
            >
              <span className="block text-xs text-amber-800 dark:text-amber-300">منخفض</span>
              <span className="mt-1 block num-tabular text-xl font-bold text-amber-900 dark:text-amber-200">
                {formatInt(stats.lowStock)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToFilter({ stockStatus: 'out_of_stock' })}
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-right transition hover:border-rose-400 dark:border-rose-900/60 dark:bg-rose-950/40"
            >
              <span className="block text-xs text-rose-700 dark:text-rose-300">نافذ</span>
              <span className="mt-1 block num-tabular text-xl font-bold text-rose-800 dark:text-rose-200">
                {formatInt(stats.outOfStock)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToFilter({ needsReview: true })}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-right transition hover:border-amber-400 dark:border-slate-700 dark:bg-slate-800"
            >
              <span className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                <span>تحتاج مراجعة</span>
              </span>
              <span className="mt-1 block num-tabular text-xl font-bold">
                {formatInt(stats.needsReview)}
              </span>
            </button>
          </div>
        </div>

        {/* Top Brands */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-bold">أعلى الماركات إيرادًا (اضغط للتصفية)</h3>
          <div className="space-y-2.5">
            {stats.topBrands.map((b) => {
              const pct = Math.max(4, Math.round((b.revenue / maxBrandRev) * 100));
              return (
                <button
                  key={b.brand}
                  type="button"
                  onClick={() => onJumpToFilter({ brand: b.brand })}
                  className="block w-full text-right group"
                >
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 group-hover:text-amber-700 dark:text-slate-200 dark:group-hover:text-amber-300">
                      <bdi dir="auto">{b.brand}</bdi>{' '}
                      <span className="num-tabular font-normal text-slate-400">
                        ({b.count} صنف)
                      </span>
                    </span>
                    <span className="num-tabular font-semibold text-slate-800 dark:text-slate-200">
                      {formatCurrency(b.revenue)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-amber-500 transition-all group-hover:bg-amber-600"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
