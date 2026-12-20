import { useState, useEffect, useCallback, Dispatch, SetStateAction } from "react";

export interface ChapterOrderConfig {
  globalOrder: string[];
  scopedOrders: Record<string, string[]>;
  updatedAt: string | null;
}

export interface ChapterOrderContext {
  grade?: string;
  category?: string;
  period?: string;
}

const STORAGE_KEY = "azed_synced_chapter_order_v1";

export const EMPTY_CHAPTER_ORDER_CONFIG: ChapterOrderConfig = {
  globalOrder: [],
  scopedOrders: {},
  updatedAt: null,
};

export function normalizeChapterOrderKey(raw: string): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!cleaned) return "";
  if (cleaned === "all" || cleaned === "tous") return "ALL";
  if (cleaned === "rappel" || cleaned === "rappels") return "rappels";
  return cleaned;
}

export function normalizeGradeScope(raw?: string): string {
  const norm = String(raw || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!norm || norm === "*" || norm.includes("tous") || norm === "all") return "*";
  if (norm.includes("1")) return "1ere";
  if (norm.includes("2")) return "2eme";
  if (norm.includes("3")) return "3eme";
  if (norm.includes("4") || norm.includes("bac")) return "4eme";
  return "*";
}

export function normalizeCategoryScope(raw?: string): string {
  const norm = String(raw || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!norm || norm === "*" || norm.includes("tous") || norm === "all") return "*";
  if (norm === "exercise_corrected" || norm.includes("correction")) return "correction";
  if (norm === "exercise" || norm.includes("devoir") || norm.includes("exercice")) return "devoir";
  if (norm === "revision" || norm.includes("revision") || norm.includes("examen") || norm.includes("live")) return "revision";
  if (norm === "quiz" || norm.includes("quiz")) return "quiz";
  if (norm === "course" || norm.includes("cours") || norm.includes("fiche")) return "course";
  return "*";
}

export function normalizePeriodScope(raw?: string): string {
  const norm = String(raw || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!norm || norm === "*" || norm === "all" || norm.includes("tous")) return "*";
  if (norm.includes("enonce")) return "enonce live";
  if (norm.includes("enregistre") || norm.includes("replay") || norm.includes("correction")) return "live enregistre";
  if (norm.includes("revision")) return "revision";
  if (norm === "1" || norm.startsWith("1er") || norm.includes("1ere") || norm === "t1") return "1er trimestre";
  if (norm === "2" || norm.startsWith("2e") || norm === "t2") return "2eme trimestre";
  if (norm === "3" || norm.startsWith("3e") || norm === "t3") return "3eme trimestre";
  return norm.replace(/[^a-z0-9 _-]/g, "").slice(0, 60) || "*";
}

export function buildChapterOrderScopeKey(ctx: ChapterOrderContext): string {
  const g = normalizeGradeScope(ctx.grade);
  const c = normalizeCategoryScope(ctx.category);
  const p = normalizePeriodScope(ctx.period);
  return `${g}|${c}|${p}`;
}

export function sanitizeChapterOrderConfig(raw: any): ChapterOrderConfig {
  if (!raw || typeof raw !== "object") return EMPTY_CHAPTER_ORDER_CONFIG;
  const globalOrder = Array.isArray(raw.globalOrder)
    ? raw.globalOrder.map((k: any) => normalizeChapterOrderKey(String(k))).filter((k: string) => k && k !== "ALL")
    : [];
  const scopedOrders: Record<string, string[]> = {};
  if (raw.scopedOrders && typeof raw.scopedOrders === "object") {
    for (const [scopeKey, list] of Object.entries(raw.scopedOrders)) {
      if (Array.isArray(list)) {
        const cleaned = list
          .map((k: any) => normalizeChapterOrderKey(String(k)))
          .filter((k: string) => k && k !== "ALL");
        if (cleaned.length > 0) {
          scopedOrders[scopeKey] = cleaned;
        }
      }
    }
  }
  return {
    globalOrder,
    scopedOrders,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null,
  };
}

export function readCachedChapterOrderConfig(): ChapterOrderConfig {
  if (typeof window === "undefined") return EMPTY_CHAPTER_ORDER_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_CHAPTER_ORDER_CONFIG;
    return sanitizeChapterOrderConfig(JSON.parse(raw));
  } catch {
    return EMPTY_CHAPTER_ORDER_CONFIG;
  }
}

export function writeCachedChapterOrderConfig(config: ChapterOrderConfig): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchChapterOrderConfig(): Promise<ChapterOrderConfig> {
  try {
    const res = await fetch("/api/chapters/order", { cache: "no-store" });
    if (!res.ok) return readCachedChapterOrderConfig();
    const data = await res.json();
    const sanitized = sanitizeChapterOrderConfig(data);
    writeCachedChapterOrderConfig(sanitized);
    return sanitized;
  } catch {
    return readCachedChapterOrderConfig();
  }
}

