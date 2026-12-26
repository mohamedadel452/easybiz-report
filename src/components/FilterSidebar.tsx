import { useState } from 'react';
import {
  BookmarkPlus,
  FilterX,
  Info,
  Trash2,
  X,
} from 'lucide-react';
import { STOCK_STATUS_LABELS } from '../lib/format';
import type { SortRule } from '../lib/searchEngine';
import { usePreferencesStore } from '../store/usePreferencesStore';
import {
  DEFAULT_FILTERS,
  type CatalogFilters,
  type QuickPresetId,
  type StockStatus,
  type ViewMode,
} from '../types/catalog';

interface FilterSidebarProps {
  filters: CatalogFilters;
  sortRules: SortRule[];
  viewMode: ViewMode;
  categories: string[];
  brands: string[];
  categoryBrandOverlapRatio: number;
  onChangeFilters: (next: CatalogFilters) => void;
  onApplySavedView: (filters: CatalogFilters, sortRules: SortRule[], viewMode: ViewMode) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const PRESETS: Array<{ id: QuickPresetId; label: string }> = [
  { id: 'all', label: 'كل الأصناف' },
  { id: 'in_stock', label: 'متوفر بالمخزون' },
  { id: 'low_stock', label: 'مخزون منخفض' },
  { id: 'out_of_stock', label: 'نفذ من المخزون' },
  { id: 'top_sellers', label: 'الأكثر مبيعًا' },
  { id: 'needs_review', label: 'تحتاج مراجعة' },
];

export function FilterSidebar({
  filters,
  sortRules,
  viewMode,
  categories,
  brands,
  categoryBrandOverlapRatio,
  onChangeFilters,
  onApplySavedView,
  mobileOpen,
  onCloseMobile,
}: FilterSidebarProps) {
  const [brandQuery, setBrandQuery] = useState('');
  const [viewName, setViewName] = useState('');
  const { savedViews, saveView, deleteView } = usePreferencesStore();

  const toggleItem = (list: string[], value: string): string[] =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

  const toggleStatus = (status: StockStatus) => {
    const next = filters.stockStatuses.includes(status)
      ? filters.stockStatuses.filter((s) => s !== status)
      : [...filters.stockStatuses, status];
    onChangeFilters({ ...filters, stockStatuses: next });
  };

  const filteredBrands = brandQuery.trim()
    ? brands.filter((b) => b.toLowerCase().includes(brandQuery.trim().toLowerCase()))
    : brands;

  const hasActiveFilters =
    filters.query !== '' ||
    filters.categories.length > 0 ||
    filters.brands.length > 0 ||
    filters.stockStatuses.length > 0 ||
    filters.minPrice !== null ||
    filters.maxPrice !== null ||
    filters.onlyFavorites ||
    filters.onlyNeedsReview ||
    filters.preset !== 'all';

  const body = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold">تصفية ومناظير سريعة</h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => onChangeFilters({ ...DEFAULT_FILTERS, query: filters.query })}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
          >
            <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
            <span>مسح الكل</span>
          </button>
        )}
      </div>

      {/* Quick Presets */}
      <div>
        <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          قوالب جاهزة
        </p>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => {
            const active = filters.preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangeFilters({ ...filters, preset: p.id })}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-amber-600 bg-amber-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stock Status */}
      <div>
        <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          حالة المخزون
        </p>
        <div className="space-y-1.5">
          {(['in_stock', 'low_stock', 'out_of_stock'] as StockStatus[]).map((st) => (
            <label
              key={st}
              className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
            >
              <input
                type="checkbox"
                checked={filters.stockStatuses.includes(st)}
                onChange={() => toggleStatus(st)}
                className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
              <span>{STOCK_STATUS_LABELS[st]}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          نطاق سعر البيع (ج.م)
        </p>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            dir="ltr"
            placeholder="من"
            value={filters.minPrice ?? ''}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                minPrice: e.target.value === '' ? null : Number(e.target.value),
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs num-tabular outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="number"
            min={0}
            dir="ltr"
            placeholder="إلى"
            value={filters.maxPrice ?? ''}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                maxPrice: e.target.value === '' ? null : Number(e.target.value),
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs num-tabular outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </div>

      {/* Overlap explanation banner if brand === category across many items */}
      {categoryBrandOverlapRatio >= 0.7 && (
        <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            التصنيف والماركة متطابقان في{' '}
            <span className="num-tabular font-semibold">
              {Math.round(categoryBrandOverlapRatio * 100)}%
            </span>{' '}
            من الأصناف في قاعدة البيانات.
          </span>
        </div>
      )}

      {/* Brands */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            الماركة ({brands.length})
          </p>
          {filters.brands.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, brands: [] })}
              className="text-[11px] text-amber-700 hover:underline dark:text-amber-300"
            >
              إلغاء ({filters.brands.length})
            </button>
          )}
        </div>
        <input
          type="text"
          value={brandQuery}
          onChange={(e) => setBrandQuery(e.target.value)}
          placeholder="ابحث داخل الماركات..."
          className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-950"
        />
        <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
          {filteredBrands.map((brand) => (
            <label
              key={brand}
              className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
            >
              <input
                type="checkbox"
                checked={filters.brands.includes(brand)}
                onChange={() =>
                  onChangeFilters({
                    ...filters,
                    brands: toggleItem(filters.brands, brand),
                  })
                }
                className="h-3.5 w-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
              <span className="truncate">{brand}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Categories */}
      {categoryBrandOverlapRatio < 0.95 && (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              التصنيف ({categories.length})
            </p>
            {filters.categories.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, categories: [] })}
                className="text-[11px] text-amber-700 hover:underline dark:text-amber-300"
              >
                إلغاء ({filters.categories.length})
              </button>
            )}
          </div>
          <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
            {categories.map((cat) => (
              <label
                key={cat}
                className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
              >
                <input
                  type="checkbox"
                  checked={filters.categories.includes(cat)}
                  onChange={() =>
                    onChangeFilters({
                      ...filters,
                      categories: toggleItem(filters.categories, cat),
                    })
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <span className="truncate">{cat}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Saved Views */}
      <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
        <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          المناظير المحفوظة
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!viewName.trim()) return;
            saveView({
              id: `${Date.now()}`,
              name: viewName.trim(),
              filters,
              sortRules,
              viewMode,
            });
            setViewName('');
          }}
          className="mb-2 flex gap-1.5"
        >
          <input
            type="text"
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            placeholder="اسم المنظور الحالي..."
            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            title="حفظ المنظور الحالي"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700"
          >
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>حفظ</span>
          </button>
        </form>
        {savedViews.length > 0 ? (
          <div className="space-y-1">
            {savedViews.map((sv) => (
              <div
                key={sv.id}
                className="flex items-center justify-between gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-800"
              >
                <button
                  type="button"
                  onClick={() => onApplySavedView(sv.filters, sv.sortRules, sv.viewMode)}
                  className="truncate font-medium text-slate-700 hover:text-amber-700 dark:text-slate-200"
                >
                  {sv.name}
                </button>
                <button
                  type="button"
                  aria-label={`حذف منظور ${sv.name}`}
                  onClick={() => deleteView(sv.id)}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-slate-400">لا توجد مناظير محفوظة بعد.</p>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:block">
        {body}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="فلاتر البحث"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs lg:hidden"
        >
          <div className="h-full w-80 max-w-full overflow-y-auto bg-white p-5 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <span className="text-sm font-bold">الفلاتر</span>
              <button
                type="button"
                aria-label="إغلاق الفلاتر"
                onClick={onCloseMobile}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {body}
          </div>
        </div>
      )}
    </>
  );
}
