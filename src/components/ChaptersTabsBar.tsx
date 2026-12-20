import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ArrowLeft } from 'lucide-react';

export interface ChaptersTabsBarProps {
  availableChapters: string[];
  activeChapter: string;
  handleTabChange: (chapter: string) => void;
  itemsList?: any[];
  getChapterCount?: (chapter: string) => number;
}

const EMPTY_ITEMS_LIST: any[] = [];

export const ChaptersTabsBar: React.FC<ChaptersTabsBarProps> = ({
  availableChapters,
  activeChapter,
  handleTabChange,
  itemsList = EMPTY_ITEMS_LIST,
  getChapterCount,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState<boolean>(false);
  const [canScrollRight, setCanScrollRight] = useState<boolean>(false);

  // Fonction pour faire défiler vers la gauche au clic sur la flèche verte
  const scrollLeft = () => {
    scrollContainerRef.current?.scrollBy({ left: -260, behavior: 'smooth' });
  };

  // Fonction pour faire défiler vers la droite au clic sur la flèche rouge
  const scrollRight = () => {
    scrollContainerRef.current?.scrollBy({ left: 260, behavior: 'smooth' });
  };

  const checkScrollState = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const nextLeft = container.scrollLeft > 4;
    const nextRight = container.scrollLeft + container.clientWidth < container.scrollWidth - 4;
    setCanScrollLeft(prev => (prev === nextLeft ? prev : nextLeft));
    setCanScrollRight(prev => (prev === nextRight ? prev : nextRight));
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const container = e.currentTarget;
    const nextLeft = container.scrollLeft > 4;
    const nextRight = container.scrollLeft + container.clientWidth < container.scrollWidth - 4;
    setCanScrollLeft(prev => (prev === nextLeft ? prev : nextLeft));
    setCanScrollRight(prev => (prev === nextRight ? prev : nextRight));
  };

  const normalizeChapterKey = (val: string): string => {
    const norm = String(val || '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (norm === 'all' || norm === 'tous' || norm === 'tous les chapitres') {
      return 'ALL';
    }
    if (norm === 'rappel' || norm === 'rappels') {
      return 'rappels';
    }
    return norm;
  };

  const chaptersWithCounts = React.useMemo(() => {
    const seen = new Set<string>();
    return availableChapters
      .map((chapter) => String(chapter || '').trim().replace(/\s+/g, ' '))
      .filter((chapter) => {
        const key = normalizeChapterKey(chapter);
        if (!key || key === 'ALL' || key === 'fichiers' || key === 'fichier') {
          return false;
        }
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((chapter) => {
        const key = normalizeChapterKey(chapter);
        const normalizedChapter = key === 'rappels' ? 'Rappels' : chapter;
        let count = 0;
        if (getChapterCount) {
          count = getChapterCount(normalizedChapter);
        } else {
          count = itemsList.filter((item: any) => {
            const ch = item.chapter || item.subject || item.module || item.chapterTitle || 'Général';
            return normalizeChapterKey(String(ch)) === key;
          }).length;
        }
        return { chapter: normalizedChapter, count, key };
      })
      .filter((entry) => entry.count > 0);
  }, [availableChapters, getChapterCount, itemsList]);

  useEffect(() => {
    const activeKey = normalizeChapterKey(activeChapter);
    if (chaptersWithCounts.length > 0) {
      const activeStillVisible = chaptersWithCounts.some((entry) => entry.key === activeKey);
      if (!activeStillVisible) {
        handleTabChange(chaptersWithCounts[0].chapter);
      }
    } else if (activeKey !== 'ALL') {
      handleTabChange('ALL');
    }
  }, [activeChapter, chaptersWithCounts, handleTabChange]);

  useEffect(() => {
    checkScrollState();
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(checkScrollState);
    });
    if (scrollContainerRef.current) {
      observer.observe(scrollContainerRef.current);
    }

    // Petit délai pour mesurer le DOM après rendu
    const timer = setTimeout(checkScrollState, 150);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [chaptersWithCounts.length, itemsList.length, checkScrollState]);

  if (chaptersWithCounts.length === 0) {
    return null;
  }

  return (
    <div className="relative flex items-center mb-6 border-b border-gray-100">
      {/* Flèche Verte Circulaire de Défilement Gauche + fondu de lisibilité */}
      {canScrollLeft && (
        <div className="pointer-events-none absolute left-0 top-0 bottom-0 z-10 flex items-center pr-6 bg-gradient-to-r from-white via-white/90 to-transparent dark:from-slate-900 dark:via-slate-900/90">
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

      {/* Conteneur défilant des onglets */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex items-center gap-2 overflow-x-auto py-2 pr-12 scrollbar-none w-full scroll-smooth text-left"
      >
        {chaptersWithCounts.map(({ chapter, count, key }) => {
          const isActive = normalizeChapterKey(activeChapter) === key;

          return (
            <button
              key={key}
              onClick={() => handleTabChange(chapter)}
              className={`px-4 py-2 text-sm font-semibold rounded-xl whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-gray-100/80 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <span>{chapter}</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                  isActive ? 'bg-emerald-700 text-white' : 'bg-gray-200 text-gray-700'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bouton Indicateur Rouge de Défilement (>> ou >) */}
      {canScrollRight && (
        <button
          onClick={scrollRight}
          type="button"
          title="Faire défiler pour voir plus d'onglets"
          className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-9 h-9 bg-red-600 hover:bg-red-700 text-white font-black text-lg rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer animate-pulse"
        >
          ➔
        </button>
      )}
    </div>
  );
};

export default ChaptersTabsBar;
