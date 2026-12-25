import { Trash2, X } from 'lucide-react';
import {
  formatCurrency,
  formatInt,
  formatPercent,
  STOCK_STATUS_BADGE_CLASSES,
  STOCK_STATUS_LABELS,
} from '../lib/format';
import { usePreferencesStore } from '../store/usePreferencesStore';
import type { ProductRecord } from '../types/catalog';

interface ComparePanelProps {
  products: ProductRecord[];
  onOpenProduct: (product: ProductRecord) => void;
}

export function ComparePanel({ products, onOpenProduct }: ComparePanelProps) {
  const {
    compareIds,
    hideCostAndMargin,
    toggleCompare,
    clearCompare,
  } = usePreferencesStore();

  const selected = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is ProductRecord => Boolean(p));

  if (selected.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">مقارنة المنتجات (حتى 4 أصناف)</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          اضغط على أيقونة المقارنة بجانب أي منتج في الكتالوج لإضافته هنا ومقارنة الأسعار والهامش والمخزون جنبًا إلى جنب.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">
            مقارنة المنتجات (<span className="num-tabular">{selected.length}</span> / 4)
          </h2>
          <p className="text-[11px] text-slate-500 sm:hidden">
            اسحب الجدول أفقيًا لمقارنة جميع الأعمدة.
          </p>
        </div>
        <button
          type="button"
          onClick={clearCompare}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>مسح المقارنة</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[640px] border-collapse text-right text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
              <th className="w-40 p-3.5 text-xs font-bold text-slate-500">البند</th>
              {selected.map((p) => (
                <th key={p.id} className="p-3.5 align-top">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(p)}
                      className="text-right font-bold text-slate-900 hover:text-amber-700 dark:text-slate-100"
                    >
                      <bdi dir="auto">{p.name}</bdi>
                    </button>
                    <button
                      type="button"
                      aria-label={`إزالة ${p.name}`}
                      onClick={() => toggleCompare(p.id)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600 dark:hover:bg-slate-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            <tr>
              <td className="p-3 text-xs font-semibold text-slate-500">الماركة</td>
              {selected.map((p) => (
                <td key={p.id} className="p-3">
                  <bdi dir="auto">{p.brand}</bdi>
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3 text-xs font-semibold text-slate-500">الحجم</td>
              {selected.map((p) => (
                <td key={p.id} className="p-3 num-tabular">
                  {p.sizeMl ? <bdi dir="ltr">{p.sizeMl} ml</bdi> : '—'}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3 text-xs font-semibold text-slate-500">سعر البيع</td>
              {selected.map((p) => (
                <td key={p.id} className="p-3 num-tabular font-bold">
                  {formatCurrency(p.basePrice)}
                </td>
              ))}
            </tr>
            {!hideCostAndMargin && (
              <>
                <tr>
                  <td className="p-3 text-xs font-semibold text-slate-500">التكلفة</td>
                  {selected.map((p) => (
                    <td key={p.id} className="p-3 num-tabular">
                      {formatCurrency(p.costPrice)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 text-xs font-semibold text-slate-500">الهامش %</td>
                  {selected.map((p) => (
                    <td
                      key={p.id}
                      className="p-3 num-tabular font-semibold text-emerald-700 dark:text-emerald-400"
                    >
                      {formatPercent(p.marginPct)}
                    </td>
                  ))}
                </tr>
              </>
            )}
            <tr>
              <td className="p-3 text-xs font-semibold text-slate-500">الرصيد المتاح</td>
              {selected.map((p) => (
                <td key={p.id} className="p-3">
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${
                      STOCK_STATUS_BADGE_CLASSES[p.stockStatus]
                    }`}
                  >
                    {STOCK_STATUS_LABELS[p.stockStatus]} ({formatInt(p.stockQty)})
                  </span>
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3 text-xs font-semibold text-slate-500">القطع المباعة</td>
              {selected.map((p) => (
                <td key={p.id} className="p-3 num-tabular">
                  {formatInt(p.unitsSold)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3 text-xs font-semibold text-slate-500">إيراد المبيعات</td>
              {selected.map((p) => (
                <td key={p.id} className="p-3 num-tabular font-semibold">
                  {formatCurrency(p.salesRevenue)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