/**
 * Resolves the most specific admin-defined chapter order for a student or admin context.
 * Specificity hierarchy:
 * 1. grade + category + period
 * 2. grade + category + *
 * 3. grade + * + period
 * 4. * + category + period
 * 5. grade + * + *
 * 6. * + category + *
 * 7. * + * + period
 * 8. globalOrder (*|*|*)
 */
export function resolveChapterOrderForContext(
  config: ChapterOrderConfig | null | undefined,
  ctx: ChapterOrderContext
): string[] {
  if (!config) return [];
  const g = normalizeGradeScope(ctx.grade);
  const c = normalizeCategoryScope(ctx.category);
  const p = normalizePeriodScope(ctx.period);

  const candidates = [
    `${g}|${c}|${p}`,
    `${g}|${c}|*`,
    `${g}|*|${p}`,
    `*|${c}|${p}`,
    `${g}|*|*`,
    `*|${c}|*`,
    `*|*|${p}`,
    `*|*|*`,
  ];

  for (const key of candidates) {
    if (key === "*|*|*") {
      if (Array.isArray(config.globalOrder) && config.globalOrder.length > 0) {
        return config.globalOrder;
      }
      continue;
    }
    const scoped = config.scopedOrders?.[key];
    if (Array.isArray(scoped) && scoped.length > 0) {
      return scoped;
    }
  }

  return Array.isArray(config.globalOrder) ? config.globalOrder : [];
}

/**
 * Sorts chapter labels using the admin's synced order while preserving "ALL" first
 * and appending any unlisted chapters in their original FIFO order.
 */
export function sortChaptersBySyncedOrder(chapters: string[], orderedKeys: string[]): string[] {
  if (!Array.isArray(chapters) || chapters.length <= 1) return chapters;
  if (!Array.isArray(orderedKeys) || orderedKeys.length === 0) return chapters;

  const rankMap = new Map<string, number>();
  orderedKeys.forEach((rawKey, idx) => {
    const key = normalizeChapterOrderKey(rawKey);
    if (key && key !== "ALL" && !rankMap.has(key)) {
      rankMap.set(key, idx);
    }
  });

  if (rankMap.size === 0) return chapters;

  const indexed = chapters.map((ch, originalIndex) => {
    const key = normalizeChapterOrderKey(ch);
    const isAll = key === "ALL";
    const rank = isAll ? -1 : (rankMap.has(key) ? rankMap.get(key)! : Number.MAX_SAFE_INTEGER);
    return { ch, originalIndex, rank };
  });

  indexed.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.originalIndex - b.originalIndex;
  });

  return indexed.map((entry) => entry.ch);
}

/**
 * Read-only hook for student views and admin sync: fetches persisted chapter order
 * and stays updated in real time via WebSocket ("CHAPTERS_REORDERED") & BroadcastChannel.
 */
export function useSyncedChapterOrderConfig(): {
  config: ChapterOrderConfig;
  setConfig: Dispatch<SetStateAction<ChapterOrderConfig>>;
  refresh: () => Promise<void>;
} {
  const [config, setConfig] = useState<ChapterOrderConfig>(() => readCachedChapterOrderConfig());

  const refresh = useCallback(async () => {
    const fresh = await fetchChapterOrderConfig();
    setConfig(fresh);
  }, []);

  useEffect(() => {
    let active = true;
    fetchChapterOrderConfig().then((fresh) => {
      if (active) setConfig(fresh);
    });

    const handleRealtimeEvent = (e: any) => {
      const detail = e?.detail || e?.data || e;
      const evtType = String(detail?.type || "").toUpperCase();
      if (evtType === "CHAPTERS_REORDERED" || e?.type === "zed-chapters-order-updated") {
        const payload = detail?.payload || detail;
        if (payload && (Array.isArray(payload.globalOrder) || payload.scopedOrders)) {
          const sanitized = sanitizeChapterOrderConfig(payload);
          writeCachedChapterOrderConfig(sanitized);
          setConfig(sanitized);
        } else {
          fetchChapterOrderConfig().then((fresh) => {
            if (active) setConfig(fresh);
          });
        }
      }
    };

    window.addEventListener("zed-chapters-order-updated", handleRealtimeEvent as any);
    window.addEventListener("realtime-event", handleRealtimeEvent as any);

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("azed_docs_sync");
      bc.onmessage = (event) => handleRealtimeEvent(event);
    } catch {
      // BroadcastChannel unavailable
    }

    return () => {
      active = false;
      window.removeEventListener("zed-chapters-order-updated", handleRealtimeEvent as any);
      window.removeEventListener("realtime-event", handleRealtimeEvent as any);
      if (bc) {
        try {
          bc.close();
        } catch {
          // Ignore close error
        }
      }
    };
  }, []);

  return { config, setConfig, refresh };
}
