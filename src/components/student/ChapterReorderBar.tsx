import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import { ArrowLeft, GripVertical, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { normalizeChapterOrderKey } from "../../hooks/useChapterOrder";

export interface ChapterReorderBarProps {
  availableChapters: string[];
  activeChapter: string;
  handleTabChange: (chapter: string) => void;
  itemsList?: any[];
  getChapterCount?: (chapter: string) => number;
  /** Called when the student drags or keyboard-moves a chapter tab */
  onReorder?: (fromIndex: number, toIndex: number, visibleKeys: string[]) => void;
  /** Whether the current order differs from default (shows discreet reset button) */
  isCustomOrder?: boolean;
  /** Resets chapter order back to default */
  onResetOrder?: () => void;
}

interface ChapterEntry {
  chapter: string;
  count: number;
  key: string;
}

const EMPTY_ITEMS_LIST: any[] = [];
const MOUSE_ACTIVATION_PX = 7;
const TOUCH_ACTIVATION_PX = 8;
const TOUCH_HOLD_MS = 180;
const EDGE_AUTOSCROLL_ZONE_PX = 56;
const EDGE_AUTOSCROLL_MAX_SPEED = 11;

export const ChapterReorderBar: React.FC<ChapterReorderBarProps> = ({
  availableChapters,
  activeChapter,
  handleTabChange,
  itemsList = EMPTY_ITEMS_LIST,
  getChapterCount,
  onReorder,
  isCustomOrder = false,
  onResetOrder,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const shouldReduceMotion = useReducedMotion();

  const [canScrollLeft, setCanScrollLeft] = useState<boolean>(false);
  const [canScrollRight, setCanScrollRight] = useState<boolean>(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");

  // Active drag state
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState<number>(0);
  const [dropInsertIndex, setDropInsertIndex] = useState<number | null>(null);

  // Refs for pointer gesture tracking (zero React re-renders until drag activates)
  const dragSessionRef = useRef<{
    pointerId: number;
    pointerType: string;
    key: string;
    label: string;
    fromIndex: number;
    startX: number;
    startY: number;
    startScrollLeft: number;
    lastClientX: number;
    isDragging: boolean;
    touchHoldReady: boolean;
    holdTimer: number | null;
  } | null>(null);

  const suppressClickUntilRef = useRef<number>(0);
  const autoScrollRafRef = useRef<number | null>(null);
  const dropIndexRef = useRef<number | null>(null);

  // Build deduplicated visible chapters with counts (preserving incoming order)
  const chaptersWithCounts = useMemo<ChapterEntry[]>(() => {
    const seen = new Set<string>();
    return availableChapters
      .map((chapter) => String(chapter || "").trim().replace(/\s+/g, " "))
      .filter((chapter) => {
        const key = normalizeChapterOrderKey(chapter);
        if (!key || key === "ALL" || key === "fichiers" || key === "fichier") {
          return false;
        }
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((chapter) => {
        const key = normalizeChapterOrderKey(chapter);
        const normalizedChapter = key === "rappels" ? "Rappels" : chapter;
        let count = 0;
        if (getChapterCount) {
          count = getChapterCount(normalizedChapter);
        } else {
          count = itemsList.filter((item: any) => {
            const ch = item.chapter || item.subject || item.module || item.chapterTitle || "Général";
            return normalizeChapterOrderKey(String(ch)) === key;
          }).length;
        }
        return { chapter: normalizedChapter, count, key };
      })
      .filter((entry) => entry.count > 0);
  }, [availableChapters, getChapterCount, itemsList]);

  const chaptersRef = useRef<ChapterEntry[]>(chaptersWithCounts);
  chaptersRef.current = chaptersWithCounts;

  const canReorder = Boolean(onReorder) && chaptersWithCounts.length > 1;

  // Scroll arrows handlers (preserving exact green left & red right arrow behavior)
  const scrollLeft = () => {
    scrollContainerRef.current?.scrollBy({ left: -260, behavior: "smooth" });
  };

  const scrollRight = () => {
    scrollContainerRef.current?.scrollBy({ left: 260, behavior: "smooth" });
  };

  const checkScrollState = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const nextLeft = container.scrollLeft > 4;
    const nextRight = container.scrollLeft + container.clientWidth < container.scrollWidth - 4;
    setCanScrollLeft((prev) => (prev === nextLeft ? prev : nextLeft));
    setCanScrollRight((prev) => (prev === nextRight ? prev : nextRight));
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const container = e.currentTarget;
    const nextLeft = container.scrollLeft > 4;
    const nextRight = container.scrollLeft + container.clientWidth < container.scrollWidth - 4;
    setCanScrollLeft((prev) => (prev === nextLeft ? prev : nextLeft));
    setCanScrollRight((prev) => (prev === nextRight ? prev : nextRight));
  };

  // Auto-select first visible chapter if current activeChapter is "ALL" or no longer present
  useEffect(() => {
    const activeKey = normalizeChapterOrderKey(activeChapter);
    if (chaptersWithCounts.length > 0) {
      const activeStillVisible = chaptersWithCounts.some((entry) => entry.key === activeKey);
      if (!activeStillVisible) {
        handleTabChange(chaptersWithCounts[0].chapter);
      }
    } else if (activeKey !== "ALL") {
      handleTabChange("ALL");
    }
  }, [activeChapter, chaptersWithCounts, handleTabChange]);

  // Observe container width changes for scroll arrows
  useEffect(() => {
    checkScrollState();
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(checkScrollState);
    });
    if (scrollContainerRef.current) {
      observer.observe(scrollContainerRef.current);
    }
    const timer = setTimeout(checkScrollState, 150);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [chaptersWithCounts.length, itemsList.length, checkScrollState]);

  // Compute insertion slot index (0..N) from pointer X relative to pill midpoints
  const computeDropSlotIndex = useCallback((clientX: number): number => {
    const entries = chaptersRef.current;
    for (let i = 0; i < entries.length; i++) {
      const el = pillRefs.current.get(entries[i].key);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const midX = rect.left + rect.width / 2;
      if (clientX < midX) {
        return i;
      }
    }
    return entries.length;
  }, []);

  // Stop edge auto-scroll loop
  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
  }, []);

  // Smooth edge auto-scroll loop while dragging near the green or red arrow
  const startAutoScrollLoop = useCallback(() => {
    if (autoScrollRafRef.current !== null) return;

    const tick = () => {
      const session = dragSessionRef.current;
      const container = scrollContainerRef.current;
      if (!session || !session.isDragging || !container) {
        autoScrollRafRef.current = null;
        return;
      }

      const rect = container.getBoundingClientRect();
      const x = session.lastClientX;
      let deltaScroll = 0;

      if (x < rect.left + EDGE_AUTOSCROLL_ZONE_PX && container.scrollLeft > 0) {
        const ratio = Math.min(1, (rect.left + EDGE_AUTOSCROLL_ZONE_PX - x) / EDGE_AUTOSCROLL_ZONE_PX);
        deltaScroll = -Math.ceil(ratio * EDGE_AUTOSCROLL_MAX_SPEED);
      } else if (
        x > rect.right - EDGE_AUTOSCROLL_ZONE_PX &&
        container.scrollLeft + container.clientWidth < container.scrollWidth - 1
      ) {
        const ratio = Math.min(1, (x - (rect.right - EDGE_AUTOSCROLL_ZONE_PX)) / EDGE_AUTOSCROLL_ZONE_PX);
        deltaScroll = Math.ceil(ratio * EDGE_AUTOSCROLL_MAX_SPEED);
      }

      if (deltaScroll !== 0) {
        container.scrollLeft += deltaScroll;
        const scrollDelta = container.scrollLeft - session.startScrollLeft;
        setDragOffsetX(session.lastClientX - session.startX + scrollDelta);

        const nextSlot = computeDropSlotIndex(session.lastClientX);
        dropIndexRef.current = nextSlot;
        setDropInsertIndex(nextSlot);
        checkScrollState();
      }

      autoScrollRafRef.current = requestAnimationFrame(tick);
    };

    autoScrollRafRef.current = requestAnimationFrame(tick);
  }, [checkScrollState, computeDropSlotIndex]);

  // Clean up any active drag session
  const cleanupDragSession = useCallback(() => {
    const session = dragSessionRef.current;
    if (session?.holdTimer) {
      window.clearTimeout(session.holdTimer);
    }
    dragSessionRef.current = null;
    dropIndexRef.current = null;
    stopAutoScroll();
    setDraggingKey(null);
    setDragOffsetX(0);
    setDropInsertIndex(null);
  }, [stopAutoScroll]);

  // Global pointermove / pointerup listeners while a pointer gesture is active
  useEffect(() => {
    const handleWindowPointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;
      session.lastClientX = e.clientX;

      if (!session.isDragging) {
        // On touch: if user scrolls vertically before hold completes, abort drag cleanly
        if (session.pointerType === "touch" && !session.touchHoldReady && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
          cleanupDragSession();
          return;
        }

        const threshold = session.pointerType === "touch" ? TOUCH_ACTIVATION_PX : MOUSE_ACTIVATION_PX;
        const dist = Math.hypot(dx, dy);
        const horizontalIntent = session.pointerType !== "touch" || session.touchHoldReady || Math.abs(dx) > Math.abs(dy) * 1.3;

        if (dist >= threshold && horizontalIntent) {
          session.isDragging = true;
          if (session.holdTimer) {
            window.clearTimeout(session.holdTimer);
            session.holdTimer = null;
          }
          setDraggingKey(session.key);
          startAutoScrollLoop();
        } else {
          return;
        }
      }

      // Active drag: prevent text selection / unwanted scroll
      if (e.cancelable) {
        e.preventDefault();
      }

      const container = scrollContainerRef.current;
      const scrollDelta = container ? container.scrollLeft - session.startScrollLeft : 0;
      setDragOffsetX(dx + scrollDelta);

      const nextSlot = computeDropSlotIndex(e.clientX);
      if (dropIndexRef.current !== nextSlot) {
        dropIndexRef.current = nextSlot;
        setDropInsertIndex(nextSlot);
      }
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      if (session.isDragging) {
        // Suppress the trailing synthetic click event so dropping never misfires selection
        suppressClickUntilRef.current = Date.now() + 220;

        const slot = dropIndexRef.current;
        const entries = chaptersRef.current;
        if (slot !== null && onReorder) {
          // Convert insertion slot (0..N) to final target index (0..N-1)
          let targetIndex = slot > session.fromIndex ? slot - 1 : slot;
          targetIndex = Math.max(0, Math.min(entries.length - 1, targetIndex));

          if (targetIndex !== session.fromIndex) {
            const visibleKeys = entries.map((en) => en.key);
            onReorder(session.fromIndex, targetIndex, visibleKeys);
            setLiveAnnouncement(
              `Chapitre « ${session.label} » déplacé en position ${targetIndex + 1} sur ${entries.length}.`
            );
          }
        }
      }

      cleanupDragSession();
    };

    const handleWindowPointerCancel = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;
      cleanupDragSession();
    };

    window.addEventListener("pointermove", handleWindowPointerMove, { passive: false });
    window.addEventListener("pointerup", handleWindowPointerUp);
    window.addEventListener("pointercancel", handleWindowPointerCancel);

    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", handleWindowPointerUp);
      window.removeEventListener("pointercancel", handleWindowPointerCancel);
      stopAutoScroll();
    };
  }, [cleanupDragSession, computeDropSlotIndex, onReorder, startAutoScrollLoop, stopAutoScroll]);

  const handlePillPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    entry: ChapterEntry,
    index: number
  ) => {
    if (!canReorder) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    const container = scrollContainerRef.current;
    const holdTimer =
      e.pointerType === "touch"
        ? window.setTimeout(() => {
            const s = dragSessionRef.current;
            if (s && s.pointerId === e.pointerId && !s.isDragging) {
              s.touchHoldReady = true;
              s.isDragging = true;
              setDraggingKey(s.key);
              startAutoScrollLoop();
            }
          }, TOUCH_HOLD_MS)
        : null;

    dragSessionRef.current = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      key: entry.key,
      label: entry.chapter,
      fromIndex: index,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: container ? container.scrollLeft : 0,
      lastClientX: e.clientX,
      isDragging: false,
      touchHoldReady: false,
      holdTimer,
    };
  };

  // Accessible keyboard reordering: Alt + ArrowLeft / Alt + ArrowRight
  const handlePillKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    entry: ChapterEntry,
    index: number
  ) => {
    if (!canReorder || !onReorder || !e.altKey) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;

    const delta = e.key === "ArrowLeft" ? -1 : 1;
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= chaptersWithCounts.length) return;

    e.preventDefault();
    const visibleKeys = chaptersWithCounts.map((en) => en.key);
    onReorder(index, targetIndex, visibleKeys);
    setLiveAnnouncement(
      `Chapitre « ${entry.chapter} » déplacé en position ${targetIndex + 1} sur ${chaptersWithCounts.length}.`
    );

    requestAnimationFrame(() => {
      const movedBtn = pillRefs.current.get(entry.key);
      movedBtn?.focus();
      movedBtn?.scrollIntoView({ behavior: shouldReduceMotion ? "auto" : "smooth", inline: "nearest", block: "nearest" });
    });
  };

  const handleResetClick = () => {
    if (!onResetOrder) return;
    onResetOrder();
    setLiveAnnouncement("Ordre par défaut des chapitres restauré.");
  };

  if (chaptersWithCounts.length === 0) {
    return null;
  }

  const draggingIndex = draggingKey
    ? chaptersWithCounts.findIndex((entry) => entry.key === draggingKey)
    : -1;

  return (
    <div className="mb-6">
      {/* Screen reader live region for reorder announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Discreet status & reset row shown ONLY when order has been customized */}
      {isCustomOrder && onResetOrder && (
        <div className="flex items-center justify-end mb-1.5">
          <button
            type="button"
            onClick={handleResetClick}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            title="Revenir à l'ordre initial des chapitres"
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span>Réinitialiser l'ordre</span>
          </button>
        </div>
      )}

      <div className="relative flex items-center border-b border-gray-100 dark:border-slate-800">
        {/* Flèche Verte Circulaire de Défilement Gauche + fondu de lisibilité */}
        {canScrollLeft && (
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 z-20 flex items-center pr-6 bg-gradient-to-r from-white via-white/90 to-transparent dark:from-slate-900 dark:via-slate-900/90">
            <button
              onClick={scrollLeft}
              type="button"
              aria-label="Chapitres précédents"
              title="Chapitres précédents"
              className="pointer-events-auto w-9 h-9 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-md flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        )}

        {/* Conteneur défilant des onglets réordonnables */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          role="tablist"
          aria-label="Chapitres du programme (glisser ou Alt + flèches pour réorganiser)"
          className={`flex items-center gap-2 overflow-x-auto px-1 py-2.5 pr-12 scrollbar-none w-full text-left select-none ${
            draggingKey ? "scroll-auto touch-none" : "scroll-smooth"
          }`}
        >
          {chaptersWithCounts.map((entry, index) => {
            const { chapter, count, key } = entry;
            const isActive = normalizeChapterOrderKey(activeChapter) === key;
            const isDragged = draggingKey === key;

            const showInsertBefore =
              draggingKey !== null &&
              dropInsertIndex === index &&
              draggingIndex !== index &&
              draggingIndex !== index - 1;

            const showInsertAfterLast =
              draggingKey !== null &&
              index === chaptersWithCounts.length - 1 &&
              dropInsertIndex === chaptersWithCounts.length &&
              draggingIndex !== chaptersWithCounts.length - 1;

            return (
              <React.Fragment key={key}>
                {showInsertBefore && (
                  <span
                    aria-hidden="true"
                    className="w-[3px] h-7 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.55)] shrink-0 pointer-events-none"
                  />
                )}

                <motion.div
                  layout={!isDragged && !shouldReduceMotion}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 520, damping: 38, mass: 0.7 }
                  }
                  className={`relative shrink-0 ${isDragged ? "z-30" : "z-0"}`}
                  style={
                    isDragged
                      ? {
                          transform: `translate3d(${dragOffsetX}px, 0, 0) scale(1.03)`,
                          touchAction: "none",
                        }
                      : undefined
                  }
                >
                  <button
                    ref={(el) => {
                      if (el) {
                        pillRefs.current.set(key, el);
                      } else {
                        pillRefs.current.delete(key);
                      }
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-grabbed={canReorder ? isDragged : undefined}
                    onPointerDown={(e) => handlePillPointerDown(e, entry, index)}
                    onKeyDown={(e) => handlePillKeyDown(e, entry, index)}
                    onClick={() => {
                      if (Date.now() < suppressClickUntilRef.current) return;
                      handleTabChange(chapter);
                    }}
                    title={
                      canReorder
                        ? `${chapter} — Glisser ou Alt + ←/→ pour réorganiser`
                        : chapter
                    }
                    className={`group px-3.5 py-2 text-sm font-semibold rounded-xl whitespace-nowrap transition-colors flex items-center gap-1.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      isDragged
                        ? "cursor-grabbing shadow-lg ring-2 ring-emerald-500/60 border border-emerald-500/60"
                        : canReorder
                        ? "cursor-pointer"
                        : "cursor-pointer"
                    } ${
                      isActive
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "bg-gray-100/80 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700"
                    }`}
                  >
                    {canReorder && (
                      <GripVertical
                        aria-hidden="true"
                        className={`w-3.5 h-3.5 shrink-0 -ml-1 transition-opacity ${
                          isDragged
                            ? "opacity-100"
                            : isActive
                            ? "opacity-75 group-hover:opacity-100"
                            : "opacity-35 group-hover:opacity-80 group-focus-visible:opacity-90"
                        }`}
                      />
                    )}
                    <span>{chapter}</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-bold tabular-nums ${
                        isActive
                          ? "bg-emerald-700 text-white"
                          : "bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-slate-200"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                </motion.div>

                {showInsertAfterLast && (
                  <span
                    aria-hidden="true"
                    className="w-[3px] h-7 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.55)] shrink-0 pointer-events-none"
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Bouton Indicateur Rouge de Défilement (>> ou >) */}
        {canScrollRight && (
          <button
            onClick={scrollRight}
            type="button"
            aria-label="Chapitres suivants"
            title="Faire défiler pour voir plus d'onglets"
            className="absolute right-0 top-1/2 -translate-y-1/2 z-20 w-9 h-9 bg-red-600 hover:bg-red-700 text-white font-black text-lg rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer animate-pulse"
          >
            ➔
          </button>
        )}
      </div>
    </div>
  );
};

export default ChapterReorderBar;
