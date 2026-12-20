import { useState, useEffect, useMemo, useCallback } from "react";

const STORAGE_PREFIX = "azed_chapter_order_v1";

/**
 * Normalizes a chapter name into a canonical comparison key.
 * Keeps "ALL" / "Tous" distinct and unifies "Rappel" / "Rappels".
 */
export function normalizeChapterOrderKey(value: string): string {
  const norm = String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (norm === "all" || norm === "tous" || norm === "tous les chapitres") {
    return "ALL";
  }
  if (norm === "rappel" || norm === "rappels") {
    return "rappels";
  }
  return norm;
}

export interface ChapterGroup<T> {
  chapter: string;
  key: string;
  documents: T[];
}

export interface AppliedChapterOrderResult<T> {
  orderedChapters: string[];
  orderedDocuments: T[];
  orderedGroups: ChapterGroup<T>[];
}

/**
 * Pure helper that applies a custom chapter order to both chapter tabs and
 * their associated documents/groups WITHOUT mutating source arrays or breaking
 * internal FIFO ordering within each chapter.
 *
 * - "ALL" (if present) stays pinned at index 0.
 * - Any new chapters introduced from the DB that are not yet in `customOrder`
 *   are appended cleanly at the end in their original order.
 * - Within each chapter, documents strictly preserve their incoming (FIFO) order.
 */
export function applyChapterOrder<T>(
  chapters: string[],
  documents: T[],
  customOrder: string[],
  getDocChapter?: (doc: T) => string
): AppliedChapterOrderResult<T> {
  const safeChapters = Array.isArray(chapters) ? chapters : [];
  const safeDocs = Array.isArray(documents) ? documents : [];
  const safeCustom = Array.isArray(customOrder) ? customOrder : [];

  let hasAll = false;
  let allLabel = "ALL";
  const uniqueEntries: Array<{ label: string; key: string }> = [];
  const seen = new Set<string>();

  for (const raw of safeChapters) {
    const cleaned = String(raw || "").trim().replace(/\s+/g, " ");
    const key = normalizeChapterOrderKey(cleaned);
    if (!key) continue;
    if (key === "ALL") {
      hasAll = true;
      allLabel = cleaned || "ALL";
      continue;
    }
    if (!seen.has(key)) {
      seen.add(key);
      uniqueEntries.push({
        label: key === "rappels" ? "Rappels" : cleaned,
        key,
      });
    }
  }

  // Build rank map from customOrder (normalized)
  const rankMap = new Map<string, number>();
  safeCustom.forEach((rawKey, idx) => {
    const k = normalizeChapterOrderKey(rawKey);
    if (k && k !== "ALL" && !rankMap.has(k)) {
      rankMap.set(k, idx);
    }
  });

  // Sort known custom chapters first, append newly added DB chapters at the end in default order
  const orderedEntries = [...uniqueEntries].sort((a, b) => {
    const rankA = rankMap.has(a.key) ? (rankMap.get(a.key) as number) : Number.MAX_SAFE_INTEGER;
    const rankB = rankMap.has(b.key) ? (rankMap.get(b.key) as number) : Number.MAX_SAFE_INTEGER;
    if (rankA !== rankB) return rankA - rankB;
    return 0; // Stable relative to original order for unranked/new chapters
  });

  const orderedChapters = hasAll
    ? [allLabel, ...orderedEntries.map((e) => e.label)]
    : orderedEntries.map((e) => e.label);

  if (safeDocs.length === 0) {
    return {
      orderedChapters,
      orderedDocuments: [],
      orderedGroups: orderedEntries.map((e) => ({
        chapter: e.label,
        key: e.key,
        documents: [],
      })),
    };
  }

  const extractChapter =
    getDocChapter ||
    ((doc: any) =>
      String(doc?.module || doc?.chapterTitle || doc?.chapter || doc?.subject || "").trim());

  // Bucket documents by chapter key while strictly preserving internal FIFO order
  const bucketMap = new Map<string, T[]>();
  orderedEntries.forEach((e) => bucketMap.set(e.key, []));
  const uncategorizedDocs: T[] = [];

  for (const doc of safeDocs) {
    const rawCh = extractChapter(doc);
    let docKey = normalizeChapterOrderKey(rawCh);
    if (docKey.includes("rappel")) {
      docKey = "rappels";
    }
    if (docKey && bucketMap.has(docKey)) {
      bucketMap.get(docKey)!.push(doc);
    } else {
      uncategorizedDocs.push(doc);
    }
  }

  const orderedGroups: ChapterGroup<T>[] = orderedEntries.map((e) => ({
    chapter: e.label,
    key: e.key,
    documents: bucketMap.get(e.key) || [],
  }));

  const orderedDocuments: T[] = [];
  for (const group of orderedGroups) {
    orderedDocuments.push(...group.documents);
  }
  if (uncategorizedDocs.length > 0) {
    orderedDocuments.push(...uncategorizedDocs);
  }

  return {
    orderedChapters,
    orderedDocuments,
    orderedGroups,
  };
}

