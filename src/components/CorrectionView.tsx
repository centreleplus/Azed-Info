import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { 
  FileText, 
  Sparkles, 
  Play, 
  Video, 
  Terminal, 
  Copy, 
  Check, 
  ExternalLink, 
  BookOpen, 
  Filter, 
  X,
  Lock,
  CheckCircle,
  Image as ImageIcon
} from "lucide-react";
import { Language, translations } from "../lib/translations";
import usePagination from "../hooks/usePagination";
import PaginationControls from "./PaginationControls";
import ChapterTabsBar from "./student/ChapterTabsBar";
import { useSyncedChapterOrderConfig, resolveChapterOrderForContext, sortChaptersBySyncedOrder } from "../utils/chapterOrder";
import { extractYouTubeId, getYouTubeEmbedUrl } from "../lib/youtube";
import { getStudentSessionCache, clearStudentSessionCache, getFileAccessUrl, handleViewDocument, resolveSafePdfUrl, openOrDownloadPdfDocument, getStoredDocuments, getDeletedDocumentIds, mergeAndPersistDocuments, getGlobalDocuments, normalizeDocumentDTO, resolveDocumentMediaInfo, verifyDocumentIntegrity } from "../utils/documentAccess";
import { filterDocuments, compareFifoAscending, formatPeriodDisplayLabel, normalize, normalizeBadgeKey, BADGE_HIERARCHY_RANK } from "../utils/documentFilter";
import { getMediaType } from "../lib/buttonUtils";
import { getActiveUserSynced } from "./AuthContext";
import { extractCanonicalDocBadges, hasBadgeAccess } from "../utils/badgePolicy";
import { BADGE_COLORS } from "../constants/packages";
import ShimmerSkeleton from "./ui/ShimmerSkeleton";

export { filterDocuments, compareFifoAscending };
import { useRealtimeSync } from "../lib/useRealtimeSync";

interface CourseItem {
  id: string;
  title: string;
  duration: string;
  grade: string;
  levels?: string[];
  filiere?: string | string[];
  section?: string;
  stream?: string;
  module: string;
  isPremium: boolean;
  targetAudience?: string[];
  targetTiers?: any[];
  allowedTiers?: any[];
  badges?: string[];
  allowedBadges?: string[];
  target?: {
    gradeLevels?: string[];
    streams?: string[];
    userCategories?: string[];
  };
  videoUrl?: string;
  fileUrl?: string;
  fileData?: string;
  blobUrl?: string;
  attachmentName: string;
  contentType?: string;
  category?: string;
  submenu?: string;
  subMenu?: string;
  fileType?: string;
  textContent?: string;
  solutionCode?: string;
  trimestre?: string;
  trimester?: string;
}

interface CorrectionViewProps {
  isPremiumUser: boolean;
  userGrade: string;
  userSection?: string;
  selectedTrimestre: string; // "3eme trimestre" or "revision"
  userRole?: string;
  currentLanguage?: Language;
  onGoToShop?: () => void;
  currentUser?: any;
  userPlan?: string;
}

