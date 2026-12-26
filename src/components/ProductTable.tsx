import { useEffect, useMemo, useRef, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowDown,
  ArrowUp,
  Columns3,
  GitCompareArrows,
  Heart,
  Pin,
  PinOff,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  formatCurrency,
  formatInt,
  formatPercent,
  STOCK_STATUS_BADGE_CLASSES,
  STOCK_STATUS_LABELS,
} from '../lib/format';
import type { SortRule } from '../lib/searchEngine';
import {
  usePreferencesStore,
  type ColumnKey,
} from '../store/usePreferencesStore';
import type { ProductRecord, SortField } from '../types/catalog';

interface ProductTableProps {
  products: ProductRecord[];
  sortRules: SortRule[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  onOpenProduct: (product: ProductRecord) => void;
  onToggleSort: (field: SortField, appendMulti: boolean) => void;
}

const COLUMN_LABELS: Record<ColumnKey, string> = {
  favorite: 'مفضلة',
  name: 'اسم المنتج',
  barcode: 'الباركود',
  brand: 'الماركة',
  category: 'التصنيف',
  sizeMl: 'الحجم',
  basePrice: 'سعر البيع',
  costPrice: 'التكلفة',
  profit: 'الربح',
  marginPct: 'الهامش %',
  stockQty: 'المخزون',
  stockStatus: 'الحالة',
  unitsSold: 'المبيعات',
  salesRevenue: 'الإيراد',
  compare: 'مقارنة',
};

const SORTABLE_COLUMN_TO_FIELD: Partial<Record<ColumnKey, SortField>> = {
  name: 'name',
  brand: 'brand',
  category: 'category',
  sizeMl: 'sizeMl',
  basePrice: 'basePrice',
  costPrice: 'costPrice',
  profit: 'profit',
  marginPct: 'marginPct',
  stockQty: 'stockQty',
  stockStatus: 'stockStatus',
  unitsSold: 'unitsSold',
  salesRevenue: 'salesRevenue',
};

export function ProductTable({
  products,
  sortRules,
  selectedIndex,
  onSelectIndex,
  onOpenProduct,
  onToggleSort,
}: ProductTableProps) {
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const parentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!customizeOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCustomizeOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [customizeOpen]);

  const {
    hideCostAndMargin,
    columnOrder,
    visibleColumns,
    columnSizing,
    pinnedColumns,
    favoriteIds,
    compareIds,
    toggleColumnVisibility,
    moveColumn,
    setColumnSizing,
    togglePinColumn,
    resetColumns,
    toggleFavorite,
    toggleCompare,
  } = usePreferencesStore();

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const compareSet = useMemo(() => new Set(compareIds), [compareIds]);

