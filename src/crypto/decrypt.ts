import { CatalogPayloadSchema, type CatalogPayload } from '../types/catalog';

export type DecryptStage =
  | 'fetching'
  | 'deriving_key'
  | 'decrypting'
  | 'decompressing'
  | 'validating';

export class CatalogDecryptError extends Error {
  readonly code:
    | 'NOT_FOUND'
    | 'INVALID_FORMAT'
    | 'INVALID_CREDENTIALS'
    | 'SCHEMA_INVALID'
    | 'NETWORK';

  constructor(
    code: CatalogDecryptError['code'],
    message: string
  ) {
    super(message);
    this.name = 'CatalogDecryptError';
    this.code = code;
  }
}

export function normalizeAuthUsername(username: string): string {
  return username.trim().toLowerCase() || 'admin';
}

async function gunzipBytes(buffer: ArrayBuffer): Promise<string> {
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  const text = await new Response(stream).text();
  return text;
}

export async function decryptCatalogArrayBuffer(
  buffer: ArrayBuffer,
  credentials: { username: string; password: string },
  onStage?: (stage: DecryptStage) => void
): Promise<CatalogPayload> {
  const bytes = new Uint8Array(buffer);
  if (bytes.byteLength < 52) {
    throw new CatalogDecryptError(
      'INVALID_FORMAT',
      'ملف البيانات المشفر تالف أو غير مكتمل.'
    );
  }

  const magic = String.fromCharCode(
    bytes[0] ?? 0,
    bytes[1] ?? 0,
    bytes[2] ?? 0,
    bytes[3] ?? 0
  );
  if (magic !== 'EBC1') {
    throw new CatalogDecryptError(
      'INVALID_FORMAT',
      'تنسيق ملف البيانات غير مدعوم أو قديم.'
    );
  }

  const view = new DataView(buffer);
  const iterations = view.getUint32(4, false);
  if (iterations < 100_000 || iterations > 5_000_000) {
    throw new CatalogDecryptError(
      'INVALID_FORMAT',
      'معاملات التشفير في الملف غير صالحة.'
    );
  }

  const header = bytes.slice(0, 36);
  const salt = bytes.slice(8, 24);
  const iv = bytes.slice(24, 36);
  const ciphertext = bytes.slice(36);

  onStage?.('deriving_key');
  const normalizedUser = normalizeAuthUsername(credentials.username);
  const keyMaterialBytes = new TextEncoder().encode(
    `${normalizedUser}\0${credentials.password}`
  );

  let decryptedBuffer: ArrayBuffer;
  try {
    const baseKey = await crypto.subtle.importKey(
      'raw',
      keyMaterialBytes,
      'PBKDF2',
      false,
      ['deriveKey']
    );

    const aesKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );

    onStage?.('decrypting');
    decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: header,
      },
      aesKey,
      ciphertext
    );
  } catch {
    throw new CatalogDecryptError(
      'INVALID_CREDENTIALS',
      'اسم المستخدم أو كلمة المرور غير صحيحة. يرجى التحقق والمحاولة مرة أخرى.'
    );
  } finally {
    keyMaterialBytes.fill(0);
  }

  onStage?.('decompressing');
  let rawJson: unknown;
  try {
    const jsonString = await gunzipBytes(decryptedBuffer);
    rawJson = JSON.parse(jsonString);
  } catch {
    throw new CatalogDecryptError(
      'INVALID_FORMAT',
      'تعذّر قراءة محتوى الملف بعد فك التشفير.'
    );
  }

  onStage?.('validating');
  const parsed = CatalogPayloadSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new CatalogDecryptError(
      'SCHEMA_INVALID',
      'بنية بيانات الكتالوج لا تطابق المخطط المعتمد.'
    );
  }

  return parsed.data;
}

export async function fetchAndDecryptCatalog(
  dataUrl: string,
  credentials: { username: string; password: string },
  onStage?: (stage: DecryptStage) => void
): Promise<CatalogPayload> {
  onStage?.('fetching');
  let response: Response;
  try {
    response = await fetch(dataUrl, { cache: 'no-store' });
  } catch {
    throw new CatalogDecryptError(
      'NETWORK',
      'تعذّر تحميل حزمة البيانات المشفرة. تأكد من اتصالك أو من توفر الملف.'
    );
  }

  if (response.status === 404) {
    throw new CatalogDecryptError(
      'NOT_FOUND',
      'لم يتم العثور على ملف البيانات المشفر (data.enc). قم بتوليده عبر أمر npm run data أولاً.'
    );
  }

  if (!response.ok) {
    throw new CatalogDecryptError(
      'NETWORK',
      `فشل تحميل البيانات المشفرة (رمز الحالة: ${response.status}).`
    );
  }

  const buffer = await response.arrayBuffer();
  return decryptCatalogArrayBuffer(buffer, credentials, onStage);
}
