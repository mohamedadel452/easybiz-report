import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, QrCode, X } from 'lucide-react';

interface ScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (barcode: string) => void;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats: string[] }) => BarcodeDetectorLike;
  }
}

export function ScannerModal({ isOpen, onClose, onScan }: ScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState('');
  const [manualInput, setManualInput] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId: number | null = null;
    let zxingControls: { stop: () => void } | null = null;

    async function startCamera() {
      setStatus('starting');
      setErrorMsg('');

      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        setErrorMsg('المتصفح الحالي لا يدعم الوصول إلى الكاميرا. استخدم قارئ USB أو أدخل الباركود يدويًا.');
        return;
      }

      try {
        if (window.BarcodeDetector) {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
            audio: false,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            await videoRef.current.play();
          }

          const detector = new window.BarcodeDetector({
            formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code'],
          });
          setStatus('scanning');

          const tick = async () => {
            if (cancelled || !videoRef.current) return;
            try {
              const detected = await detector.detect(videoRef.current);
              const hit = detected.find((d) => d.rawValue);
              if (hit?.rawValue) {
                onScan(hit.rawValue.trim());
                onClose();
                return;
              }
            } catch {
              // ignore transient frame read errors
            }
            rafId = requestAnimationFrame(tick);
          };
          rafId = requestAnimationFrame(tick);
        } else {
          // Lazy-load ZXing only on browsers without native BarcodeDetector
          const { BrowserMultiFormatReader } = await import('@zxing/browser');
          if (cancelled || !videoRef.current) return;
          const reader = new BrowserMultiFormatReader();
          setStatus('scanning');
          zxingControls = await reader.decodeFromVideoDevice(
            undefined,
            videoRef.current,
            (result) => {
              if (cancelled || !result) return;
              const txt = result.getText().trim();
              if (txt) {
                onScan(txt);
                onClose();
              }
            }
          );
        }
      } catch {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg('تعذّر تشغيل الكاميرا أو رفض الإذن. يمكنك استخدام ماسح USB أو الإدخال اليدوي بالأسفل.');
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      zxingControls?.stop();
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [isOpen, onScan, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ماسح الباركود"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <h2 className="text-base font-bold">مسح الباركود بالكاميرا</h2>
          </div>
          <button
            type="button"
            aria-label="إغلاق الماسح"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="relative mb-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 aspect-video dark:border-slate-800">
          <video
            ref={videoRef}
            muted
            playsInline
            className="h-full w-full object-cover"
          />
          {status === 'starting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/75 text-white text-sm">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span>جاري تشغيل الكاميرا...</span>
            </div>
          )}
          {status === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/95 p-4 text-center text-xs text-slate-200">
              <QrCode className="h-8 w-8 text-amber-400" />
              <p>{errorMsg}</p>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualInput.trim()) {
              onScan(manualInput.trim());
              setManualInput('');
              onClose();
            }
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            dir="ltr"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="أو اكتب / امسح بماسح USB هنا..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-sm outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            بحث
          </button>
        </form>
      </div>
    </div>
  );
}