  const columns = useMemo<ColumnDef<ProductRecord>[]>(() => {
    const defs: Record<ColumnKey, ColumnDef<ProductRecord>> = {
      favorite: {
        id: 'favorite',
        size: 56,
        minSize: 48,
        header: '★',
        cell: ({ row }) => {
          const isFav = favoriteSet.has(row.original.id);
          return (
            <button
              type="button"
              aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(row.original.id);
              }}
              className={`rounded-lg p-1 transition ${
                isFav
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-300 hover:text-rose-500 dark:text-slate-600'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
            </button>
          );
        },
      },
      name: {
        id: 'name',
        size: 260,
        minSize: 160,
        header: COLUMN_LABELS.name,
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
              <bdi dir="auto">{row.original.name}</bdi>
            </span>
            {row.original.needsReview && (
              <span
                title={row.original.reviewReasons.join(' • ')}
                className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300"
              >
                مراجعة
              </span>
            )}
          </div>
        ),
      },
      barcode: {
        id: 'barcode',
        size: 140,
        minSize: 110,
        header: COLUMN_LABELS.barcode,
        cell: ({ row }) => (
          <span className="num-tabular font-mono text-xs text-slate-600 dark:text-slate-300">
            <bdi dir="ltr">{row.original.barcode || '—'}</bdi>
          </span>
        ),
      },
      brand: {
        id: 'brand',
        size: 135,
        minSize: 95,
        header: COLUMN_LABELS.brand,
        cell: ({ row }) => (
          <span className="truncate text-xs text-slate-700 dark:text-slate-300">
            <bdi dir="auto">{row.original.brand}</bdi>
          </span>
        ),
      },
      category: {
        id: 'category',
        size: 135,
        minSize: 95,
        header: COLUMN_LABELS.category,
        cell: ({ row }) => (
          <span className="truncate text-xs text-slate-600 dark:text-slate-400">
            <bdi dir="auto">{row.original.category}</bdi>
          </span>
        ),
      },
      sizeMl: {
        id: 'sizeMl',
        size: 90,
        minSize: 75,
        header: COLUMN_LABELS.sizeMl,
        cell: ({ row }) => (
          <span className="num-tabular text-xs text-slate-600 dark:text-slate-300">
            {row.original.sizeMl ? (
              <bdi dir="ltr">{row.original.sizeMl} ml</bdi>
            ) : (
              '—'
            )}
          </span>
        ),
      },
      basePrice: {
        id: 'basePrice',
        size: 115,
        minSize: 95,
        header: COLUMN_LABELS.basePrice,
        cell: ({ row }) => (
          <span className="num-tabular font-semibold text-slate-900 dark:text-slate-100">
            {formatCurrency(row.original.basePrice)}
          </span>
        ),
      },
      costPrice: {
        id: 'costPrice',
        size: 110,
        minSize: 90,
        header: COLUMN_LABELS.costPrice,
        cell: ({ row }) => (
          <span className="num-tabular text-xs text-slate-600 dark:text-slate-300">
            {formatCurrency(row.original.costPrice)}
          </span>
        ),
      },
      profit: {
        id: 'profit',
        size: 105,
        minSize: 85,
        header: COLUMN_LABELS.profit,
        cell: ({ row }) => (
          <span
            className={`num-tabular text-xs font-semibold ${
              row.original.profit >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(row.original.profit)}
          </span>
        ),
      },
      marginPct: {
        id: 'marginPct',
        size: 95,
        minSize: 80,
        header: COLUMN_LABELS.marginPct,
        cell: ({ row }) => (
          <span className="num-tabular text-xs font-medium text-slate-700 dark:text-slate-300">
            {formatPercent(row.original.marginPct)}
          </span>
        ),
      },
      stockQty: {
        id: 'stockQty',
        size: 88,
        minSize: 75,
        header: COLUMN_LABELS.stockQty,
        cell: ({ row }) => (
          <span className="num-tabular text-xs font-semibold text-slate-800 dark:text-slate-200">
            {formatInt(row.original.stockQty)}
          </span>
        ),
      },
      stockStatus: {
        id: 'stockStatus',
        size: 105,
        minSize: 90,
        header: COLUMN_LABELS.stockStatus,
        cell: ({ row }) => (
          <span
            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
              STOCK_STATUS_BADGE_CLASSES[row.original.stockStatus]
            }`}
          >
            {STOCK_STATUS_LABELS[row.original.stockStatus]}
          </span>
        ),
      },
      unitsSold: {
        id: 'unitsSold',
        size: 95,
        minSize: 80,
        header: COLUMN_LABELS.unitsSold,
        cell: ({ row }) => (
          <span className="num-tabular text-xs text-slate-700 dark:text-slate-300">
            {formatInt(row.original.unitsSold)}
          </span>
        ),
      },
      salesRevenue: {
        id: 'salesRevenue',
        size: 120,
        minSize: 100,
        header: COLUMN_LABELS.salesRevenue,
        cell: ({ row }) => (
          <span className="num-tabular text-xs font-medium text-slate-700 dark:text-slate-300">
            {formatCurrency(row.original.salesRevenue)}
          </span>
        ),
      },
      compare: {
        id: 'compare',
        size: 64,
        minSize: 56,
        header: 'مقارنة',
        cell: ({ row }) => {
          const isCmp = compareSet.has(row.original.id);
          return (
            <button
              type="button"
              aria-label={isCmp ? 'إزالة من المقارنة' : 'إضافة للمقارنة'}
              onClick={(e) => {
                e.stopPropagation();
                toggleCompare(row.original.id);
              }}
              className={`rounded-lg border p-1 transition ${
                isCmp
                  ? 'border-amber-600 bg-amber-600 text-white'
                  : 'border-slate-200 text-slate-400 hover:border-amber-400 hover:text-amber-700 dark:border-slate-700'
              }`}
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
            </button>
          );
        },
      },
    };

    const sensitiveKeys = new Set<ColumnKey>(['costPrice', 'profit', 'marginPct']);

    return columnOrder
      .filter((key) => visibleColumns[key])
      .filter((key) => !(hideCostAndMargin && sensitiveKeys.has(key)))
      .map((key) => defs[key]);
  }, [
    columnOrder,
    visibleColumns,
    hideCostAndMargin,
    favoriteSet,
    compareSet,
    toggleFavorite,
    toggleCompare,
  ]);

  const table = useReactTable({
    data: products,
    columns,
    state: {
      columnSizing,
    },
    columnResizeMode: 'onChange',
    onColumnSizingChange: (updater) => {
      const next =
        typeof updater === 'function' ? updater(columnSizing) : updater;
      setColumnSizing(next);
    },
    getCoreRowModel: getCoreRowModel(),
  });

  const rows = table.getRowModel().rows;
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 48,
    overscan: 12,
  });

  const customizableKeys = (
    Object.keys(COLUMN_LABELS) as ColumnKey[]
  ).filter((k) => !(hideCostAndMargin && (k === 'costPrice' || k === 'profit' || k === 'marginPct')));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="hidden sm:inline">
          تلميح: اضغط مع <kbd className="rounded border px-1 py-0.5 text-[10px]">Shift</kbd> للفرز بأكثر من عمود، واسحب طرف العمود لتغيير العرض.
        </span>

        <div className="relative">
          <button
            type="button"
            aria-expanded={customizeOpen}
            onClick={() => setCustomizeOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>الأعمدة والتخصيص</span>
          </button>

          {customizeOpen && (
            <>
              <div
                aria-hidden="true"
                onClick={() => setCustomizeOpen(false)}
                className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-none"
              />
              <div
                role="dialog"
                aria-label="تخصيص الأعمدة"
                className="fixed inset-x-3 bottom-16 z-40 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:bottom-auto sm:inset-x-auto sm:left-0 sm:top-10 sm:w-72 sm:shadow-xl"
              >
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    تخصيص الأعمدة
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={resetColumns}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 hover:underline dark:text-amber-300"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>استعادة الافتراضي</span>
                    </button>
                    <button
                      type="button"
                      aria-label="إغلاق تخصيص الأعمدة"
                      onClick={() => setCustomizeOpen(false)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="max-h-[55vh] space-y-1.5 overflow-y-auto sm:max-h-72">
                {columnOrder
                  .filter((k) => customizableKeys.includes(k))
                  .map((key) => {
                    const isPinned = pinnedColumns.left.includes(key);
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                          <input
                            type="checkbox"
                            checked={visibleColumns[key]}
                            onChange={() => toggleColumnVisibility(key)}
                            className="h-3.5 w-3.5 rounded text-amber-600"
                          />
                          <span>{COLUMN_LABELS[key]}</span>
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title={isPinned ? 'إلغاء التثبيت' : 'تثبيت العمود'}
                            onClick={() => togglePinColumn(key)}
                            className={`rounded p-1 ${
                              isPinned
                                ? 'text-amber-600'
                                : 'text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            {isPinned ? (
                              <Pin className="h-3 w-3" />
                            ) : (
                              <PinOff className="h-3 w-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="تحريك للأعلى"
                            onClick={() => moveColumn(key, 'up')}
                            className="rounded p-1 text-slate-400 hover:text-slate-700"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            title="تحريك للأسفل"
                            onClick={() => moveColumn(key, 'down')}
                            className="rounded p-1 text-slate-400 hover:text-slate-700"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 border-t border-slate-100 pt-2 dark:border-slate-800 sm:hidden">
                  <button
                    type="button"
                    onClick={() => setCustomizeOpen(false)}
                    className="w-full rounded-xl bg-amber-600 py-2 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    تم
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Virtualized Table Container */}
      <div
        ref={parentRef}
        className="relative max-h-[68vh] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div style={{ minWidth: `${table.getTotalSize()}px` }}>
          {/* Sticky Header */}
          <div className="sticky top-0 z-20 flex border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            {table.getHeaderGroups().map((headerGroup) =>
              headerGroup.headers.map((header) => {
                const colId = header.column.id as ColumnKey;
                const sortField = SORTABLE_COLUMN_TO_FIELD[colId];
                const sortIdx = sortField
                  ? sortRules.findIndex((r) => r.field === sortField)
                  : -1;
                const activeRule = sortIdx !== -1 ? sortRules[sortIdx] : undefined;
                const isPinned = pinnedColumns.left.includes(colId);

                return (
                  <div
                    key={header.id}
                    style={{ width: header.getSize() }}
                    className={`relative flex shrink-0 select-none items-center justify-between gap-1 border-l border-slate-200/70 px-3 py-3 dark:border-slate-800 ${
                      isPinned
                        ? 'md:sticky md:right-0 md:z-20 bg-slate-100 dark:bg-slate-900'
                        : ''
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!sortField}
                      onClick={(e) =>
                        sortField && onToggleSort(sortField, e.shiftKey)
                      }
                      className={`flex min-w-0 items-center gap-1 truncate text-right ${
                        sortField ? 'cursor-pointer hover:text-amber-700 dark:hover:text-amber-300' : ''
                      }`}
                    >
                      <span className="truncate">
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                      </span>
                      {activeRule && (
                        <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                          {activeRule.desc ? (
                            <ArrowDown className="h-3 w-3" />
                          ) : (
                            <ArrowUp className="h-3 w-3" />
                          )}
                          {sortRules.length > 1 && (
                            <span className="num-tabular text-[10px]">
                              {sortIdx + 1}
                            </span>
                          )}
                        </span>
                      )}
                    </button>

                    {/* Column resize handle */}
                    <div
                      onMouseDown={header.getResizeHandler()}
                      onTouchStart={header.getResizeHandler()}
                      className="absolute inset-y-0 left-0 w-1.5 cursor-col-resize hover:bg-amber-500/60"
                    />
                  </div>
                );
              })
            )}
          </div>

          {/* Virtualized Rows */}
          {rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              لا توجد منتجات مطابقة للفلاتر أو البحث الحالي.
            </div>
          ) : (
            <div
              style={{
                height: `${rowVirtualizer.getTotalSize()}px`,
                position: 'relative',
              }}
            >
              {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                const row = rows[virtualRow.index]!;
                const isSelected = virtualRow.index === selectedIndex;

                return (
                  <div
                    key={row.id}
                    data-index={virtualRow.index}
                    onClick={() => {
                      onSelectIndex(virtualRow.index);
                      onOpenProduct(row.original);
                    }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      right: 0,
                      width: '100%',
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                    className={`flex cursor-pointer items-center border-b border-slate-100 text-sm transition dark:border-slate-800/70 ${
                      isSelected
                        ? 'bg-amber-50/90 dark:bg-amber-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const colId = cell.column.id as ColumnKey;
                      const isPinned = pinnedColumns.left.includes(colId);
                      return (
                        <div
                          key={cell.id}
                          style={{ width: cell.column.getSize() }}
                          className={`flex h-full shrink-0 items-center truncate border-l border-slate-100 px-3 dark:border-slate-800/60 ${
                            isPinned
                              ? 'md:sticky md:right-0 md:z-10 bg-white dark:bg-slate-900'
                              : ''
                          }`}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
