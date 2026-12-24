import { describe, expect, it } from 'vitest';
import {
  cleanBarcode,
  cleanDisplaySpaces,
  expandQueryWithAliases,
  extractSizeMl,
  normalizeArabicText,
  normalizeDigits,
} from '../lib/arabic';

describe('Arabic normalization & cleaning', () => {
  it('normalizes Alef variants, Teh Marbuta, Alef Maksura and removes diacritics/tatweel', () => {
    expect(normalizeArabicText('أَحْمَد إِبْرَاهِيم آيَةٌ ـ ى')).toBe('احمد ابراهيم ايه ي');
    expect(normalizeArabicText('مَسْك الطَّهارة')).toBe('مسك الطهاره');
  });

  it('normalizes Arabic-Indic and Eastern Arabic digits to Western digits', () => {
    expect(normalizeDigits('١٢٣٤٥٦٧٨٩٠')).toBe('1234567890');
    expect(normalizeDigits('۱۲۳۴۵۶')).toBe('123456');
  });

  it('collapses repeated spaces in product names', () => {
    expect(cleanDisplaySpaces('TUBBEES  STRAWBERRY   50ml  ')).toBe('TUBBEES STRAWBERRY 50ml');
  });

  it('removes trailing .0 from numeric barcodes and preserves strings', () => {
    expect(cleanBarcode('777394000215.0')).toBe('777394000215');
    expect(cleanBarcode('777394000215.00')).toBe('777394000215');
    expect(cleanBarcode('٠٠٦١٤٥١٤')).toBe('00614514');
    expect(cleanBarcode(null)).toBe('');
  });

  it('extracts ml volume cleanly', () => {
    expect(extractSizeMl('Lattafa Khamrah 100ml')).toBe(100);
    expect(extractSizeMl('عطر عود ١٥٠ مل')).toBe(150);
    expect(extractSizeMl('Sample Box')).toBeNull();
  });

  it('expands bilingual perfume aliases cleanly', () => {
    const tokens = expandQueryWithAliases(normalizeArabicText('لطافة عود'));
    expect(tokens).toContain('لطافه');
    expect(tokens).toContain('lattafa');
    expect(tokens).toContain('oud');
  });
});
