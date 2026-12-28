import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  LayoutGrid,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Table2,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BiReportPanel } from './components/BiReportPanel';
import { ComparePanel } from './components/ComparePanel';
import { FilterSidebar } from './components/FilterSidebar';
import { Header } from './components/Header';
import { OverviewPanel } from './components/OverviewPanel';
import { PrintSheet } from './components/PrintSheet';
import { ProductCards } from './components/ProductCards';
import { ProductDrawer } from './components/ProductDrawer';
import { ProductTable } from './components/ProductTable';
import { ScannerModal } from './components/ScannerModal';
import { buildProductsCsv, triggerCsvDownload } from './lib/csv';
import { formatInt } from './lib/format';
import type { SortRule } from './lib/searchEngine';
import {
  parseHashState,
  serializeHashState,
  type AppSection,
} from './lib/urlState';
import { AUTO_LOCK_MS, useAuthStore } from './store/useAuthStore';
import { usePortalConfigStore } from './store/usePortalConfigStore';
import { usePreferencesStore } from './store/usePreferencesStore';
import {
  DEFAULT_FILTERS,
  type CatalogFilters,
  type ProductRecord,
  type SortField,
  type StockStatus,
  type ViewMode,
} from './types/catalog';
import { searchWorkerClient } from './workers/searchClient';

