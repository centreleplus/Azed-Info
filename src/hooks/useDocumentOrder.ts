import { useState, useEffect, useMemo, useCallback } from "react";
import { normalizeChapterOrderKey } from "./useChapterOrder";

const DOC_ORDER_STORAGE_PREFIX = "azed_doc_order_v1";

/**
 * In-memory fallback store used gracefully if localStorage is unavailable or blocked.
 */
const memoryOrderFallback = new Map<string, string[]>();

/**
 * Pure helper that merges a student's custom document ID order with an already
 * filtered and FIFO-sorted document array:
 * 1. Keeps IDs present in `customIdsOrder` that still exist in `docs`.
 * 2. Appends newly added documents (already sorted in FIFO order) at the end.
 * 3. Cleanly ignores obsolete/deleted IDs and never mutates the input array.
 */
export function applyDocumentOrder<T extends { id: string | number }>(
  docs: T[],
  customIdsOrder: string[]
): T[] {
  const safeDocs = Array.isArray(docs) ? docs : [];
  if (safeDocs.length <= 1) return [...safeDocs];

  const safeCustom = Array.isArray(customIdsOrder) ? customIdsOrder : [];
  if (safeCustom.length === 0) return [...safeDocs];

  const docById = new Map<string, T>();
  for (const doc of safeDocs) {
    const idStr = String(doc.id);
    if (!docById.has(idStr)) {
      docById.set(idStr, doc);
    }
  }

  const placedIds = new Set<string>();
  const ordered: T[] = [];

  // 1. Place surviving customized IDs in the student's saved order
  for (const rawId of safeCustom) {
    const idStr = String(rawId);
    const matched = docById.get(idStr);
    if (matched && !placedIds.has(idStr)) {
      ordered.push(matched);
      placedIds.add(idStr);
    }
  }

  // 2. Append any new documents (preserving their incoming FIFO order)
  for (const doc of safeDocs) {
    const idStr = String(doc.id);
    if (!placedIds.has(idStr)) {
      ordered.push(doc);
      placedIds.add(idStr);
    }
  }

  return ordered;
}

function buildDocumentOrderStorageKey(
  userId?: string,
  sectionKey?: string,
  trimester?: string,
  chapter?: string
): string {
  const safeUser = String(userId || "guest").trim().toLowerCase() || "guest";
  const safeSection = normalizeChapterOrderKey(sectionKey || "default") || "default";
  const safeTrim = normalizeChapterOrderKey(trimester || "all") || "all";
  const safeChapter = normalizeChapterOrderKey(chapter || "ALL") || "ALL";
  return `${DOC_ORDER_STORAGE_PREFIX}::${safeUser}::${safeSection}::${safeTrim}::${safeChapter}`;
}

function readStoredDocumentOrder(storageKey: string): string[] {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((id) => String(id)).filter(Boolean);
        }
      }
    } catch {
      // Fall back to in-memory store
    }
  }
  return memoryOrderFallback.get(storageKey) || [];
}

function writeStoredDocumentOrder(storageKey: string, ids: string[]): void {
  if (ids.length === 0) {
    memoryOrderFallback.delete(storageKey);
  } else {
    memoryOrderFallback.set(storageKey, ids);
  }

  if (typeof window !== "undefined") {
    try {
      if (ids.length === 0) {
        window.localStorage.removeItem(storageKey);
      } else {
        window.localStorage.setItem(storageKey, JSON.stringify(ids));
      }
    } catch {
      // In-memory fallback already updated above
    }
  }
}

export interface UseDocumentOrderOptions<T extends { id: string | number }> {
  userId?: string;
  sectionKey: string;
  trimester?: string;
  chapter?: string;
  documents: T[];
}

export interface UseDocumentOrderReturn<T extends { id: string | number }> {
  customIdsOrder: string[];
  orderedDocuments: T[];
  isCustomOrder: boolean;
  reorderDocuments: (fromIndex: number, toIndex: number, pageOffset?: number) => void;
  resetDocumentOrder: () => void;
}

export function useDocumentOrder<T extends { id: string | number }>({
  userId,
  sectionKey,
  trimester,
  chapter,
  documents,
}: UseDocumentOrderOptions<T>): UseDocumentOrderReturn<T> {
  const storageKey = useMemo(
    () => buildDocumentOrderStorageKey(userId, sectionKey, trimester, chapter),
    [userId, sectionKey, trimester, chapter]
  );

  const [customIdsOrder, setCustomIdsOrder] = useState<string[]>(() =>
    readStoredDocumentOrder(storageKey)
  );

  // Reload scoped order whenever user, section, trimester, or active chapter changes
  useEffect(() => {
    setCustomIdsOrder(readStoredDocumentOrder(storageKey));
  }, [storageKey]);

  const orderedDocuments = useMemo(
    () => applyDocumentOrder(documents, customIdsOrder),
    [documents, customIdsOrder]
  );

  const defaultIds = useMemo(
    () => documents.map((doc) => String(doc.id)),
    [documents]
  );

  const orderedIds = useMemo(
    () => orderedDocuments.map((doc) => String(doc.id)),
    [orderedDocuments]
  );

  const isCustomOrder = useMemo(() => {
    if (customIdsOrder.length === 0 || defaultIds.length <= 1) return false;
    if (orderedIds.length !== defaultIds.length) return false;
    return orderedIds.some((id, idx) => id !== defaultIds[idx]);
  }, [customIdsOrder.length, defaultIds, orderedIds]);

  const reorderDocuments = useCallback(
    (fromIndex: number, toIndex: number, pageOffset = 0) => {
      const absFrom = fromIndex + pageOffset;
      const absTo = toIndex + pageOffset;

      if (
        absFrom === absTo ||
        absFrom < 0 ||
        absTo < 0 ||
        absFrom >= orderedIds.length ||
        absTo >= orderedIds.length
      ) {
        return;
      }

      const nextIds = [...orderedIds];
      const [movedId] = nextIds.splice(absFrom, 1);
      nextIds.splice(absTo, 0, movedId);

      // If back to exact default FIFO order, clean up stored customization
      const matchesDefault =
        nextIds.length === defaultIds.length &&
        nextIds.every((id, idx) => id === defaultIds[idx]);

      if (matchesDefault) {
        setCustomIdsOrder([]);
        writeStoredDocumentOrder(storageKey, []);
      } else {
        setCustomIdsOrder(nextIds);
        writeStoredDocumentOrder(storageKey, nextIds);
      }
    },
    [orderedIds, defaultIds, storageKey]
  );

  const resetDocumentOrder = useCallback(() => {
    setCustomIdsOrder([]);
    writeStoredDocumentOrder(storageKey, []);
  }, [storageKey]);

  return {
    customIdsOrder,
    orderedDocuments,
    isCustomOrder,
    reorderDocuments,
    resetDocumentOrder,
  };
}

export default useDocumentOrder;
