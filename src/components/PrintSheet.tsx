import { Printer } from 'lucide-react';
import {
  formatCurrency,
  formatInt,
  formatShortDate,
  STOCK_STATUS_LABELS,
} from '../lib/format';
import { usePreferencesStore } from '../store/usePreferencesStore';
import type { CatalogMeta, ProductRecord } from '../types/catalog';

interface PrintSheetProps {
  meta: CatalogMeta;
  products: ProductRecord[];
}

export function PrintSheet({ meta, products }: PrintSheetProps) {
  const { hideCostAndMargin } = usePreferencesStore();

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold">نسخة الطباعة النظيفة</h2>
          <p className="text-xs text-slate-500">
            تطبع النتائج الظاهرة حاليًا (<span className="num-tabular">{products.length}</span> صنف) مع احترام وضع إخفاء التكلفة.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
        >
          <Printer className="h-4 w-4" />
          <span>طباعة / حفظ PDF</span>
        </button>
      </div>

      <div className="print-only-clean rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 dark:border-slate-800">
        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h1 className="text-lg font-bold">قائمة منتجات EasyBiz</h1>
            <p className="text-xs text-slate-500">
              تاريخ البيانات: <bdi dir="ltr">{formatShortDate(meta.dataThrough)}</bdi> • العدد: <span className="num-tabular">{products.length}</span>
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-500">للقراءة فقط</span>
        </div>

        <table className="w-full border-collapse text-right text-xs">
          <thead>
            <tr className="border-b-2 border-slate-300 bg-slate-100">
              <th className="p-2">#</th>
              <th className="p-2">المنتج</th>
              <th className="p-2">الباركود</th>
              <th className="p-2">الماركة</th>
              <th className="p-2">سعر البيع</th>
              {!hideCostAndMargin && <th className="p-2">التكلفة</th>}
              <th className="p-2">الرصيد</th>
              <th className="p-2">الحالة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {products.map((p, idx) => (
              <tr key={p.id}>
                <td className="p-2 num-tabular">{idx + 1}</td>
                <td className="p-2 font-semibold">
                  <bdi dir="auto">{p.name}</bdi>
                </td>
                <td className="p-2 num-tabular font-mono">
                  <bdi dir="ltr">{p.barcode || '—'}</bdi>
                </td>
                <td className="p-2">
                  <bdi dir="auto">{p.brand}</bdi>
                </td>
                <td className="p-2 num-tabular font-semibold">
                  {formatCurrency(p.basePrice)}
                </td>
                {!hideCostAndMargin && (
                  <td className="p-2 num-tabular">{formatCurrency(p.costPrice)}</td>
                )}
                <td className="p-2 num-tabular">{formatInt(p.stockQty)}</td>
                <td className="p-2">{STOCK_STATUS_LABELS[p.stockStatus]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
