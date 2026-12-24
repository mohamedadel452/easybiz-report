import type { StockStatus } from '../types/catalog';

const intFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

const moneyFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const pctFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatInt(value: number): string {
  return intFormatter.format(Math.round(value));
}

export function formatCurrency(value: number): string {
  return `${moneyFormatter.format(value)} ج.م`;
}

export function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${pctFormatter.format(value)}%`;
}

export function formatDaysOld(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const diffMs = Date.now() - parsed.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return 'غير محدد';
  const dateOnly = isoDate.slice(0, 10);
  return dateOnly;
}

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  in_stock: 'متوفر',
  low_stock: 'منخفض',
  out_of_stock: 'نافذ',
};

export const STOCK_STATUS_BADGE_CLASSES: Record<StockStatus, string> = {
  in_stock:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  low_stock:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  out_of_stock:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
};
