/**
 * Arabic & bilingual normalization utilities for consistent search, filtering, and deduplication.
 */

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL_REGEX = /\u0640/g;
const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const EASTERN_ARABIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/**
 * Bilingual brand and perfume terminology aliases so searching in Arabic finds Latin names and vice versa.
 */
export const BILINGUAL_ALIASES: Record<string, string[]> = {
  لطافه: ['lattafa', 'لطافة'],
  lattafa: ['لطافة', 'لطافه'],
  عساف: ['assaf'],
  assaf: ['عساف'],
  افنان: ['afnan'],
  afnan: ['افنان'],
  ارماف: ['armaf'],
  armaf: ['ارماف'],
  رصاصي: ['rasasi'],
  rasasi: ['رصاصي'],
  اجمل: ['ajmal'],
  ajmal: ['اجمل'],
  سويس: ['swiss', 'arabian', 'سويس ارابيان'],
  arabian: ['ارابيان', 'سويس ارابيان'],
  ابراق: ['ibraq', 'ابراهيم القرشي', 'ibrahim al qurashi'],
  ibraq: ['ابراق', 'ابراهيم القرشي'],
  القرشي: ['qurashi', 'al qurashi', 'قرشي'],
  الحرمين: ['al haramain', 'haramain'],
  haramain: ['الحرمين'],
  عود: ['oud', 'عطر عود'],
  oud: ['عود'],
  مسك: ['musk'],
  musk: ['مسك'],
  فانيلا: ['vanilla'],
  vanilla: ['فانيلا'],
  عنبر: ['amber'],
  amber: ['عنبر'],
  روز: ['rose', 'ورد'],
  rose: ['روز', 'ورد'],
  انتنس: ['intense', 'intence'],
  intense: ['انتنس'],
  الكسير: ['elixir', 'إلكسير'],
  elixir: ['الكسير', 'إلكسير'],
  بارفيوم: ['parfum', 'perfume'],
  parfum: ['بارفيوم', 'عطر'],
  دايموند: ['diamond'],
  diamond: ['دايموند'],
  رويال: ['royal'],
  royal: ['رويال'],
  بلاك: ['black'],
  black: ['بلاك'],
  وايت: ['white'],
  white: ['وايت'],
  جولد: ['gold'],
  gold: ['جولد'],
  سيلفر: ['silver'],
  silver: ['سيلفر'],
};

export function normalizeDigits(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    const idx1 = ARABIC_INDIC_DIGITS.indexOf(ch);
    if (idx1 !== -1) {
      out += String(idx1);
      continue;
    }
    const idx2 = EASTERN_ARABIC_DIGITS.indexOf(ch);
    if (idx2 !== -1) {
      out += String(idx2);
      continue;
    }
    out += ch;
  }
  return out;
}

export function normalizeArabicText(input: string): string {
  if (!input) return '';
  return normalizeDigits(input)
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(TATWEEL_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanDisplaySpaces(input: string | null | undefined): string {
  if (!input) return '';
  return input.replace(/\s+/g, ' ').trim();
}

export function cleanBarcode(input: unknown): string {
  if (input === null || input === undefined) return '';
  let raw = normalizeDigits(String(input)).trim();
  if (/^\d+\.0+$/.test(raw)) {
    raw = raw.replace(/\.0+$/, '');
  }
  return raw;
}

export function extractSizeMl(name: string): number | null {
  const match = normalizeDigits(name).match(
    /(?:^|[^\d])(\d{2,4})\s*(?:ml\b|مل(?![\u0600-\u06FF]))/i
  );
  if (!match?.[1]) return null;
  const val = Number.parseInt(match[1], 10);
  return Number.isFinite(val) && val > 0 ? val : null;
}

export function expandQueryWithAliases(normalizedQuery: string): string[] {
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const expanded = new Set<string>(tokens);
  for (const token of tokens) {
    const normKey = normalizeArabicText(token);
    const aliases = BILINGUAL_ALIASES[normKey] ?? BILINGUAL_ALIASES[token];
    if (aliases) {
      for (const alias of aliases) {
        const normAlias = normalizeArabicText(alias);
        for (const sub of normAlias.split(' ')) {
          if (sub) expanded.add(sub);
        }
      }
    }
  }
  return Array.from(expanded);
}