function buildStorageKey(userId?: string, sectionKey?: string, trimester?: string): string {
  const safeUser = String(userId || "guest").trim().toLowerCase() || "guest";
  const safeSection = normalizeChapterOrderKey(sectionKey || "default") || "default";
  const safeTrim = normalizeChapterOrderKey(trimester || "all") || "all";
  return `${STORAGE_PREFIX}::${safeUser}::${safeSection}::${safeTrim}`;
}

function readStoredOrder(storageKey: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeChapterOrderKey(String(item || "")))
      .filter((k) => Boolean(k) && k !== "ALL");
  } catch {
    return [];
  }
}

function writeStoredOrder(storageKey: string, order: string[]): void {
  if (typeof window === "undefined") return;
  try {
    if (order.length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(order));
    }
  } catch {
    // Graceful fallback when localStorage is unavailable or quota-limited
  }
}

export interface UseChapterOrderOptions {
  userId?: string;
  sectionKey: string;
  trimester?: string;
  defaultChapters: string[];
}

export interface UseChapterOrderReturn {
  customOrder: string[];
  orderedChapters: string[];
  isCustomOrder: boolean;
  reorderChapters: (fromIndex: number, toIndex: number, visibleKeys?: string[]) => void;
  resetOrder: () => void;
  applyOrder: <T>(
    documents: T[],
    getDocChapter?: (doc: T) => string
  ) => AppliedChapterOrderResult<T>;
}

export function useChapterOrder({
  userId,
  sectionKey,
  trimester,
  defaultChapters,
}: UseChapterOrderOptions): UseChapterOrderReturn {
  const storageKey = useMemo(
    () => buildStorageKey(userId, sectionKey, trimester),
    [userId, sectionKey, trimester]
  );

  const [customOrder, setCustomOrder] = useState<string[]>(() => readStoredOrder(storageKey));

  // Sync from localStorage whenever (userId, sectionKey, trimester) changes
  useEffect(() => {
    setCustomOrder(readStoredOrder(storageKey));
  }, [storageKey]);

  // Normalized default keys (excluding ALL)
  const defaultKeys = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const ch of defaultChapters) {
      const k = normalizeChapterOrderKey(ch);
      if (!k || k === "ALL" || k === "fichiers" || k === "fichier") continue;
      if (!seen.has(k)) {
        seen.add(k);
        list.push(k);
      }
    }
    return list;
  }, [defaultChapters]);

  const orderedChapters = useMemo(() => {
    return applyChapterOrder(defaultChapters, [], customOrder).orderedChapters;
  }, [defaultChapters, customOrder]);

  const orderedKeys = useMemo(() => {
    return orderedChapters
      .map((ch) => normalizeChapterOrderKey(ch))
      .filter((k) => Boolean(k) && k !== "ALL");
  }, [orderedChapters]);

  const isCustomOrder = useMemo(() => {
    if (customOrder.length === 0 || defaultKeys.length <= 1) return false;
    if (orderedKeys.length !== defaultKeys.length) return false;
    return orderedKeys.some((k, idx) => k !== defaultKeys[idx]);
  }, [customOrder.length, defaultKeys, orderedKeys]);

  const reorderChapters = useCallback(
    (fromIndex: number, toIndex: number, visibleKeys?: string[]) => {
      const activeKeys =
        Array.isArray(visibleKeys) && visibleKeys.length > 0
          ? visibleKeys.map((k) => normalizeChapterOrderKey(k)).filter((k) => k && k !== "ALL")
          : orderedKeys;

      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= activeKeys.length ||
        toIndex >= activeKeys.length
      ) {
        return;
      }

      const nextVisible = [...activeKeys];
      const [moved] = nextVisible.splice(fromIndex, 1);
      nextVisible.splice(toIndex, 0, moved);

      // Preserve any hidden/unloaded custom keys at the tail so switching filters doesn't lose them
      const visibleSet = new Set(nextVisible);
      const trailingHidden = customOrder.filter((k) => !visibleSet.has(k));
      const mergedOrder = [...nextVisible, ...trailingHidden];

      // If the resulting visible order matches the default order exactly, clean up storage
      const matchesDefault =
        nextVisible.length === defaultKeys.length &&
        nextVisible.every((k, i) => k === defaultKeys[i]);

      if (matchesDefault) {
        setCustomOrder([]);
        writeStoredOrder(storageKey, []);
      } else {
        setCustomOrder(mergedOrder);
        writeStoredOrder(storageKey, mergedOrder);
      }
    },
    [orderedKeys, customOrder, defaultKeys, storageKey]
  );

  const resetOrder = useCallback(() => {
    setCustomOrder([]);
    writeStoredOrder(storageKey, []);
  }, [storageKey]);

  const applyOrder = useCallback(
    <T,>(documents: T[], getDocChapter?: (doc: T) => string): AppliedChapterOrderResult<T> => {
      return applyChapterOrder(orderedChapters, documents, customOrder, getDocChapter);
    },
    [orderedChapters, customOrder]
  );

  return {
    customOrder,
    orderedChapters,
    isCustomOrder,
    reorderChapters,
    resetOrder,
    applyOrder,
  };
}

export default useChapterOrder;
