import {
  BarChart3,
  Eye,
  EyeOff,
  GitCompareArrows,
  Heart,
  LayoutDashboard,
  Lock,
  Moon,
  Package,
  Printer,
  Sun,
} from 'lucide-react';
import type { AppSection } from '../lib/urlState';
import { formatDaysOld, formatShortDate } from '../lib/format';
import { useAuthStore } from '../store/useAuthStore';
import { usePortalConfigStore } from '../store/usePortalConfigStore';
import { usePreferencesStore } from '../store/usePreferencesStore';

interface HeaderProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
}

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  shortLabel: string;
  icon: typeof Package;
}> = [
  { id: 'catalog', label: 'المنتجات', shortLabel: 'المنتجات', icon: Package },
  { id: 'bi-report', label: 'التقرير التحليلي BI', shortLabel: 'التقرير', icon: BarChart3 },
  { id: 'overview', label: 'نظرة عامة', shortLabel: 'نظرة عامة', icon: LayoutDashboard },
  { id: 'favorites', label: 'المفضلة', shortLabel: 'المفضلة', icon: Heart },
  { id: 'compare', label: 'المقارنة', shortLabel: 'مقارنة', icon: GitCompareArrows },
  { id: 'print', label: 'طباعة', shortLabel: 'طباعة', icon: Printer },
];

export function Header({ activeSection, onSelectSection }: HeaderProps) {
  const { payload, lock } = useAuthStore();
  const portalConfig = usePortalConfigStore((s) => s.config);
  const {
    theme,
    setTheme,
    hideCostAndMargin,
    toggleHideCostAndMargin,
    favoriteIds,
    compareIds,
  } = usePreferencesStore();

  const visibleNavItems = portalConfig.enableBiReport
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.id !== 'bi-report');

  const uploadDate = payload?.meta.generatedAt ?? null;
  const lastInvoiceDate = payload?.meta.dataThrough ?? null;
  const uploadDaysOld = formatDaysOld(uploadDate ?? lastInvoiceDate);
  const isStale = uploadDaysOld !== null && uploadDaysOld > 7;

  return (
    <>
      <header className="no-print relative z-30 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 font-bold text-amber-700 dark:bg-amber-400/15 dark:text-amber-300">
              {portalConfig.badgeText}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-bold sm:text-base">
                  <bdi dir="auto">{portalConfig.portalTitle}</bdi>
                </span>
                {uploadDate && (
                  <span className="hidden whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300 xl:inline-flex">
                    آخر رفع{' '}
                    <bdi dir="ltr" className="mx-1 num-tabular">{formatShortDate(uploadDate)}</bdi>
                    {lastInvoiceDate ? (
                      <>
                        • آخر فاتورة{' '}
                        <bdi dir="ltr" className="mr-1 num-tabular">{formatShortDate(lastInvoiceDate)}</bdi>
                      </>
                    ) : null}
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                <span className="hidden sm:inline">للقراءة فقط • </span>
                <span className="num-tabular">{payload?.meta.totalProducts ?? 0}</span> منتج
                {uploadDate ? (
                  <span className="xl:hidden">
                    {' '}• رفع <bdi dir="ltr" className="num-tabular">{formatShortDate(uploadDate)}</bdi>
                  </span>
                ) : null}
              </p>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden items-center gap-1 lg:flex"
          >
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              const badge =
                item.id === 'favorites'
                  ? favoriteIds.length
                  : item.id === 'compare'
                  ? compareIds.length
                  : 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                  {badge > 0 && (
                    <span
                      className={`num-tabular rounded-full px-1.5 py-0.5 text-[10px] ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={toggleHideCostAndMargin}
              title={
                hideCostAndMargin
                  ? 'إظهار أسعار التكلفة والربح'
                  : 'إخفاء أسعار التكلفة والربح'
              }
              className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                hideCostAndMargin
                  ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
              }`}
            >
              {hideCostAndMargin ? (
                <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="sm:hidden">التكلفة</span>
              <span className="hidden sm:inline">
                {hideCostAndMargin ? 'إظهار التكلفة' : 'التكلفة ظاهرة'}
              </span>
            </button>

            <button
              type="button"
              aria-label={theme === 'dark' ? 'تبديل للوضع النهاري' : 'تبديل للوضع الليلي'}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={lock}
              title="قفل الجلسة ومسح البيانات من الذاكرة"
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">قفل</span>
            </button>
          </div>
        </div>

        {isStale && (
          <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
            تنبيه: آخر رفع للكتالوج كان منذ <span className="num-tabular font-bold">{uploadDaysOld}</span> يومًا — يُنصح بتحديث البوابة من داخل EasyBiz.
          </div>
        )}
      </header>

      {/* Mobile & Tablet Bottom Tab Bar (all 6 tabs visible + badges + safe-area) */}
      <nav
        aria-label="شريط التنقل للهاتف"
        className={`no-print fixed inset-x-0 bottom-0 z-30 grid ${
          visibleNavItems.length === 5 ? 'grid-cols-5' : 'grid-cols-6'
        } border-t border-slate-200 bg-white/95 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 lg:hidden`}
      >
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const badge =
            item.id === 'favorites'
              ? favoriteIds.length
              : item.id === 'compare'
              ? compareIds.length
              : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-semibold ${
                isActive
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <div className="relative">
                <Icon className="h-4 w-4" aria-hidden="true" />
                {badge > 0 && (
                  <span className="num-tabular absolute -top-1.5 -left-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1 text-[9px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </div>
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
