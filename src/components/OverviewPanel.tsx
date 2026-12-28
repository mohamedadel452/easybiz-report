import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  CalendarDays,
  Layers,
  Package,
  PackagePlus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatCurrency, formatInt } from '../lib/format';
import { usePreferencesStore } from '../store/usePreferencesStore';
import type { CatalogPayload, StockStatus } from '../types/catalog';

interface OverviewPanelProps {
  payload: CatalogPayload;
  onJumpToFilter: (patch: {
    category?: string;
    brand?: string;
    stockStatus?: StockStatus;
    needsReview?: boolean;
  }) => void;
}

const AR_MONTHS: Record<string, string> = {
  '01': 'يناير',
  '02': 'فبراير',
  '03': 'مارس',
  '04': 'أبريل',
  '05': 'مايو',
  '06': 'يونيو',
  '07': 'يوليو',
  '08': 'أغسطس',
  '09': 'سبتمبر',
  '10': 'أكتوبر',
  '11': 'نوفمبر',
  '12': 'ديسمبر',
};

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  if (!y || !m) return ym;
  return `${AR_MONTHS[m] ?? m} ${y}`;
}

export function OverviewPanel({ payload, onJumpToFilter }: OverviewPanelProps) {
  const { hideCostAndMargin } = usePreferencesStore();
  const { meta, products } = payload;
  const stockInMonths = useMemo(() => meta.stockInMonthly ?? [], [meta.stockInMonthly]);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    () => stockInMonths[0]?.month ?? 'all'
  );

  const stats = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let needsReview = 0;

    const byBrand = new Map<
      string,
      { brand: string; count: number; stock: number; revenue: number }
    >();
    const byCategoryVal = new Map<
      string,
      { category: string; isBrandFallback: boolean; count: number; units: number; costValue: number; retailValue: number }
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

      if (p.stockQty > 0) {
        const hasRealCat = p.category && p.category !== 'غير مصنف';
        const catKey = hasRealCat
          ? p.category
          : p.brand && p.brand !== 'بدون ماركة'
            ? p.brand
            : 'غير مصنف';
        const catEntry = byCategoryVal.get(catKey) ?? {
          category: catKey,
          isBrandFallback: !hasRealCat && p.brand !== 'بدون ماركة',
          count: 0,
          units: 0,
          costValue: 0,
          retailValue: 0,
        };
        catEntry.count++;
        catEntry.units += p.stockQty;
        catEntry.costValue += p.stockQty * Math.max(0, p.costPrice);
        catEntry.retailValue += p.stockQty * Math.max(0, p.basePrice);
        byCategoryVal.set(catKey, catEntry);
      }
    }

    const topBrands = Array.from(byBrand.values())
      .sort((a, b) => b.revenue - a.revenue || b.count - a.count)
      .slice(0, 10);

    const categoryValuation = Array.from(byCategoryVal.values())
      .sort((a, b) =>
        hideCostAndMargin
          ? b.retailValue - a.retailValue
          : b.costValue - a.costValue || b.retailValue - a.retailValue
      )
      .slice(0, 10);

    return { inStock, lowStock, outOfStock, needsReview, topBrands, categoryValuation };
  }, [products, hideCostAndMargin]);

  const activeStockIn = useMemo(() => {
    if (stockInMonths.length === 0) return null;
    if (selectedMonth === 'all') {
      const catAgg = new Map<string, { category: string; units: number; costValue: number; retailValue: number }>();
      let units = 0;
      let costValue = 0;
      let retailValue = 0;
      let receiptCount = 0;
      let distinctProducts = 0;
      for (const m of stockInMonths) {
        units += m.units;
        costValue += m.costValue;
        retailValue += m.retailValue;
        receiptCount += m.receiptCount;
        distinctProducts = Math.max(distinctProducts, m.distinctProducts);
        for (const c of m.byCategory ?? []) {
          const prev = catAgg.get(c.category) ?? { category: c.category, units: 0, costValue: 0, retailValue: 0 };
          prev.units += c.units;
          prev.costValue += c.costValue;
          prev.retailValue += c.retailValue;
          catAgg.set(c.category, prev);
        }
      }
      return {
        month: 'all',
        receiptCount,
        distinctProducts,
        units,
        costValue,
        retailValue,
        byCategory: Array.from(catAgg.values())
          .sort((a, b) => b.costValue - a.costValue)
          .slice(0, 10),
      };
    }
    return stockInMonths.find((m) => m.month === selectedMonth) ?? stockInMonths[0]!;
  }, [stockInMonths, selectedMonth]);

  const maxBrandRev = Math.max(1, ...stats.topBrands.map((b) => b.revenue));
  const maxCatVal = Math.max(
    1,
    ...stats.categoryValuation.map((c) => (hideCostAndMargin ? c.retailValue : c.costValue))
  );
  const maxMonthlyIn = Math.max(
    1,
    ...stockInMonths.map((m) => (hideCostAndMargin ? m.retailValue : m.costValue))
  );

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

      {/* Category Stock Valuation + Monthly Stock-In Value */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Stock Valuation by Category (matching ERP Inventory Tab) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold">
              <Layers className="h-4 w-4 text-emerald-600" />
              <span>قيمة المخزون حسب التصنيف / الصنف (اضغط للتصفية)</span>
            </h3>
            <span className="text-[11px] text-slate-500">
              {hideCostAndMargin ? 'بالقيمة البيعية' : 'بالتكلفة الحالية'}
            </span>
          </div>
          {stats.categoryValuation.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">لا توجد كميات متاحة بالمخزن.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.categoryValuation.map((c) => {
                const metricVal = hideCostAndMargin ? c.retailValue : c.costValue;
                const pct = Math.max(4, Math.round((metricVal / maxCatVal) * 100));
                return (
                  <button
                    key={c.category}
                    type="button"
                    onClick={() =>
                      onJumpToFilter(
                        c.isBrandFallback ? { brand: c.category } : { category: c.category }
                      )
                    }
                    className="block w-full text-right group"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-700 group-hover:text-emerald-700 dark:text-slate-200 dark:group-hover:text-emerald-300">
                        <bdi dir="auto">{c.category}</bdi>{' '}
                        <span className="num-tabular font-normal text-slate-400">
                          ({formatInt(c.units)} قطعة • {c.count} صنف)
                        </span>
                      </span>
                      <span className="num-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(metricVal)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full rounded-full bg-emerald-500 transition-all group-hover:bg-emerald-600"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Monthly Stock-In Value Report */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold">
              <PackagePlus className="h-4 w-4 text-amber-600" />
              <span>قيمة المنتجات المُدخلة للمخزون</span>
            </h3>
            {stockInMonths.length > 0 && (
              <div className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                <select
                  aria-label="اختيار الشهر لتقرير المُدخل للمخزون"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="all">إجمالي كل الشهور</option>
                  {stockInMonths.map((m) => (
                    <option key={m.month} value={m.month}>
                      {formatMonthLabel(m.month)} ({m.month})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {!activeStockIn ? (
            <p className="py-6 text-center text-xs text-slate-500">
              قم بتحديث البيانات من EasyBiz لإظهار قيمة البضاعة المُدخلة شهريًا.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    تكلفة المُدخل
                  </span>
                  <span className="mt-1 block num-tabular text-sm font-bold text-slate-900 dark:text-slate-100">
                    {hideCostAndMargin ? 'مخفية' : formatCurrency(activeStockIn.costValue)}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    القيمة البيعية
                  </span>
                  <span className="mt-1 block num-tabular text-sm font-bold text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(activeStockIn.retailValue)}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    القطع المُدخلة
                  </span>
                  <span className="mt-1 block num-tabular text-sm font-bold">
                    {formatInt(activeStockIn.units)}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    حركات الإدخال
                  </span>
                  <span className="mt-1 block num-tabular text-sm font-bold">
                    {formatInt(activeStockIn.receiptCount)}{' '}
                    <span className="text-[11px] font-normal text-slate-400">
                      ({formatInt(activeStockIn.distinctProducts)} صنف)
                    </span>
                  </span>
                </div>
              </div>

              {/* Clickable Monthly Comparison */}
              <div>
                <p className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  المُدخل شهريًا (اضغط على أي شهر لعرض تفاصيله):
                </p>
                <div className="space-y-1.5">
                  {stockInMonths.slice(0, 6).map((m) => {
                    const mVal = hideCostAndMargin ? m.retailValue : m.costValue;
                    const pct = Math.max(4, Math.round((mVal / maxMonthlyIn) * 100));
                    const isSel = selectedMonth === m.month;
                    return (
                      <button
                        key={m.month}
                        type="button"
                        onClick={() => setSelectedMonth(m.month)}
                        className={`block w-full rounded-lg px-2 py-1 text-right transition ${
                          isSel
                            ? 'bg-amber-50 ring-1 ring-amber-400 dark:bg-amber-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="font-semibold">
                            {formatMonthLabel(m.month)}{' '}
                            <span className="num-tabular font-normal text-slate-400">
                              ({formatInt(m.units)} قطعة)
                            </span>
                          </span>
                          <span className="num-tabular font-bold text-slate-800 dark:text-slate-200">
                            {formatCurrency(mVal)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full ${
                              isSel ? 'bg-amber-600' : 'bg-sky-500'
                            }`}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(activeStockIn.byCategory ?? []).length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    أعلى التصنيفات المُدخلة في{' '}
                    {selectedMonth === 'all' ? 'كل الشهور' : formatMonthLabel(selectedMonth)}:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(activeStockIn.byCategory ?? []).slice(0, 6).map((c) => (
                      <span
                        key={c.category}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                      >
                        <strong className="font-semibold">{c.category}</strong>
                        <span className="num-tabular text-slate-500">
                          {formatInt(c.units)} قطعة •{' '}
                          {formatCurrency(hideCostAndMargin ? c.retailValue : c.costValue)}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
