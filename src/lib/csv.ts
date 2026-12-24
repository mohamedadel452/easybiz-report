import type { ProductRecord } from '../types/catalog';

const FORMULA_INJECTION_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

/**
 * Neutralize spreadsheet formula injection by prefixing risky cells with a single quote.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const needsQuotePrefix =
    raw.length > 0 && FORMULA_INJECTION_PREFIXES.includes(raw[0]!);
  const safe = needsQuotePrefix ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export interface CsvExportOptions {
  hideCostAndMargin: boolean;
}

const STOCK_LABEL: Record<ProductRecord['stockStatus'], string> = {
  in_stock: 'متوفر',
  low_stock: 'مخزون منخفض',
  out_of_stock: 'نفذ من المخزون',
};

export function buildProductsCsv(
  rows: ProductRecord[],
  options: CsvExportOptions
): string {
  const headers = [
    'الكود',
    'الاسم',
    'الباركود',
    'الماركة',
    'التصنيف',
    'الحجم (مل)',
    'سعر البيع',
    ...(options.hideCostAndMargin
      ? []
      : ['التكلفة', 'الربح', 'هامش الربح (%)']),
    'المخزون الحالي',
    'الحد الأدنى',
    'حالة المخزون',
    'إجمالي القطع المباعة',
    'إيراد المبيعات',
    'آخر بيع',
    'يحتاج مراجعة',
    'الوصف',
  ];

  const lines: string[] = [headers.map(sanitizeCsvCell).join(',')];

  for (const row of rows) {
    const cells: unknown[] = [
      row.id,
      row.name,
      row.barcode,
      row.brand,
      row.category,
      row.sizeMl ?? '',
      row.basePrice.toFixed(2),
      ...(options.hideCostAndMargin
        ? []
        : [
            row.costPrice.toFixed(2),
            row.profit.toFixed(2),
            row.marginPct !== null ? row.marginPct.toFixed(1) : '',
          ]),
      row.stockQty,
      row.minLimit,
      STOCK_LABEL[row.stockStatus],
      row.unitsSold,
      row.salesRevenue.toFixed(2),
      row.lastSoldDate ?? '',
      row.needsReview ? `نعم (${row.reviewReasons.join('؛ ')})` : 'لا',
      row.description,
    ];
    lines.push(cells.map(sanitizeCsvCell).join(','));
  }

  // UTF-8 BOM ensures Arabic text renders cleanly in Microsoft Excel.
  return `\uFEFF${lines.join('\r\n')}`;
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
