import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  GitCompareArrows,
  Heart,
  X,
} from 'lucide-react';
import {
  formatCurrency,
  formatInt,
  formatPercent,
  formatShortDate,
  STOCK_STATUS_BADGE_CLASSES,
  STOCK_STATUS_LABELS,
} from '../lib/format';
import { usePreferencesStore } from '../store/usePreferencesStore';
import type { ProductRecord } from '../types/catalog';

interface ProductDrawerProps {
  product: ProductRecord | null;
  onClose: () => void;
}

export function ProductDrawer({ product, onClose }: ProductDrawerProps) {
  const [copied, setCopied] = useState(false);
  const {
    hideCostAndMargin,
    favoriteIds,
    compareIds,
    toggleFavorite,
    toggleCompare,
  } = usePreferencesStore();

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const isFav = favoriteIds.includes(product.id);
  const isCmp = compareIds.includes(product.id);

  const copyBarcode = async () => {
    if (!product.barcode) return;
    try {
      await navigator.clipboard.writeText(product.barcode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`تفاصيل ${product.name}`}
      className="fixed inset-0 z-50 flex justify-start bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white p-6 shadow-2xl dark:bg-slate-900"
      >
        <div className="mb-5 flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="min-w-0">
            <span
              className={`mb-2 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                STOCK_STATUS_BADGE_CLASSES[product.stockStatus]
              }`}
            >
              {STOCK_STATUS_LABELS[product.stockStatus]}
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              <bdi dir="auto">{product.name}</bdi>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              رقم الصنف <span className="num-tabular">#{product.id}</span>
            </p>
          </div>

          <button
            type="button"
            aria-label="إغلاق التفاصيل"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Actions */}
        <div className="mb-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => toggleFavorite(product.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              isFav
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
            }`}
          >
            <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
            <span>{isFav ? 'في المفضلة' : 'إضافة للمفضلة'}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleCompare(product.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              isCmp
                ? 'border-amber-600 bg-amber-600 text-white'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
            }`}
          >
            <GitCompareArrows className="h-4 w-4" />
            <span>{isCmp ? 'مُضاف للمقارنة' : 'أضف للمقارنة'}</span>
          </button>

          {product.barcode && (
            <button
              type="button"
              onClick={copyBarcode}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copied ? 'تم نسخ الباركود' : 'نسخ الباركود'}</span>
            </button>
          )}
        </div>

        {product.needsReview && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="mb-1 flex items-center gap-1.5 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>تنبيه جودة البيانات</span>
            </p>
            <ul className="list-inside list-disc space-y-0.5">
              {product.reviewReasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Pricing & Margin */}
        <div className="mb-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
            <p className="text-xs text-slate-500">سعر البيع</p>
            <p className="mt-1 num-tabular text-xl font-bold text-slate-900 dark:text-slate-100">
              {formatCurrency(product.basePrice)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
            <p className="text-xs text-slate-500">الرصيد المتاح</p>
            <p className="mt-1 num-tabular text-xl font-bold text-slate-900 dark:text-slate-100">
              {formatInt(product.stockQty)}{' '}
              <span className="text-xs font-normal text-slate-500">
                (الحد: {formatInt(product.minLimit)})
              </span>
            </p>
          </div>

          {!hideCostAndMargin && (
            <>
              <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                <p className="text-xs text-slate-500">سعر التكلفة</p>
                <p className="mt-1 num-tabular text-lg font-bold text-slate-800 dark:text-slate-200">
                  {formatCurrency(product.costPrice)}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  الربح والهامش
                </p>
                <p className="mt-1 num-tabular text-lg font-bold text-emerald-800 dark:text-emerald-200">
                  {formatCurrency(product.profit)} ({formatPercent(product.marginPct)})
                </p>
              </div>
            </>
          )}
        </div>

        {/* Attributes */}
        <dl className="space-y-3 rounded-2xl border border-slate-200 p-4 text-sm dark:border-slate-800">
          <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
            <dt className="text-slate-500">الباركود</dt>
            <dd className="num-tabular font-mono font-medium">
              <bdi dir="ltr">{product.barcode || '—'}</bdi>
            </dd>
          </div>
          <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
            <dt className="text-slate-500">الماركة</dt>
            <dd className="font-medium">
              <bdi dir="auto">{product.brand}</bdi>
            </dd>
          </div>
          <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
            <dt className="text-slate-500">التصنيف</dt>
            <dd className="font-medium">
              <bdi dir="auto">{product.category}</bdi>
            </dd>
          </div>
          <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
            <dt className="text-slate-500">الحجم المستخلص</dt>
            <dd className="num-tabular font-medium">
              {product.sizeMl ? <bdi dir="ltr">{product.sizeMl} ml</bdi> : 'غير مذكور'}
            </dd>
          </div>
          <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
            <dt className="text-slate-500">القطع المباعة (فواتير مكتملة)</dt>
            <dd className="num-tabular font-semibold">{formatInt(product.unitsSold)}</dd>
          </div>
          <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
            <dt className="text-slate-500">إجمالي إيراد الصنف</dt>
            <dd className="num-tabular font-semibold">
              {formatCurrency(product.salesRevenue)}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">تاريخ آخر عملية بيع</dt>
            <dd className="num-tabular font-medium">
              <bdi dir="ltr">{formatShortDate(product.lastSoldDate)}</bdi>
            </dd>
          </div>
        </dl>

        {product.description && (
          <div className="mt-5 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="mb-1 text-xs font-bold text-slate-500">الوصف</h3>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <bdi dir="auto">{product.description}</bdi>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