export default function CorrectionView({
  isPremiumUser,
  userGrade,
  userSection = "Tous",
  selectedTrimestre,
  userRole = "student",
  currentLanguage = "fr",
  onGoToShop,
  currentUser,
  userPlan
}: CorrectionViewProps) {
  const t = translations[currentLanguage];
  const isStudent = userRole === "student";
  const syncedUser = useMemo(() => getActiveUserSynced(), [currentUser, userGrade, userSection, userPlan]);
  const liveUser = currentUser || syncedUser;

  const userId = String(liveUser?.id || liveUser?._id || syncedUser?.id || "");
  const userBadge = String(
    userPlan ||
    syncedUser?.activeBadge ||
    syncedUser?.badge ||
    liveUser?.activeBadge ||
    liveUser?.badge ||
    liveUser?.subscriptionBadge ||
    liveUser?.subscriptionPlan ||
    liveUser?.forfait ||
    liveUser?.tierCategory ||
    (isPremiumUser ? "ESSENTIEL" : "FREEMIUM")
  );
  const primitiveGrade = String(userGrade || liveUser?.grade || liveUser?.level || syncedUser?.grade || syncedUser?.level || "");
  const cleanPropSection = userSection && userSection !== "Tous" ? userSection : "";
  const primitiveStream = String(cleanPropSection || liveUser?.stream || liveUser?.section || syncedUser?.section || syncedUser?.stream || userSection || "");
  const primitiveRole = String(userRole || liveUser?.role || syncedUser?.role || "student");

  // Mémorisation de effectiveUser uniquement sur des valeurs primitives (jamais l'objet user entier)
  const effectiveUser = useMemo(() => {
    return {
      id: userId,
      role: primitiveRole,
      grade: primitiveGrade,
      stream: primitiveStream,
      section: primitiveStream,
      badge: userBadge,
      activeBadge: userBadge,
      subscriptionPlan: userBadge,
      isPremium: isPremiumUser || normalizeBadgeKey(userBadge) !== "FREEMIUM",
      accountType: isPremiumUser || normalizeBadgeKey(userBadge) !== "FREEMIUM" ? "premium" : "freemium"
    };
  }, [userId, primitiveRole, primitiveGrade, primitiveStream, userBadge, isPremiumUser]);

  const sessionKey = `${userId}|${userBadge}|${primitiveGrade}|${primitiveStream}`;
  const sessionCache = getStudentSessionCache(sessionKey);

  const [allExercises, setAllExercises] = useState<CourseItem[]>(() => sessionCache.corrections || []);
  const [selectedModule, setSelectedModule] = useState<string>("all");
  const [loading, setLoading] = useState<boolean>(() => sessionCache.corrections === null);

  // Correction viewing states
  const [activePySolution, setActivePySolution] = useState<CourseItem | null>(null);
  const [localPyCode, setLocalPyCode] = useState<string>("");
  const [pyConsoleOutput, setPyConsoleOutput] = useState<string>("Prêt pour exécution...");
  const [isExecutingPy, setIsExecutingPy] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const [activeTxtSolution, setActiveTxtSolution] = useState<CourseItem | null>(null);
  const [activePdfDocument, setActivePdfDocument] = useState<CourseItem | null>(null);
  const [activeVideoSolution, setActiveVideoSolution] = useState<CourseItem | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(false);

  const [error, setError] = useState<string | null>(null);

  const activeControllerRef = useRef<AbortController | null>(null);
  const cachedExercisesRef = useRef<CourseItem[] | null>(sessionCache.corrections);

  // 1. Mémorisation de fetchCorrections (récupère toutes les corrections autorisées en une seule fois pour la session)
  const fetchCorrections = useCallback(async (checkMounted: () => boolean = () => true) => {
    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
    }
    const controller = new AbortController();
    activeControllerRef.current = controller;

    if (!cachedExercisesRef.current) {
      setLoading(true);
    }
    setError(null);

    // Timeout de secours 4 secondes max
    const timeoutId = setTimeout(() => {
      if (!controller.signal.aborted) {
        controller.abort();
        if (checkMounted()) {
          setLoading(false);
          if (!cachedExercisesRef.current) {
            const localFallback = getStoredDocuments().filter((doc: any) =>
              filterDocuments(doc, effectiveUser, { activeCategory: "Zone Correction" })
            ) as CourseItem[];
            setAllExercises(localFallback);
          }
        }
      }
    }, 4000);

    try {
      const [corrRes, adminDocsRes] = await Promise.allSettled([
        fetch(`/api/corrections`, {
          cache: "no-store",
          signal: controller.signal,
          headers: {
            "x-user-id": userId,
            "x-user-grade": primitiveGrade,
            "x-user-section": primitiveStream,
            "x-user-stream": primitiveStream,
            "x-user-role": primitiveRole,
            "x-user-badge": userBadge,
            "x-user-plan": userBadge
          }
        }).then((r) => (r.ok ? r.json() : [])),
        fetch(`/api/admin/documents`, { cache: "no-store", signal: controller.signal }).then((r) => (r.ok ? r.json() : []))
      ]);
      clearTimeout(timeoutId);

      const corrList =
        corrRes.status === "fulfilled" && Array.isArray(corrRes.value)
          ? corrRes.value
          : [];
      const adminList =
        adminDocsRes.status === "fulfilled"
          ? Array.isArray(adminDocsRes.value?.documents)
            ? adminDocsRes.value.documents
            : Array.isArray(adminDocsRes.value)
            ? adminDocsRes.value
            : []
          : [];
      const mergedRaw = mergeAndPersistDocuments([...adminList, ...corrList]);
      const deletedIds = getDeletedDocumentIds();

      if (checkMounted()) {
        const rawList = mergedRaw
          .filter((item: any) => item && item.id && !deletedIds.has(String(item.id)))
          .map((item: any) => {
            const normalized = normalizeDocumentDTO(item);
            const resolvedUrl = getFileAccessUrl(normalized);
            verifyDocumentIntegrity(normalized, "CorrectionView");
            return {
              ...normalized,
              videoUrl: resolvedUrl,
              fileUrl: resolvedUrl,
              supportUrl: resolvedUrl,
              fileData: "",
              blobUrl: ""
            };
          });
        const currentCache = getStudentSessionCache(`${userId}|${userBadge}|${primitiveGrade}|${primitiveStream}`);
        currentCache.corrections = rawList as CourseItem[];
        cachedExercisesRef.current = rawList as CourseItem[];
        setAllExercises(rawList as CourseItem[]);
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') return;
      console.error("Error loading corrections:", err);
      if (checkMounted()) {
        const localFallback = getStoredDocuments() as CourseItem[];
        if (localFallback.length > 0) {
          setAllExercises(localFallback);
        } else if (!cachedExercisesRef.current) {
          setError("Aucune correction disponible ou délai dépassé.");
          setAllExercises([]);
        } else {
          setAllExercises(cachedExercisesRef.current);
        }
      }
    } finally {
      clearTimeout(timeoutId);
      if (checkMounted()) {
        setLoading(false);
      }
    }
  }, [userBadge, primitiveGrade, primitiveStream, primitiveRole, userId]);

  const effectiveUserRef = useRef(effectiveUser);
  effectiveUserRef.current = effectiveUser;

  useRealtimeSync((msg) => {
    const rawType = String(msg?.type || "").toUpperCase();
    if (
      rawType === "DOCUMENT_CREATED" ||
      rawType === "DOCUMENT_UPDATED" ||
      rawType === "DOCUMENT_DELETED" ||
      rawType === "DOCUMENTS_REORDERED" ||
      rawType === "SYNC_NEW_DOCUMENT" ||
      rawType === "NEW_DOCUMENT_PUBLISHED" ||
      rawType === "DOCUMENT_UPDATED_GLOBAL" ||
      rawType === "COURSES_UPDATED" ||
      rawType === "USER_BADGE_UPDATED" ||
      rawType === "ENTITLEMENT_SYNC" ||
      rawType === "ACCOUNT_UPDATED" ||
      rawType === "USER_UPDATED" ||
      rawType === "ADMIN_STUDENT_LIST_UPDATED"
    ) {
      clearStudentSessionCache();
      cachedExercisesRef.current = null;
      fetchCorrections(() => true);
    }
  });

  useEffect(() => {
    let isMounted = true;
    fetchCorrections(() => isMounted);
    return () => {
      isMounted = false;
    };
  }, [fetchCorrections]);

  // 2. Chargement au montage et synchronisation en temps réel lors d'un ajout/modification/suppression de document
  useEffect(() => {
    let isMounted = true;
    let syncTimer: ReturnType<typeof setTimeout> | null = null;

    if (cachedExercisesRef.current !== null && cachedExercisesRef.current.length > 0) {
      setAllExercises(cachedExercisesRef.current);
      setLoading(false);
    }

    const scheduleFetch = () => {
      if (!isMounted) return;
      clearStudentSessionCache();
      cachedExercisesRef.current = null;
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        if (isMounted) fetchCorrections(() => isMounted);
      }, 150);
    };

    const handleDirectDocumentSync = (e: Event) => {
      if (!isMounted) return;
      const detail = (e as CustomEvent)?.detail;
      if (!detail) return;
      const action = detail.action;
      const targetId = String(detail.id || detail.document?.id || "").trim();

      if (action === "DELETE" && targetId) {
        setAllExercises((prev) => prev.filter((ex) => String(ex.id) !== targetId));
        setActivePdfDocument((prev) => (prev && String(prev.id) === targetId ? null : prev));
        setActivePySolution((prev) => (prev && String(prev.id) === targetId ? null : prev));
        setActiveTxtSolution((prev) => (prev && String(prev.id) === targetId ? null : prev));
        setActiveVideoSolution((prev) => (prev && String(prev.id) === targetId ? null : prev));
        scheduleFetch();
        return;
      }

      if ((action === "CREATE" || action === "UPDATE") && detail.document) {
        const doc = normalizeDocumentDTO(detail.document);
        const resolvedUrl = getFileAccessUrl(doc);
        const mappedDoc: CourseItem = {
          ...doc,
          id: String(doc.id),
          videoUrl: resolvedUrl,
          fileUrl: resolvedUrl,
          supportUrl: resolvedUrl,
          fileData: "",
          blobUrl: ""
        };
        const matchesCorrection = filterDocuments(mappedDoc, effectiveUserRef.current, {
          activeCategory: "Zone Correction"
        });
        setAllExercises((prev) => {
          const exists = prev.some((ex) => String(ex.id) === String(mappedDoc.id));
          if (exists) {
            return prev.map((ex) => (String(ex.id) === String(mappedDoc.id) ? { ...ex, ...mappedDoc } : ex));
          }
          return [mappedDoc, ...prev];
        });
        setActivePdfDocument((prev) =>
          prev && String(prev.id) === String(mappedDoc.id)
            ? matchesCorrection
              ? { ...prev, ...mappedDoc }
              : null
            : prev
        );
        scheduleFetch();
      }
    };

    const handleRealtimeEvent = (e: Event) => {
      const msg = (e as CustomEvent)?.detail;
      if (!msg || typeof msg !== "object") return;
      const t = String(msg.type || "").toUpperCase();
      if (
        t.includes("DOC") ||
        t.includes("COURSE") ||
        t === "SYNC_NEW_DOCUMENT" ||
        t === "NEW_DOCUMENT_PUBLISHED" ||
        t === "USER_BADGE_UPDATED" ||
        t === "ENTITLEMENT_SYNC" ||
        t === "ACCOUNT_UPDATED" ||
        t === "USER_UPDATED"
      ) {
        scheduleFetch();
      }
    };

    window.addEventListener("zed-document-sync", handleDirectDocumentSync);
    window.addEventListener("zed-documents-updated", scheduleFetch);
    window.addEventListener("document-updated", scheduleFetch);
    window.addEventListener("documents-updated", scheduleFetch);
    window.addEventListener("admin-document-created", scheduleFetch);
    window.addEventListener("admin-content-updated", scheduleFetch);
    window.addEventListener("user-badge-updated", scheduleFetch);
    window.addEventListener("zed_badge_updated", scheduleFetch);
    window.addEventListener("zed_badge_sync_event", scheduleFetch);
    window.addEventListener("zed_user_data_synced", scheduleFetch);
    window.addEventListener("realtime-event", handleRealtimeEvent);

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("azed_docs_sync");
      bc.onmessage = () => scheduleFetch();
    } catch (e) {}

    return () => {
      isMounted = false;
      if (syncTimer) clearTimeout(syncTimer);
      window.removeEventListener("zed-document-sync", handleDirectDocumentSync);
      window.removeEventListener("zed-documents-updated", scheduleFetch);
      window.removeEventListener("document-updated", scheduleFetch);
      window.removeEventListener("documents-updated", scheduleFetch);
      window.removeEventListener("admin-document-created", scheduleFetch);
      window.removeEventListener("admin-content-updated", scheduleFetch);
      window.removeEventListener("user-badge-updated", scheduleFetch);
      window.removeEventListener("zed_badge_updated", scheduleFetch);
      window.removeEventListener("zed_badge_sync_event", scheduleFetch);
      window.removeEventListener("zed_user_data_synced", scheduleFetch);
      window.removeEventListener("realtime-event", handleRealtimeEvent);
      if (bc) {
        try { bc.close(); } catch (e) {}
      }
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exercises = useMemo(() => {
    const isRevision = selectedTrimestre === "revision";
    return allExercises
      .filter((doc: any) =>
        filterDocuments(doc, effectiveUser, {
          selectedTrimestre,
          page: isRevision ? "revision" : "corrections",
          activeCategory: "corrections"
        })
      )
      .sort(compareFifoAscending);
  }, [allExercises, effectiveUser, selectedTrimestre]);

  const matchesExerciseModule = useCallback((ex: any, mod: string): boolean => {
    if (mod === "all" || mod === "ALL") return true;
    const normMod = normalize(mod);
    const exMod = normalize((ex.module || "Général").trim());
    if (normMod === "rappels" || normMod === "rappel") {
      return exMod === "rappels" || exMod === "rappel" || exMod.includes("rappel");
    }
    return exMod === normMod;
  }, []);

  // Extract unique modules (Séries / Chapitres) for filtering, excluding redundant "Fichiers"
  const uniqueModules = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of exercises) {
      const raw = (item.module || "Général").trim().replace(/\s+/g, " ");
      const norm = normalize(raw);
      if (!raw || norm === "fichiers" || norm === "fichier") continue;
      const key = norm === "rappel" || norm === "rappels" ? "rappels" : norm;
      const label = key === "rappels" ? "Rappels" : raw;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(label);
      }
    }
    return list;
  }, [exercises]);

  const defaultCorrectionChapters = useMemo(() => ["ALL", ...uniqueModules], [uniqueModules]);
  const { config: chapterOrderConfig } = useSyncedChapterOrderConfig();

  const orderedCorrectionChapters = useMemo(() => {
    const resolvedKeys = resolveChapterOrderForContext(chapterOrderConfig, {
      grade: primitiveGrade,
      category: selectedTrimestre === "revision" ? "revision" : "correction",
      period: selectedTrimestre || "*",
    });
    return sortChaptersBySyncedOrder(defaultCorrectionChapters, resolvedKeys);
  }, [defaultCorrectionChapters, chapterOrderConfig, primitiveGrade, selectedTrimestre]);

  // Filter exercises by selected module
  const filteredExercises = useMemo(() => {
    if (selectedModule === "all" || selectedModule === "ALL") {
      return [...exercises].sort(compareFifoAscending);
    }
    return exercises
      .filter((ex) => matchesExerciseModule(ex, selectedModule))
      .sort(compareFifoAscending);
  }, [exercises, selectedModule, matchesExerciseModule]);

  const {
    paginatedData: paginatedExercises,
    currentPage: exerciseCurrentPage,
    totalPages: exerciseTotalPages,
    totalItems: exerciseTotalItems,
    startIndex: exerciseStartIndex,
    endIndex: exerciseEndIndex,
    itemsPerPage: exerciseItemsPerPage,
    goToPage: exerciseGoToPage,
    setItemsPerPage: setExerciseItemsPerPage,
  } = usePagination({ data: filteredExercises, initialItemsPerPage: 50 });

  const handleExecutePy = async () => {
    setIsExecutingPy(true);
    setPyConsoleOutput("Exécution du script Python de correction sur le serveur sécurisé...");
    try {
      const response = await fetch("/api/piston/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: localPyCode })
      });
      const data = await response.json();
      const stdout = data.run?.stdout || "";
      const stderr = data.run?.stderr || "";
      
      if (stderr) {
        setPyConsoleOutput(`[ERREUR EXÉCUTION]\n${stderr}`);
      } else {
        setPyConsoleOutput(stdout || "[Exécution terminée avec succès - Aucune sortie standard]");
      }
    } catch (err) {
      setPyConsoleOutput("Erreur de communication avec le compilateur sécurisé.");
    } finally {
      setIsExecutingPy(false);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDownloadAttachment = (filename: string) => {
    alert(`📥 Téléchargement sécurisé de la correction PDF :\n${filename}\n(Certifié conforme et corrigé par Professeur Nabil Chaouch)`);
  };

  return (
    <div className="space-y-6 bg-white text-[#1F2937] text-left">
      {/* UNIFIED STUDENT HEADER BANNER */}
      <div className="w-full bg-white border border-slate-200/80 rounded-2xl p-5 mb-6 flex items-center justify-between shadow-sm text-left">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0">
            <CheckCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              Visualisation des Corrections : <span className="text-emerald-600 font-extrabold">{formatPeriodDisplayLabel(selectedTrimestre)}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Corrections détaillées, codes sources Python et replays pour votre niveau académique.
            </p>
          </div>
        </div>
        {/* Badge statut compact à droite */}
        <div className="hidden sm:flex items-center">
          <span className="bg-emerald-600 text-white text-[11px] font-extrabold uppercase tracking-wider px-3 py-1.5 rounded-full">
            {exercises.length} CORRECTIONS TROUVÉES
          </span>
        </div>
      </div>

      {/* Chapter/Série Filtering Tabs */}
      <ChapterTabsBar
        availableChapters={orderedCorrectionChapters}
        activeChapter={selectedModule === "all" ? "ALL" : selectedModule}
        handleTabChange={(mod) => {
          setSelectedModule(mod === "ALL" ? "all" : mod);
          exerciseGoToPage(1);
        }}
        getChapterCount={(chapter) =>
          chapter === "ALL" || chapter === "all"
            ? exercises.length
            : exercises.filter((ex) => matchesExerciseModule(ex, chapter)).length
        }
      />

      {/* Loading state or listing */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 w-full py-2">
          <ShimmerSkeleton count={6} variant="card" />
        </div>
      ) : error ? (
        <div className="text-center p-12 border border-dashed border-rose-200 rounded-3xl bg-rose-50/50 space-y-3">
          <p className="text-xs font-bold text-rose-600">{error}</p>
          <button onClick={() => fetchCorrections(() => true)} className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700 transition">Réessayer</button>
        </div>
      ) : filteredExercises.length === 0 ? (
        <div className="text-center p-12 border border-dashed border-gray-200 rounded-3xl bg-slate-50/50 space-y-3">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-blue-50 text-[#2563EB]">
            <BookOpen size={20} />
          </div>
          <h4 className="text-xs font-bold text-gray-800">Aucun document disponible pour votre filière et ce trimestre</h4>
          <p className="text-[11px] text-gray-400 max-w-sm mx-auto leading-relaxed">
            Aucune correction disponible pour vos critères académiques (niveau, filière, badge et trimestre sélectionnés).
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginatedExercises.map((exercise) => {
            const docBadges = extractCanonicalDocBadges(exercise);
            const isLocked = isStudent && (Boolean((exercise as any).isLocked) || !hasBadgeAccess(userBadge, docBadges));
            return (
              <div
                key={exercise.id}
                className="correction-card student-card-bg border border-[#E5E7EB] rounded-2xl overflow-hidden hover:border-[#2563EB]/40 hover:shadow-md transition-all duration-300 relative"
                style={{
                  backgroundImage: "url('/hexagon-pattern.jpg')",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat"
                }}
              >
                <div className="p-5 bg-white/30 backdrop-blur-[1px] dark:bg-slate-900/40 h-full flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex justify-between items-center text-[10px] text-gray-500 mb-1 font-semibold">
                      <span className="uppercase text-[#2563EB] bg-blue-100/90 font-bold px-2 py-0.5 rounded">
                        {exercise.module || "Série"}
                      </span>
                    </div>

                    <h3
                      title={exercise.title}
                      className="font-bold text-gray-900 dark:text-white text-xs mt-2 line-clamp-2 leading-tight min-h-[2rem]"
                    >
                      {exercise.title}
                    </h3>

                    <div className="pt-2 flex flex-wrap gap-1.5 min-h-[24px]">
                      {docBadges.map((b) => (
                        <span
                          key={b}
                          className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded ${
                            BADGE_COLORS[b] || "bg-slate-100 text-slate-700 border border-slate-200"
                          }`}
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    {isLocked ? (
                      <div className="flex items-center gap-1 text-rose-600 text-[10px] font-bold">
                        <Lock size={12} />
                        <span>Accès {docBadges.join(" / ")} requis</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-emerald-600 text-[10px] font-bold">
                        <Sparkles size={12} />
                        <span>Disponible</span>
                      </div>
                    )}

                    {isLocked ? (
                      <button
                        onClick={onGoToShop}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                      >
                        <Lock size={11} />
                        <span>Débloquer</span>
                      </button>
                    ) : (() => {
                      const mediaInfo = resolveDocumentMediaInfo(exercise);
                      const resolvedUrl = getFileAccessUrl(exercise);
                      const ext = mediaInfo.extension || "pdf";

                      // 1. Détection Vidéo Prioritaire (YouTube link/ID, .mp4, .webm)
                      if (mediaInfo.isVideo) {
                        return (
                          <button
                            onClick={() => {
                              setActiveVideoSolution({ ...exercise, videoUrl: resolvedUrl, fileUrl: resolvedUrl });
                              setIsVideoPlaying(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-xl transition-all shadow-xs cursor-pointer"
                          >
                            <Video size={13} />
                            <span>Vidéo corrigée</span>
                          </button>
                        );
                      }

                      // 2. Détection Code / Python (.py)
                      if (mediaInfo.isPython) {
                        return (
                          <button
                            onClick={() => {
                              const detail = {
                                ...exercise,
                                id: exercise.id,
                                title: exercise.title,
                                module: exercise.module || "Série",
                                category: exercise.category || "Correction",
                                filename: exercise.attachmentName || mediaInfo.fileName || "correction.py",
                                fileType: "py",
                                fileFormat: "PY",
                                extension: "py",
                                mimeType: mediaInfo.mimeType,
                                fileUrl: resolvedUrl,
                                videoUrl: resolvedUrl,
                                textContent: exercise.solutionCode || exercise.textContent,
                                solutionCode: exercise.solutionCode || exercise.textContent,
                                isPremium: exercise.isPremium
                              };
                              window.dispatchEvent(new CustomEvent("open-document-viewer", { detail }));
                              window.location.hash = `#/student/viewer/${exercise.id}`;
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white font-bold text-[11px] rounded-xl transition-all shadow-xs cursor-pointer"
                          >
                            <Terminal size={12} />
                            <span>Exécuter (.py)</span>
                          </button>
                        );
                      }

                      // 3. Détection Image (.png, .jpg, .jpeg, .webp)
                      if (mediaInfo.isImage) {
                        return (
                          <button
                            onClick={() => {
                              const detail = {
                                ...exercise,
                                id: exercise.id,
                                title: exercise.title,
                                module: exercise.module || "Série",
                                category: exercise.category || "Correction",
                                filename: exercise.attachmentName || mediaInfo.fileName || `correction.${ext}`,
                                fileType: ext,
                                fileFormat: mediaInfo.fileFormat,
                                extension: ext,
                                mimeType: mediaInfo.mimeType,
                                fileUrl: resolvedUrl,
                                videoUrl: resolvedUrl,
                                isPremium: exercise.isPremium
                              };
                              window.dispatchEvent(new CustomEvent("open-document-viewer", { detail }));
                              window.location.hash = `#/student/viewer/${exercise.id}`;
                            }}
                            className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <ImageIcon size={11} />
                            <span>Afficher (.{ext})</span>
                          </button>
                        );
                      }

                      // 4. Détection Texte (.txt)
                      if (mediaInfo.isText) {
                        return (
                          <button
                            onClick={() => {
                              const detail = {
                                ...exercise,
                                id: exercise.id,
                                title: exercise.title,
                                module: exercise.module || "Série",
                                category: exercise.category || "Correction",
                                filename: exercise.attachmentName || mediaInfo.fileName || "correction.txt",
                                fileType: ext,
                                fileFormat: mediaInfo.fileFormat,
                                extension: ext,
                                mimeType: mediaInfo.mimeType,
                                fileUrl: resolvedUrl,
                                videoUrl: resolvedUrl,
                                textContent: exercise.textContent || exercise.solutionCode,
                                solutionCode: exercise.solutionCode || exercise.textContent,
                                isPremium: exercise.isPremium
                              };
                              window.dispatchEvent(new CustomEvent("open-document-viewer", { detail }));
                              window.location.hash = `#/student/viewer/${exercise.id}`;
                            }}
                            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <FileText size={11} />
                            <span>Lire (.{ext})</span>
                          </button>
                        );
                      }

                      // 5. Par défaut : PDF / Document
                      return (
                        <a
                          href={resolvedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => handleViewDocument(exercise, e)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                        >
                          <FileText size={11} />
                          <span>Consulter</span>
                        </a>
                      );
                    })()}
                  </div>
                </div>
              </div>
            );
          })}
          </div>

        <PaginationControls
          currentPage={exerciseCurrentPage}
          totalPages={exerciseTotalPages}
          totalItems={exerciseTotalItems}
          startIndex={exerciseStartIndex}
          endIndex={exerciseEndIndex}
          itemsPerPage={exerciseItemsPerPage}
          onPageChange={exerciseGoToPage}
          onItemsPerPageChange={setExerciseItemsPerPage}
          pageSizeOptions={[6, 12, 24, 48]}
        />
      </>
      )}

      {/* Instructions panel */}
      <div className="p-4 rounded-xl border border-emerald-100 bg-emerald-50/40 text-xs text-emerald-800 flex gap-2.5 w-full leading-relaxed font-medium">
        <Sparkles size={16} className="text-emerald-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Conseil de l'Espace A-Zed Info :</span>
          <p className="text-[11px] text-emerald-700 mt-0.5">
            Comparez attentivement votre proposition de solution avec la correction partagée par l'administration. Pour les exercices sur Python, utilisez le terminal d'exécution interactif en ligne pour simuler différents cas de tests.
          </p>
        </div>
      </div>

      {/* MODAL PYTHON RESOLUTION */}
      {activePySolution && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="p-5 bg-violet-50 border-b border-violet-100 flex justify-between items-center text-left">
              <div>
                <span className="text-[9px] bg-violet-200 text-violet-800 font-extrabold uppercase px-2 py-0.5 rounded tracking-wider">
                  🐍 SCRIPT PYTHON DE CORRECTION
                </span>
                <h3 className="text-[#0F1E36] font-bold text-xs mt-1">
                  {activePySolution.title}
                </h3>
              </div>
              <button
                onClick={() => setActivePySolution(null)}
                className="text-gray-400 hover:text-gray-600 font-bold bg-white p-1 rounded-full border border-gray-200 cursor-pointer text-xs"
              >
                ✕
              </button>
            </div>

            {/* Code Content */}
            <div className="p-5 space-y-4 flex-1 overflow-y-auto">
              <div className="text-[11px] text-gray-500 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-150">
                <p><strong>Chapitre/Série :</strong> {activePySolution.module}</p>
                <p className="mt-0.5">Modifiez ou lancez directement l'exécution sécurisée du script Python ci-dessous pour valider la correction.</p>
              </div>

              {/* Code Editor */}
              <div className="space-y-1">
                <div className="flex justify-between items-center bg-gray-900 text-gray-400 px-4 py-2 rounded-t-xl text-[10px] font-mono">
                  <span>correction.py</span>
                  <button
                    onClick={() => handleCopyCode(localPyCode)}
                    className="hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    {copiedCode ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                    <span>{copiedCode ? "Copié !" : "Copier le Code"}</span>
                  </button>
                </div>
                <textarea
                  value={localPyCode}
                  onChange={(e) => setLocalPyCode(e.target.value)}
                  className="w-full h-44 p-4 font-mono text-[11px] bg-gray-950 text-white border-x border-b border-gray-800 rounded-b-xl focus:outline-hidden leading-relaxed resize-none"
                  spellCheck="false"
                />
              </div>

              {/* Console Output */}
              <div className="rounded-xl overflow-hidden border border-slate-200">
                <div className="bg-[#0F1E36] px-4 py-1.5 text-[9px] font-mono text-gray-300 border-b border-gray-800 flex justify-between">
                  <span>Console / Sortie de test</span>
                  {isExecutingPy && <span className="text-violet-400 flex items-center gap-1 animate-pulse">⚙ Compilation...</span>}
                </div>
                <pre className="bg-slate-950 text-emerald-400 p-4 font-mono text-[10px] h-24 overflow-y-auto leading-normal whitespace-pre-wrap text-left">
                  {pyConsoleOutput}
                </pre>
              </div>
            </div>

            {/* Modal actions */}
            <div className="p-4 border-t border-gray-150 bg-slate-50 flex justify-between items-center">
              <a
                href="https://www.programiz.com/python-programming/online-compiler/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-violet-700 hover:text-violet-800 flex items-center gap-1 cursor-pointer"
              >
                <ExternalLink size={13} />
                <span>Ouvrir sur un compilateur externe</span>
              </a>

              <div className="flex gap-2">
                <button
                  onClick={() => setActivePySolution(null)}
                  className="px-4 py-2 border border-gray-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-gray-500 cursor-pointer"
                >
                  Fermer
                </button>
                <button
                  onClick={handleExecutePy}
                  disabled={isExecutingPy}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition-all disabled:opacity-50"
                >
                  <Play size={13} />
                  <span>Exécuter le script</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TEXT RECONSTRUCTION */}
      {activeTxtSolution && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="p-5 bg-blue-50 border-b border-blue-100 flex justify-between items-center text-left">
              <div>
                <span className="text-[9px] bg-blue-200 text-blue-800 font-extrabold uppercase px-2 py-0.5 rounded tracking-wider">
                  📝 EXPLICATIONS & SOLUTION DÉTAILLÉE
                </span>
                <h3 className="text-[#0F1E36] font-bold text-xs mt-1">
                  {activeTxtSolution.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveTxtSolution(null)}
                className="text-gray-400 hover:text-gray-600 font-bold bg-white p-1 rounded-full border border-gray-200 cursor-pointer text-xs"
              >
                ✕
              </button>
            </div>

            {/* Text details */}
            <div className="p-5 flex-1 overflow-y-auto text-left space-y-4">
              <div className="text-[11px] text-gray-500 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-150">
                <p><strong>Série/Chapitre :</strong> {activeTxtSolution.module}</p>
              </div>

              <div className="bg-slate-950 text-slate-100 p-4 rounded-xl font-mono text-[11px] leading-relaxed whitespace-pre-wrap min-h-[150px] max-h-[300px] overflow-y-auto border border-slate-800">
                {activeTxtSolution.textContent || "Aucune explication textuelle disponible."}
              </div>
            </div>

            {/* Actions */}
            <div className="p-4 border-t border-gray-150 bg-slate-50 flex justify-end gap-2">
              <button
                onClick={() => setActiveTxtSolution(null)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Compris, merci
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL VIDEO PLAYER */}
      {activeVideoSolution && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl p-6 space-y-4">
            <div className="flex justify-between items-start gap-4 border-b border-gray-200 pb-3 text-left">
              <div>
                <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
                  🎥 Correction Vidéo Interactive
                </span>
                <h3 className="text-[#0F1E36] font-bold text-xs mt-1">{activeVideoSolution.title}</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">Série/Chapitre : {activeVideoSolution.module}</p>
              </div>
              <button
                onClick={() => {
                  setActiveVideoSolution(null);
                  setIsVideoPlaying(false);
                }}
                className="p-1.5 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
              >
                <X size={16} className="text-gray-400" />
              </button>
            </div>

            {(() => {
              const videoSrc = getFileAccessUrl(activeVideoSolution) || activeVideoSolution.videoUrl || activeVideoSolution.fileUrl || "";
              const ytId = extractYouTubeId(videoSrc);
              const ytEmbed = ytId ? getYouTubeEmbedUrl(videoSrc) : null;
              return (
                <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-200 bg-black">
                  {ytEmbed ? (
                    <iframe
                      src={ytEmbed}
                      title={activeVideoSolution.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : videoSrc ? (
                    <video
                      src={videoSrc}
                      controls
                      playsInline
                      preload="metadata"
                      controlsList="nodownload"
                      className="w-full h-full object-contain bg-black"
                    >
                      Votre navigateur ne supporte pas la lecture de cette vidéo.
                    </video>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs font-semibold">
                      Source vidéo indisponible
                    </div>
                  )}
                  <div className="absolute top-3 left-3 text-[9px] bg-black/70 text-gray-300 p-1 rounded font-mono select-none pointer-events-none tracking-wide">
                    🔒 PROPRIÉTÉ A-ZED INFO - REPRODUCTION ET ENREGISTREMENT INTERDITS
                  </div>
                </div>
              );
            })()}

            <div className="pt-3 border-t border-gray-150 flex justify-end gap-2">
              <button
                onClick={() => {
                  setActiveVideoSolution(null);
                  setIsVideoPlaying(false);
                }}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                Fermer
              </button>
              {activeVideoSolution.attachmentName && activeVideoSolution.attachmentName.toLowerCase().endsWith(".pdf") && (
                <a
                  href={`/api/courses/pdf/${activeVideoSolution.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setActiveVideoSolution(null);
                    setIsVideoPlaying(false);
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <FileText size={13} />
                  <span>Ouvrir Support PDF</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
