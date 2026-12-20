import React, { useRef, useState, useEffect, useCallback } from "react";
import { GripVertical, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

export interface DocumentReorderGridProps<T extends { id: string | number; title?: string }> {
  items: T[];
  onReorder: (fromIndex: number, toIndex: number) => void;
  isCustomOrder?: boolean;
  onResetOrder?: () => void;
  gridClassName?: string;
  renderItem: (item: NoInfer<T>, meta: { index: number; isDragging: boolean }) => React.ReactNode;
  getItemLabel?: (item: NoInfer<T>) => string;
}

const POINTER_ACTIVATION_PX = 8;
const TOUCH_HOLD_MS = 180;
const VIEWPORT_EDGE_PX = 72;
const VIEWPORT_AUTOSCROLL_MAX = 12;

export function DocumentReorderGrid<T extends { id: string | number; title?: string }>({
  items,
  onReorder,
  isCustomOrder = false,
  onResetOrder,
  gridClassName = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6",
  renderItem,
  getItemLabel,
}: DocumentReorderGridProps<T>) {
  const shouldReduceMotion = useReducedMotion();
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const handleRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [targetIndex, setTargetIndex] = useState<number | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");

  const itemsRef = useRef<T[]>(items);
  itemsRef.current = items;

  const dragSessionRef = useRef<{
    pointerId: number;
    pointerType: string;
    id: string;
    label: string;
    fromIndex: number;
    startX: number;
    startY: number;
    startScrollY: number;
    lastClientX: number;
    lastClientY: number;
    fromHandle: boolean;
    isDragging: boolean;
    touchHoldReady: boolean;
    holdTimer: number | null;
  } | null>(null);

  const targetIndexRef = useRef<number | null>(null);
  const suppressClickUntilRef = useRef<number>(0);
  const autoScrollRafRef = useRef<number | null>(null);

  const canReorder = items.length > 1;

  const resolveLabel = useCallback(
    (item: T): string => {
      if (getItemLabel) return getItemLabel(item);
      return String(item.title || "Document");
    },
    [getItemLabel]
  );

  // Hit-test pointer (clientX, clientY) against all card rects in the 2D grid
  const computeTargetGridIndex = useCallback(
    (clientX: number, clientY: number, fallbackIndex: number): number => {
      const currentItems = itemsRef.current;
      let directHitIndex: number | null = null;
      let closestIndex = fallbackIndex;
      let closestDistSq = Number.POSITIVE_INFINITY;

      for (let i = 0; i < currentItems.length; i++) {
        const el = cardRefs.current.get(String(currentItems[i].id));
        if (!el) continue;
        const rect = el.getBoundingClientRect();

        if (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          directHitIndex = i;
          break;
        }

        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const distSq = (clientX - cx) * (clientX - cx) + (clientY - cy) * (clientY - cy);
        if (distSq < closestDistSq) {
          closestDistSq = distSq;
          closestIndex = i;
        }
      }

      return directHitIndex !== null ? directHitIndex : closestIndex;
    },
    []
  );

  // Estimate current visual column count from rendered card tops for keyboard ArrowUp/ArrowDown
  const getVisualColumnsCount = useCallback((): number => {
    const currentItems = itemsRef.current;
    if (currentItems.length <= 1) return 1;
    const firstEl = cardRefs.current.get(String(currentItems[0].id));
    if (!firstEl) return 1;
    const firstTop = firstEl.getBoundingClientRect().top;
    let cols = 1;
    for (let i = 1; i < currentItems.length; i++) {
      const el = cardRefs.current.get(String(currentItems[i].id));
      if (!el) break;
      if (Math.abs(el.getBoundingClientRect().top - firstTop) < 24) {
        cols++;
      } else {
        break;
      }
    }
    return Math.max(1, cols);
  }, []);

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
  }, []);

  const startAutoScrollLoop = useCallback(() => {
    if (autoScrollRafRef.current !== null) return;

    const tick = () => {
      const session = dragSessionRef.current;
      if (!session || !session.isDragging) {
        autoScrollRafRef.current = null;
        return;
      }

      const y = session.lastClientY;
      const vh = window.innerHeight;
      let deltaY = 0;

      if (y < VIEWPORT_EDGE_PX) {
        const ratio = Math.min(1, (VIEWPORT_EDGE_PX - y) / VIEWPORT_EDGE_PX);
        deltaY = -Math.ceil(ratio * VIEWPORT_AUTOSCROLL_MAX);
      } else if (y > vh - VIEWPORT_EDGE_PX) {
        const ratio = Math.min(1, (y - (vh - VIEWPORT_EDGE_PX)) / VIEWPORT_EDGE_PX);
        deltaY = Math.ceil(ratio * VIEWPORT_AUTOSCROLL_MAX);
      }

      if (deltaY !== 0) {
        window.scrollBy(0, deltaY);
        const scrollDeltaY = window.scrollY - session.startScrollY;
        setDragOffset({
          x: session.lastClientX - session.startX,
          y: session.lastClientY - session.startY + scrollDeltaY,
        });

        const nextIdx = computeTargetGridIndex(
          session.lastClientX,
          session.lastClientY,
          session.fromIndex
        );
        if (targetIndexRef.current !== nextIdx) {
          targetIndexRef.current = nextIdx;
          setTargetIndex(nextIdx);
        }
      }

      autoScrollRafRef.current = requestAnimationFrame(tick);
    };

    autoScrollRafRef.current = requestAnimationFrame(tick);
  }, [computeTargetGridIndex]);

  const cleanupDragSession = useCallback(() => {
    const session = dragSessionRef.current;
    if (session?.holdTimer) {
      window.clearTimeout(session.holdTimer);
    }
    dragSessionRef.current = null;
    targetIndexRef.current = null;
    stopAutoScroll();
    setDraggingId(null);
    setDragOffset({ x: 0, y: 0 });
    setTargetIndex(null);
  }, [stopAutoScroll]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;
      session.lastClientX = e.clientX;
      session.lastClientY = e.clientY;

      if (!session.isDragging) {
        // On touch outside the dedicated handle: cancel drag if user scrolls naturally before hold completes
        if (
          session.pointerType === "touch" &&
          !session.fromHandle &&
          !session.touchHoldReady &&
          Math.abs(dy) > 10
        ) {
          cleanupDragSession();
          return;
        }

        const dist = Math.hypot(dx, dy);
        if (dist >= POINTER_ACTIVATION_PX) {
          session.isDragging = true;
          if (session.holdTimer) {
            window.clearTimeout(session.holdTimer);
            session.holdTimer = null;
          }
          setDraggingId(session.id);
          targetIndexRef.current = session.fromIndex;
          setTargetIndex(session.fromIndex);
          startAutoScrollLoop();
        } else {
          return;
        }
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      const scrollDeltaY = window.scrollY - session.startScrollY;
      setDragOffset({ x: dx, y: dy + scrollDeltaY });

      const nextIdx = computeTargetGridIndex(e.clientX, e.clientY, session.fromIndex);
      if (targetIndexRef.current !== nextIdx) {
        targetIndexRef.current = nextIdx;
        setTargetIndex(nextIdx);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      if (session.isDragging) {
        suppressClickUntilRef.current = Date.now() + 240;
        const dropIdx = targetIndexRef.current;
        const total = itemsRef.current.length;

        if (dropIdx !== null && dropIdx !== session.fromIndex) {
          onReorder(session.fromIndex, dropIdx);
          setLiveAnnouncement(
            `« ${session.label} » déplacé en position ${dropIdx + 1} sur ${total}.`
          );
        }
      }

      cleanupDragSession();
    };

    const handlePointerCancel = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;
      cleanupDragSession();
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: false });
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
      stopAutoScroll();
    };
  }, [cleanupDragSession, computeTargetGridIndex, onReorder, startAutoScrollLoop, stopAutoScroll]);

  const startPointerGesture = (
    e: React.PointerEvent,
    item: T,
    index: number,
    fromHandle: boolean
  ) => {
    if (!canReorder) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    // Never intercept clicks on card action buttons, links, or inputs
    if (!fromHandle) {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest("button, a, input, select, textarea, [role='button']")) {
        return;
      }
    }

    const idStr = String(item.id);
    const label = resolveLabel(item);

    const holdTimer =
      e.pointerType === "touch"
        ? window.setTimeout(() => {
            const s = dragSessionRef.current;
            if (s && s.pointerId === e.pointerId && !s.isDragging) {
              s.touchHoldReady = true;
              s.isDragging = true;
              setDraggingId(s.id);
              targetIndexRef.current = s.fromIndex;
              setTargetIndex(s.fromIndex);
              startAutoScrollLoop();
            }
          }, TOUCH_HOLD_MS)
        : null;

    dragSessionRef.current = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      id: idStr,
      label,
      fromIndex: index,
      startX: e.clientX,
      startY: e.clientY,
      startScrollY: window.scrollY,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
      fromHandle,
      isDragging: false,
      touchHoldReady: false,
      holdTimer,
    };
  };

  // Keyboard accessibility: Alt + ArrowUp / ArrowDown / ArrowLeft / ArrowRight on focused drag handle
  const handleGripKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    item: T,
    index: number
  ) => {
    if (!canReorder || !e.altKey) return;

    let delta = 0;
    if (e.key === "ArrowLeft") delta = -1;
    else if (e.key === "ArrowRight") delta = 1;
    else if (e.key === "ArrowUp") delta = -getVisualColumnsCount();
    else if (e.key === "ArrowDown") delta = getVisualColumnsCount();
    else return;

    const nextIdx = Math.max(0, Math.min(items.length - 1, index + delta));
    if (nextIdx === index) return;

    e.preventDefault();
    const idStr = String(item.id);
    const label = resolveLabel(item);
    onReorder(index, nextIdx);
    setLiveAnnouncement(`« ${label} » déplacé en position ${nextIdx + 1} sur ${items.length}.`);

    requestAnimationFrame(() => {
      const btn = handleRefs.current.get(idStr);
      btn?.focus();
      btn?.scrollIntoView({
        behavior: shouldReduceMotion ? "auto" : "smooth",
        block: "nearest",
      });
    });
  };

  const handleResetClick = () => {
    if (!onResetOrder) return;
    onResetOrder();
    setLiveAnnouncement("Ordre par défaut des cartes restauré.");
  };

  const draggingIndex = draggingId
    ? items.findIndex((item) => String(item.id) === draggingId)
    : -1;

  return (
    <div className="w-full">
      {/* Screen reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Discreet Reset Control shown ONLY when document order has been customized */}
      {isCustomOrder && onResetOrder && (
        <div className="flex items-center justify-end mb-2.5">
          <button
            type="button"
            onClick={handleResetClick}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            title="Restaurer l'ordre initial (FIFO) des cartes de ce chapitre"
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span>Réinitialiser l'ordre des cartes</span>
          </button>
        </div>
      )}

      {/* Reorderable Cards Grid */}
      <div
        className={`${gridClassName} ${draggingId ? "select-none" : ""}`}
        onClickCapture={(e) => {
          // Suppress accidental click right after releasing a drag gesture
          if (Date.now() < suppressClickUntilRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {items.map((item, index) => {
          const idStr = String(item.id);
          const isDragged = draggingId === idStr;
          const isDropTarget =
            draggingId !== null &&
            targetIndex === index &&
            draggingIndex !== index;

          return (
            <motion.div
              key={idStr}
              ref={(el) => {
                if (el) {
                  cardRefs.current.set(idStr, el);
                } else {
                  cardRefs.current.delete(idStr);
                }
              }}
              layout={!isDragged && !shouldReduceMotion}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.2, ease: "easeOut" }
              }
              onPointerDown={(e) => startPointerGesture(e, item, index, false)}
              className={`relative rounded-2xl h-full group/reorder ${
                isDragged
                  ? "z-30 shadow-xl ring-2 ring-emerald-500/50 cursor-grabbing"
                  : isDropTarget
                  ? "z-10"
                  : "z-0"
              }`}
              style={
                isDragged
                  ? {
                      transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) scale(1.02)`,
                      touchAction: "none",
                    }
                  : undefined
              }
            >
              {/* Dashed emerald target placeholder ring when hovering a destination slot */}
              {isDropTarget && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1 rounded-2xl border-2 border-dashed border-emerald-400 dark:border-emerald-500/70 bg-emerald-50/35 dark:bg-emerald-950/20 z-20 transition-opacity duration-150"
                />
              )}

              {/* Dedicated Discreet Drag Handle (top-right, zero overlap with badges or action buttons) */}
              {canReorder && (
                <button
                  ref={(el) => {
                    if (el) {
                      handleRefs.current.set(idStr, el);
                    } else {
                      handleRefs.current.delete(idStr);
                    }
                  }}
                  type="button"
                  data-drag-handle="true"
                  aria-label={`Réorganiser « ${resolveLabel(item)} » (glisser ou Alt + flèches)`}
                  aria-grabbed={isDragged}
                  title="Glisser ou Alt + flèches pour réorganiser"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startPointerGesture(e, item, index, true);
                  }}
                  onKeyDown={(e) => handleGripKeyDown(e, item, index)}
                  style={{ touchAction: "none" }}
                  className={`absolute top-2.5 right-2.5 z-20 w-7 h-7 rounded-lg flex items-center justify-center border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    isDragged
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-sm cursor-grabbing opacity-100"
                      : "bg-white/85 dark:bg-slate-800/85 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 border-slate-200/80 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-600 shadow-2xs backdrop-blur-xs cursor-grab opacity-70 sm:opacity-45 sm:group-hover/reorder:opacity-100 focus-visible:opacity-100"
                  }`}
                >
                  <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}

              {/* Original Card Content — completely untouched */}
              <div className="h-full [&>*]:h-full">
                {renderItem(item, { index, isDragging: isDragged })}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

export default DocumentReorderGrid;
