import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import { ArrowLeft } from "lucide-react";

export interface ChapterTabsBarProps {
  availableChapters: string[];
  activeChapter: string;
  handleTabChange: (chapter: string) => void;
  itemsList?: any[];
  getChapterCount?: (chapter: string) => number;
}

interface ChapterEntry {
  chapter: string;
  count: number;
  key: string;
}

const EMPTY_ITEMS_LIST: any[] = [];

function normalizeChapterKey(raw: string): string {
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

export const ChapterTabsBar: React.FC<ChapterTabsBarProps> = ({
  availableChapters,
  activeChapter,
  handleTabChange,
  itemsList = EMPTY_ITEMS_LIST,
  getChapterCount,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState<boolean>(false);
  const [canScrollRight, setCanScrollRight] = useState<boolean>(false);

  const chaptersWithCounts = useMemo<ChapterEntry[]>(() => {
    const seen = new Set<string>();
    return availableChapters
      .map((chapter) => String(chapter || "").trim().replace(/\s+/g, " "))
      .filter((chapter) => {
        const key = normalizeChapterKey(chapter);
        if (!key || key === "ALL" || key === "fichiers" || key === "fichier") {
          return false;
        }
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((chapter) => {
        const key = normalizeChapterKey(chapter);
        const normalizedChapter = key === "rappels" ? "Rappels" : chapter;
        let count = 0;
        if (getChapterCount) {
          count = getChapterCount(normalizedChapter);
        } else {
          count = itemsList.filter((item: any) => {
            const ch = item.chapter || item.subject || item.module || item.chapterTitle || "Général";
            return normalizeChapterKey(String(ch)) === key;
          }).length;
        }
        return { chapter: normalizedChapter, count, key };
      })
      .filter((entry) => entry.count > 0);
  }, [availableChapters, getChapterCount, itemsList]);

  const updateScrollButtons = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 10);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = scrollContainerRef.current;
    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateScrollButtons);
      ro.observe(el);
    }
    window.addEventListener("resize", updateScrollButtons);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [chaptersWithCounts, updateScrollButtons]);

  const scrollLeft = () => {
    scrollContainerRef.current?.scrollBy({ left: -260, behavior: "smooth" });
  };

  const scrollRight = () => {
    scrollContainerRef.current?.scrollBy({ left: 260, behavior: "smooth" });
  };

  if (chaptersWithCounts.length === 0) {
    return null;
  }

  return (
    <div className="relative flex items-center border-b border-gray-100 dark:border-slate-800">
      {/* Flèche Verte Circulaire de Défilement Gauche */}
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

      {/* Conteneur défilant standard des onglets de chapitres */}
      <div
        ref={scrollContainerRef}
        onScroll={updateScrollButtons}
        role="tablist"
        aria-label="Chapitres du programme"
        className="flex items-center gap-2 overflow-x-auto px-1 py-2.5 pr-12 scrollbar-none w-full text-left scroll-smooth"
      >
        {chaptersWithCounts.map((entry) => {
          const { chapter, count, key } = entry;
          const isActive = normalizeChapterKey(activeChapter) === key;

          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleTabChange(chapter)}
              className={`px-3.5 py-2 text-sm font-semibold rounded-xl whitespace-nowrap transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                isActive
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-gray-100/80 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700"
              }`}
            >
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
          );
        })}
      </div>

      {/* Bouton Indicateur Rouge de Défilement Droite */}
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
  );
};

export default ChapterTabsBar;