export function App() {
  const { isUnlocked, payload, lastActivityAt, lock, touchActivity } =
    useAuthStore();
  const loadPortalConfig = usePortalConfigStore((s) => s.loadConfig);

  useEffect(() => {
    void loadPortalConfig();
  }, [loadPortalConfig]);
  const {
    theme,
    hideCostAndMargin,
    viewMode: prefViewMode,
    hasChosenViewMode,
    setViewMode: setPrefViewMode,
    favoriteIds,
  } = usePreferencesStore();

  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const effectiveViewMode: ViewMode =
    !hasChosenViewMode && isMobileViewport ? 'cards' : prefViewMode;

  const initialHash = useMemo(() => parseHashState(window.location.hash), []);
  const [section, setSection] = useState<AppSection>(initialHash.section);
  const [filters, setFilters] = useState<CatalogFilters>(initialHash.filters);
  const [sortRules, setSortRules] = useState<SortRule[]>(initialHash.sortRules);
  const [results, setResults] = useState<ProductRecord[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [activeProduct, setActiveProduct] = useState<ProductRecord | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Idle auto-lock tracker
  useEffect(() => {
    if (!isUnlocked) return;
    const onActivity = () => touchActivity();
    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    for (const ev of events) {
      window.addEventListener(ev, onActivity, { passive: true });
    }
    const timer = window.setInterval(() => {
      if (Date.now() - useAuthStore.getState().lastActivityAt >= AUTO_LOCK_MS) {
        lock();
      }
    }, 30_000);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, onActivity);
      }
      window.clearInterval(timer);
    };
  }, [isUnlocked, lastActivityAt, lock, touchActivity]);

  // Sync URL hash state
  useEffect(() => {
    const nextHash = serializeHashState({
      section,
      filters,
      sortRules,
      viewMode: effectiveViewMode,
    });
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [section, filters, sortRules, effectiveViewMode]);

  // Listen to browser back/forward hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashState(window.location.hash);
      setSection(parsed.section);
      setFilters(parsed.filters);
      setSortRules(parsed.sortRules);
      if (parsed.viewMode) setPrefViewMode(parsed.viewMode, true);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [setPrefViewMode]);

  // Execute search & filter inside the Web Worker
  const effectiveFilters = useMemo<CatalogFilters>(
    () =>
      section === 'favorites'
        ? { ...filters, onlyFavorites: true }
        : filters,
    [filters, section]
  );

  useEffect(() => {
    if (!isUnlocked || !payload) {
      setResults([]);
      return;
    }
    let cancelled = false;
    searchWorkerClient
      .query(effectiveFilters, sortRules, favoriteIds)
      .then((items) => {
        if (cancelled) return;
        setResults(items);
        setSelectedIndex(items.length > 0 ? 0 : -1);
      });
    return () => {
      cancelled = true;
    };
  }, [isUnlocked, payload, effectiveFilters, sortRules, favoriteIds]);

  // Keyboard shortcuts (/ or Ctrl+K, Arrow navigation, Enter)
  useEffect(() => {
    if (!isUnlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (e.key === '/' && !inInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (!inInput && !activeProduct && (section === 'catalog' || section === 'favorites')) {
        if (e.key === 'ArrowDown' && results.length > 0) {
          e.preventDefault();
          setSelectedIndex((prev) => Math.min(results.length - 1, prev + 1));
        } else if (e.key === 'ArrowUp' && results.length > 0) {
          e.preventDefault();
          setSelectedIndex((prev) => Math.max(0, prev - 1));
        } else if (e.key === 'Enter' && selectedIndex >= 0 && results[selectedIndex]) {
          e.preventDefault();
          setActiveProduct(results[selectedIndex]!);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUnlocked, activeProduct, section, results, selectedIndex]);

  const handleToggleSort = useCallback((field: SortField, appendMulti: boolean) => {
    setSortRules((prev) => {
      const idx = prev.findIndex((r) => r.field === field);
      if (idx === -1) {
        const added: SortRule = { field, desc: false };
        return appendMulti ? [...prev, added] : [added];
      }
      const existing = prev[idx]!;
      if (!existing.desc) {
        const toggled: SortRule = { field, desc: true };
        return appendMulti
          ? prev.map((r, i) => (i === idx ? toggled : r))
          : [toggled];
      }
      return appendMulti ? prev.filter((_, i) => i !== idx) : [];
    });
  }, []);

  const handleJumpToFilter = useCallback(
    (patch: {
      category?: string;
      brand?: string;
      stockStatus?: StockStatus;
      needsReview?: boolean;
    }) => {
      setFilters({
        ...DEFAULT_FILTERS,
        categories: patch.category ? [patch.category] : [],
        brands: patch.brand ? [patch.brand] : [],
        stockStatuses: patch.stockStatus ? [patch.stockStatus] : [],
        onlyNeedsReview: Boolean(patch.needsReview),
        preset: patch.needsReview ? 'needs_review' : 'all',
      });
      setSection('catalog');
    },
    []
  );

  const handleApplySavedView = useCallback(
    (nextFilters: CatalogFilters, nextSort: SortRule[], nextView: ViewMode) => {
      setFilters(nextFilters);
      setSortRules(nextSort);
      setPrefViewMode(nextView);
      setMobileFiltersOpen(false);
    },
    [setPrefViewMode]
  );

  const handleExportCsv = () => {
    const csv = buildProductsCsv(results, { hideCostAndMargin });
    const stamp = new Date().toISOString().slice(0, 10);
    triggerCsvDownload(`EasyBiz_Catalog_${stamp}.csv`, csv);
  };

  if (!isUnlocked || !payload) {
    return <AuthGate />;
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:pb-8">
      <Header activeSection={section} onSelectSection={setSection} />

      <main className="mx-auto max-w-[1440px] px-3 py-4 sm:px-6 sm:py-6">
        {section === 'bi-report' && <BiReportPanel />}

        {section === 'overview' && (
          <OverviewPanel
            payload={payload}
            onJumpToFilter={handleJumpToFilter}
          />
        )}

        {section === 'compare' && (
          <ComparePanel
            products={payload.products}
            onOpenProduct={setActiveProduct}
          />
        )}

        {section === 'print' && (
          <PrintSheet meta={payload.meta} products={results} />
        )}

        {(section === 'catalog' || section === 'favorites') && (
          <div className="space-y-4">
            {/* Sticky Search + Toolbar */}
            <div className="sticky top-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xs backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search
                    className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={filters.query}
                    onChange={(e) =>
                      setFilters({ ...filters, query: e.target.value })
                    }
                    placeholder="ابحث بالاسم، الماركة، أو الباركود..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-9 pl-9 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-slate-700 dark:bg-slate-950"
                  />
                  {filters.query && (
                    <button
                      type="button"
                      aria-label="مسح البحث"
                      onClick={() => setFilters({ ...filters, query: '' })}
                      className="absolute inset-y-0 left-2 flex items-center px-1 text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <ScanBarcode className="h-4 w-4 text-amber-600" />
                  <span className="hidden sm:inline">مسح باركود</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 lg:hidden"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>الفلاتر</span>
                </button>

                <div className="flex rounded-xl border border-slate-200 p-0.5 dark:border-slate-700">
                  <button
                    type="button"
                    aria-label="عرض كجدول"
                    onClick={() => setPrefViewMode('table', true)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                      effectiveViewMode === 'table'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Table2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="عرض كبطاقات"
                    onClick={() => setPrefViewMode('cards', true)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                      effectiveViewMode === 'cards'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>CSV</span>
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  النتائج المطابقة:{' '}
                  <strong className="num-tabular text-slate-800 dark:text-slate-100">
                    {formatInt(results.length)}
                  </strong>{' '}
                  من أصل{' '}
                  <span className="num-tabular">
                    {formatInt(payload.meta.totalProducts)}
                  </span>
                </span>
                {section === 'favorites' && (
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    عرض المفضلة فقط
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-start gap-5">
              <FilterSidebar
                filters={filters}
                sortRules={sortRules}
                viewMode={effectiveViewMode}
                categories={payload.meta.categories}
                brands={payload.meta.brands}
                categoryBrandOverlapRatio={payload.meta.categoryBrandOverlapRatio}
                onChangeFilters={setFilters}
                onApplySavedView={handleApplySavedView}
                mobileOpen={mobileFiltersOpen}
                onCloseMobile={() => setMobileFiltersOpen(false)}
              />

              <div className="min-w-0 flex-1">
                {effectiveViewMode === 'table' ? (
                  <ProductTable
                    products={results}
                    sortRules={sortRules}
                    selectedIndex={selectedIndex}
                    onSelectIndex={setSelectedIndex}
                    onOpenProduct={setActiveProduct}
                    onToggleSort={handleToggleSort}
                  />
                ) : (
                  <ProductCards
                    products={results}
                    onOpenProduct={setActiveProduct}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <ProductDrawer
        product={activeProduct}
        onClose={() => setActiveProduct(null)}
      />

      <ScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(code) => {
          setSection('catalog');
          setFilters((f) => ({ ...f, query: code }));
        }}
      />
    </div>
  );
}
