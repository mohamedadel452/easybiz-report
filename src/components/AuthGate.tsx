import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { DecryptStage } from '../crypto/decrypt';
import { useAuthStore } from '../store/useAuthStore';
import { usePortalConfigStore } from '../store/usePortalConfigStore';
import { usePreferencesStore } from '../store/usePreferencesStore';

const STAGE_LABEL: Record<DecryptStage, string> = {
  fetching: 'جاري تحميل الحزمة المشفرة...',
  deriving_key: 'جاري اشتقاق مفتاح الأمان (PBKDF2)...',
  decrypting: 'جاري فك التشفير (AES-256-GCM)...',
  decompressing: 'جاري فك ضغط الكتالوج...',
  validating: 'جاري التحقق من سلامة البيانات...',
};

export function AuthGate() {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const { isDecrypting, decryptStage, errorMessage, unlock, clearError } =
    useAuthStore();
  const portalConfig = usePortalConfigStore((s) => s.config);
  const { theme, setTheme } = usePreferencesStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim() || isDecrypting) return;
    await unlock(username, password);
    setPassword('');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                <bdi dir="auto">{portalConfig.portalTitle}</bdi>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <bdi dir="auto">{portalConfig.portalSubtitle}</bdi>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? 'نهاري' : 'ليلي'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="auth-username"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              اسم المستخدم
            </label>
            <input
              id="auth-username"
              type="text"
              autoComplete="username"
              dir="ltr"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (errorMessage) clearError();
              }}
              disabled={isDecrypting}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-left text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              placeholder="admin"
              required
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              كلمة المرور المشفّرة
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                dir="ltr"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMessage) clearError();
                }}
                disabled={isDecrypting}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 text-left text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
                placeholder="••••••••••••••••"
                required
              />
              <button
                type="button"
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 left-0 flex items-center px-3 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {errorMessage}
            </div>
          )}

          {isDecrypting && decryptStage && (
            <div
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              <span>{STAGE_LABEL[decryptStage]}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isDecrypting || !password}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDecrypting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isDecrypting ? 'جاري فتح البوابة...' : 'فك التشفير والدخول'}</span>
          </button>
        </form>

        <div className="mt-6 space-y-2 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <p className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>فك التشفير يتم محليًا داخل ذاكرة متصفحك فقط (AES-256-GCM)</span>
          </p>
          <p className="flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>لا تُحفظ كلمة المرور أو بيانات الأسعار في المتصفح وتُقفل الجلسة تلقائيًا بعد 15 دقيقة.</span>
          </p>
        </div>
      </div>
    </div>
  );
}
