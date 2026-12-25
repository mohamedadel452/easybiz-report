import { create } from 'zustand';
import { z } from 'zod';

export const PortalConfigSchema = z.object({
  portalTitle: z.string().min(1).default('بوابة EasyBiz'),
  portalSubtitle: z
    .string()
    .min(1)
    .default('الكتالوج المشفر والتقرير التحليلي التنفيذي'),
  badgeText: z.string().min(1).max(4).default('EB'),
  enableBiReport: z.boolean().default(true),
});

export type PortalConfig = z.infer<typeof PortalConfigSchema>;

export const DEFAULT_PORTAL_CONFIG: PortalConfig = PortalConfigSchema.parse({});

interface PortalConfigState {
  config: PortalConfig;
  loaded: boolean;
  loadConfig: () => Promise<void>;
}

export const usePortalConfigStore = create<PortalConfigState>((set, get) => ({
  config: DEFAULT_PORTAL_CONFIG,
  loaded: false,

  async loadConfig() {
    if (get().loaded) return;
    try {
      const base = import.meta.env.BASE_URL || '/';
      const url = `${base.endsWith('/') ? base : `${base}/`}portal.config.json`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) {
        set({ loaded: true });
        return;
      }
      const json: unknown = await res.json();
      const parsed = PortalConfigSchema.safeParse(json);
      if (parsed.success) {
        document.title = `${parsed.data.portalTitle} — الكتالوج والتقرير التحليلي`;
        set({ config: parsed.data, loaded: true });
        return;
      }
    } catch {
      // Fallback safely to defaults if optional branding file is absent
    }
    set({ loaded: true });
  },
}));
