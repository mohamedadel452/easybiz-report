import { create } from 'zustand';
import {
  fetchAndDecryptCatalog,
  type DecryptStage,
} from '../crypto/decrypt';
import type { CatalogPayload, ProductRecord } from '../types/catalog';
import { searchWorkerClient } from '../workers/searchClient';

export const AUTO_LOCK_MS = 15 * 60 * 1000;

interface AuthState {
  isUnlocked: boolean;
  isDecrypting: boolean;
  decryptStage: DecryptStage | null;
  errorMessage: string | null;
  failedAttempts: number;
  cooldownUntil: number | null;
  payload: CatalogPayload | null;
  productById: Map<number, ProductRecord>;
  lastActivityAt: number;
  unlock: (username: string, password: string) => Promise<boolean>;
  lock: () => void;
  touchActivity: () => void;
  clearError: () => void;
}

function getDataUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}data.enc`;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  isUnlocked: false,
  isDecrypting: false,
  decryptStage: null,
  errorMessage: null,
  failedAttempts: 0,
  cooldownUntil: null,
  payload: null,
  productById: new Map(),
  lastActivityAt: Date.now(),

  async unlock(username: string, password: string): Promise<boolean> {
    const now = Date.now();
    const { cooldownUntil, isDecrypting } = get();
    if (isDecrypting) return false;
    if (cooldownUntil && now < cooldownUntil) {
      const secs = Math.ceil((cooldownUntil - now) / 1000);
      set({
        errorMessage: `تم إيقاف المحاولات مؤقتًا لتعدد الأخطاء. انتظر ${secs} ثانية.`,
      });
      return false;
    }

    set({
      isDecrypting: true,
      decryptStage: 'fetching',
      errorMessage: null,
    });

    try {
      const payload = await fetchAndDecryptCatalog(
        getDataUrl(),
        { username, password },
        (stage) => set({ decryptStage: stage })
      );

      const map = new Map<number, ProductRecord>();
      for (const p of payload.products) {
        map.set(p.id, p);
      }

      await searchWorkerClient.init(payload.products);

      set({
        isUnlocked: true,
        isDecrypting: false,
        decryptStage: null,
        errorMessage: null,
        failedAttempts: 0,
        cooldownUntil: null,
        payload,
        productById: map,
        lastActivityAt: Date.now(),
      });
      return true;
    } catch (err) {
      const attempts = get().failedAttempts + 1;
      const delayMs =
        attempts >= 5 ? 15_000 : attempts >= 3 ? 4_000 : 0;

      set({
        isUnlocked: false,
        isDecrypting: false,
        decryptStage: null,
        payload: null,
        productById: new Map(),
        failedAttempts: attempts,
        cooldownUntil: delayMs > 0 ? Date.now() + delayMs : null,
        errorMessage:
          err instanceof Error
            ? err.message
            : 'حدث خطأ غير متوقع أثناء فتح البيانات.',
      });
      return false;
    }
  },

  lock(): void {
    searchWorkerClient.terminateAndClear();
    set({
      isUnlocked: false,
      isDecrypting: false,
      decryptStage: null,
      payload: null,
      productById: new Map(),
      errorMessage: null,
    });
  },

  touchActivity(): void {
    if (get().isUnlocked) {
      set({ lastActivityAt: Date.now() });
    }
  },

  clearError(): void {
    set({ errorMessage: null });
  },
}));
