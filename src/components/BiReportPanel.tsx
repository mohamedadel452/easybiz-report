import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

function getBiReportUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}bi-report.html`;
}

export function BiReportPanel() {
  const reportUrl = getBiReportUrl();
  const generatedAt = useAuthStore((s) => s.payload?.meta.generatedAt || '');
  const [status, setStatus] = useState<'checking' | 'ready' | 'missing'>('checking');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [showUpdateGuide, setShowUpdateGuide] = useState(false);

  const versionedUrl = `${reportUrl}?v=${encodeURIComponent(generatedAt || 'latest')}&r=${reloadNonce}`;

  useEffect(() => {
    let active = true;
    setStatus('checking');

    fetch(versionedUrl, { method: 'HEAD', cache: 'no-store' })
      .then((res) => {
        if (!active) return;
        setStatus(res.ok ? 'ready' : 'missing');
      })
      .catch(() => {
        if (!active) return;
        setStatus('missing');
      });

    return () => {
      active = false;
    };
  }, [versionedUrl]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold sm:text-base">
            تقرير ذكاء الأعمال التنفيذي (EasyBiz BI Report)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            مدمج مع البوابة ويمكن تحديثه يدويًا في أي وقت عبر نسخ التقرير الجديد من EasyBiz ERP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowUpdateGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>طريقة التحديث اليدوي</span>
          </button>

          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>تحديث العرض</span>
          </button>

          {status === 'ready' && (
            <a
              href={versionedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>فتح في تبويب كامل</span>
            </a>
          )}
        </div>
      </div>

      {showUpdateGuide && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
          <p className="mb-2 font-bold">خطوات تحديث الكتالوج والتقرير معًا من جهازك:</p>
          <ol className="list-inside list-decimal space-y-1.5">
            <li>
              لتحديث بيانات المنتجات المشفرة من نسخة احتياطية لقاعدة بيانات EasyBiz (`.db`):
              <code dir="ltr" className="mt-1 block rounded-lg bg-slate-900 px-3 py-1.5 text-left font-mono text-[11px] text-amber-300">
                npm run data -- "path/to/backup.db"
              </code>
            </li>
            <li>
              لتحديث التقرير التحليلي بعد تصدير ملف HTML جديد من البرنامج:
              <code dir="ltr" className="mt-1 block rounded-lg bg-slate-900 px-3 py-1.5 text-left font-mono text-[11px] text-emerald-300">
                npm run sync-report -- "path/to/BI_Report_New.html"
              </code>
            </li>
          </ol>
        </div>
      )}

      {status === 'missing' ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <AlertCircle className="h-8 w-8 text-amber-600" />
          <h3 className="text-sm font-bold">ملف التقرير التحليلي غير موجود حاليًا</h3>
          <p className="max-w-md text-xs text-slate-500">
            ضع ملف التقرير في <bdi dir="ltr">public/bi-report.html</bdi> أو شغّل أمر{' '}
            <bdi dir="ltr">npm run sync-report</bdi> لإضافته فورًا.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <iframe
            key={versionedUrl}
            title="تقرير ذكاء الأعمال التنفيذي EasyBiz"
            src={versionedUrl}
            className="h-[calc(100dvh-230px)] min-h-[500px] w-full border-0 bg-white sm:h-[78vh]"
          />
        </div>
      )}
    </div>
  );
}
