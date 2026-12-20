import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Language, translations } from "../lib/translations";
import { 
  FileText, 
  Download, 
  Sparkles, 
  CheckCircle, 
  BookOpen, 
  Code, 
  Clock, 
  ChevronRight,
  Info,
  ShieldCheck,
  X,
  Lock,
  ExternalLink
} from "lucide-react";
import ResourceCard from "./ResourceCard";
import DocumentViewerModal from "./DocumentViewerModal";
import { ExerciseItem } from "./ExerciceDetailModal";
import usePagination from "../hooks/usePagination";
import PaginationControls from "./PaginationControls";
import ChapterReorderBar from "./student/ChapterReorderBar";
import DocumentReorderGrid from "./student/DocumentReorderGrid";
import { useChapterOrder, applyChapterOrder } from "../hooks/useChapterOrder";
import { useDocumentOrder } from "../hooks/useDocumentOrder";
import { getStudentSessionCache, clearStudentSessionCache, getFileAccessUrl, handleViewDocument, resolveSafePdfUrl, openOrDownloadPdfDocument, getStoredDocuments, getDeletedDocumentIds, mergeAndPersistDocuments, initializeGlobalDocuments, getGlobalDocuments, getGlobalCustomChapters } from "../utils/documentAccess";
import { filterDocuments, compareFifoAscending, normalize, normalizePeriodKey, formatPeriodDisplayLabel } from "../utils/documentFilter";
import { UserContext, getActiveUserSynced } from "./AuthContext";
import { useRealtimeSync } from "../lib/useRealtimeSync";
import ShimmerSkeleton from "./ui/ShimmerSkeleton";

export interface DevoirItem extends ExerciseItem {
  id: string;
  title: string;
  type?: "Devoir de Contrôle" | "Devoir de Synthèse" | "Exercices d'Application" | string;
  module?: string;
  chapter?: string;
  chapterTitle?: string;
  submenu?: string;
  subMenu?: string;
  trimester?: string;
  trimestre?: string;
  grade?: string;
  levels?: string[];
  filiere?: string | string[];
  stream?: string;
  section?: string;
  minBadge?: string;
  requiredBadge?: string;
  badges?: string[];
  allowedBadges?: string[];
  category?: string;
  contentType?: string;
  duration?: string;
  filename?: string;
  color?: string;
  description?: string;
  questionsCount?: number;
  volume?: string;
  fileType?: "pdf" | "py" | "mp4" | "txt" | string;
  fileUrl?: string;
  fileData?: string;
  blobUrl?: string;
  solutionCode?: string;
  textContent?: string;
  isPremium?: boolean;
  targetAudience?: string[];
  targetTiers?: any[];
  allowedTiers?: any[];
}

interface DevoirsViewProps {
  isPremiumUser: boolean;
  userGrade: string;
  userSection?: string;
  selectedTrimestre: string;
  userRole?: string;
  currentLanguage?: Language;
  onGoToShop?: () => void;
  currentUser?: any;
  userPlan?: string;
}

export default function DevoirsView({ 
  isPremiumUser, 
  userGrade, 
  userSection = "Tous",
  selectedTrimestre, 
  userRole = "student", 
  currentLanguage = "fr", 
  onGoToShop,
  currentUser,
  userPlan
}: DevoirsViewProps) {
  const t = translations[currentLanguage];
  const syncedUser = useMemo(() => getActiveUserSynced(), [currentUser, userGrade, userSection, userPlan]);
  const liveUser = currentUser || syncedUser;

  // Extract primitive user fields to prevent object-reference re-render loops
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

  const effectiveUser = useMemo(() => ({
    id: userId,
    role: primitiveRole,
    grade: primitiveGrade,
    stream: primitiveStream,
    section: primitiveStream,
    badge: userBadge,
    activeBadge: userBadge,
    subscriptionPlan: userBadge,
    accountType: isPremiumUser ? "premium" : "freemium"
  }), [userId, primitiveRole, primitiveGrade, primitiveStream, userBadge, isPremiumUser]);

  const sessionKey = `${userId}|${userBadge}|${primitiveGrade}|${primitiveStream}`;
  const sessionCache = getStudentSessionCache(sessionKey);

  const [downloadedCount, setDownloadedCount] = useState<number>(0);
  const [showDocModal, setShowDocModal] = useState<DevoirItem | null>(null);
  const [allDevoirs, setAllDevoirs] = useState<DevoirItem[]>(() => sessionCache.devoirs || []);
  const [loading, setLoading] = useState<boolean>(() => sessionCache.devoirs === null);
  const activeControllerRef = useRef<AbortController | null>(null);
  const cachedDevoirsRef = useRef<DevoirItem[] | null>(sessionCache.devoirs);

  // Memoized fetchDevoirs strictly executed once per active session (récupère tous les trimestres en une seule fois)
  const fetchDevoirs = useCallback(async (checkMounted: () => boolean = () => true) => {
    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
    }
    const controller = new AbortController();
    activeControllerRef.current = controller;

    if (!cachedDevoirsRef.current) {
      setLoading(true);
    }
    try {
      const headers: Record<string, string> = {
        "x-user-id": userId,
        "x-user-grade": primitiveGrade,
        "x-user-section": primitiveStream,
        "x-user-stream": primitiveStream,
        "x-user-role": primitiveRole,
        "x-user-badge": userBadge,
        "x-user-plan": userBadge
      };

      const [devoirsRes, coursesRes, adminDocsRes] = await Promise.allSettled([
        fetch(
          `/api/student/devoirs?category=${encodeURIComponent("Devoirs & Exercices")}`,
          { cache: "no-store", signal: controller.signal, headers }
        ).then((r) => (r.ok ? r.json() : [])),
        fetch(`/api/courses`, { cache: "no-store", signal: controller.signal, headers }).then((r) => (r.ok ? r.json() : [])),
        fetch(`/api/admin/documents`, { cache: "no-store", signal: controller.signal }).then((r) => (r.ok ? r.json() : []))
      ]);
      if (!checkMounted()) return;

      const dList = devoirsRes.status === "fulfilled" && Array.isArray(devoirsRes.value) ? devoirsRes.value : [];
      const cList = coursesRes.status === "fulfilled"
        ? (Array.isArray(coursesRes.value?.files) ? coursesRes.value.files : Array.isArray(coursesRes.value) ? coursesRes.value : [])
        : [];
      const aList = adminDocsRes.status === "fulfilled"
        ? (Array.isArray(adminDocsRes.value?.documents) ? adminDocsRes.value.documents : Array.isArray(adminDocsRes.value) ? adminDocsRes.value : [])
        : [];

      const mergedRaw = mergeAndPersistDocuments([...aList, ...cList, ...dList]);
      const deletedIds = getDeletedDocumentIds();

      const uploadedDevoirs = mergedRaw.filter((course: any) => {
        if (!course || !course.id || deletedIds.has(String(course.id))) return false;
        const ct = normalize(course.contentType || "");
        const cat = normalize(course.category || "");
        if (ct === "quiz" || cat.includes("quiz") || cat.includes("qcm")) return false;
        return true;
      });

      const mappedDevoirs: DevoirItem[] = uploadedDevoirs.map((course: any) => {
        const titleLower = (course.title || "").toLowerCase();
        let type: "Devoir de Contrôle" | "Devoir de Synthèse" | "Exercices d'Application" = "Exercices d'Application";
        let color = "amber";

        if (titleLower.includes("contrôle") || titleLower.includes("controle")) {
          type = "Devoir de Contrôle";
          color = "emerald";
        } else if (titleLower.includes("synthèse") || titleLower.includes("synthese")) {
          type = "Devoir de Synthèse";
          color = "indigo";
        }

        const resolvedModule = String(course.module || course.chapterTitle || course.chapter || "Fichiers").trim();

        return {
          ...course,
          id: course.id,
          title: course.title,
          type,
          module: resolvedModule,
          chapter: course.chapter || resolvedModule,
          chapterTitle: course.chapterTitle || resolvedModule,
          submenu: course.submenu || course.subMenu || course.trimestre || course.trimester || "1er Trimestre",
          trimester: course.trimester || course.trimestre || course.submenu || "1er Trimestre",
          trimestre: course.trimestre || course.trimester || course.submenu || "1er Trimestre",
          grade: course.grade,
          levels: course.levels,
          filiere: course.filiere || course.section || course.stream,
          stream: course.stream || course.section || course.filiere,
          section: course.section || course.stream || course.filiere,
          minBadge: course.minBadge || course.requiredBadge,
          requiredBadge: course.requiredBadge || course.minBadge,
          badges: course.badges || course.allowedBadges,
          allowedBadges: course.allowedBadges || course.badges,
          category: course.category || "Devoirs & Exercices",
          contentType: course.contentType,
          target: course.target,
          duration: course.duration || "",
          filename: course.attachmentName || course.fileName || "",
          color,
          description: course.textContent || "",
          volume: course.volume,
          fileType: course.fileType,
          fileUrl: getFileAccessUrl(course),
          fileData: "",
          blobUrl: "",
          solutionCode: course.solutionCode,
          textContent: course.textContent,
          isPremium: !!course.isPremium,
          targetAudience: course.targetAudience,
          targetTiers: course.targetTiers,
          allowedTiers: course.allowedTiers
        };
      });

      const currentCache = getStudentSessionCache(`${userId}|${userBadge}|${primitiveGrade}|${primitiveStream}`);
      currentCache.devoirs = mappedDevoirs;
      cachedDevoirsRef.current = mappedDevoirs;
      setAllDevoirs(mappedDevoirs);
    } catch (err: any) {
      if (err.name === "AbortError") return;
      if (checkMounted()) {
        const localFallback = getStoredDocuments() as DevoirItem[];
        if (localFallback.length > 0) {
          setAllDevoirs(localFallback);
        } else if (!cachedDevoirsRef.current) {
          setAllDevoirs([]);
        } else {
          setAllDevoirs(cachedDevoirsRef.current);
        }
      }
    } finally {
      if (checkMounted()) setLoading(false);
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
      rawType === "SYNC_NEW_DOCUMENT" ||
      rawType === "NEW_DOCUMENT_PUBLISHED" ||
      rawType === "DOCUMENT_UPDATED_GLOBAL" ||
      rawType === "COURSES_UPDATED"
    ) {
      clearStudentSessionCache();
      cachedDevoirsRef.current = null;
      fetchDevoirs(() => true);
    }
  });

  useEffect(() => {
    let isMounted = true;
    fetchDevoirs(() => isMounted);
    return () => {
      isMounted = false;
    };
  }, [fetchDevoirs]);

  // Chargement au montage et synchronisation en temps réel lors d'un ajout/modification/suppression de document
  useEffect(() => {
    let isMounted = true;
    let syncTimer: ReturnType<typeof setTimeout> | null = null;

    if (cachedDevoirsRef.current !== null && cachedDevoirsRef.current.length > 0) {
      setAllDevoirs(cachedDevoirsRef.current);
      setLoading(false);
    }

    const scheduleFetch = () => {
      if (!isMounted) return;
      clearStudentSessionCache();
      cachedDevoirsRef.current = null;
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        if (isMounted) fetchDevoirs(() => isMounted);
      }, 100);
    };

    const mapDocToDevoirItem = (course: any): DevoirItem => {
      const titleLower = (course.title || "").toLowerCase();
      let type: "Devoir de Contrôle" | "Devoir de Synthèse" | "Exercices d'Application" = "Exercices d'Application";
      let color = "amber";
      if (titleLower.includes("contrôle") || titleLower.includes("controle")) {
        type = "Devoir de Contrôle";
        color = "emerald";
      } else if (titleLower.includes("synthèse") || titleLower.includes("synthese")) {
        type = "Devoir de Synthèse";
        color = "indigo";
      }
      const resolvedModule = String(course.module || course.chapterTitle || course.chapter || "Fichiers").trim();
      const resolvedUrl = getFileAccessUrl(course);
      return {
        ...course,
        id: String(course.id),
        title: course.title,
        type,
        module: resolvedModule,
        chapter: course.chapter || resolvedModule,
        chapterTitle: course.chapterTitle || resolvedModule,
        submenu: course.submenu || course.subMenu || course.trimestre || course.trimester || "1er Trimestre",
        trimester: course.trimester || course.trimestre || course.submenu || "1er Trimestre",
        trimestre: course.trimestre || course.trimester || course.submenu || "1er Trimestre",
        grade: course.grade,
        levels: course.levels,
        filiere: course.filiere || course.section || course.stream,
        stream: course.stream || course.section || course.filiere,
        section: course.section || course.stream || course.filiere,
        minBadge: course.minBadge || course.requiredBadge,
        requiredBadge: course.requiredBadge || course.minBadge,
        badges: course.badges || course.allowedBadges,
        allowedBadges: course.allowedBadges || course.badges,
        category: course.category || "Devoirs & Exercices",
        contentType: course.contentType,
        target: course.target,
        duration: course.duration || "",
        filename: course.attachmentName || course.fileName || "",
        color,
        description: course.textContent || "",
        volume: course.volume,
        fileType: course.fileType,
        fileUrl: resolvedUrl,
        videoUrl: resolvedUrl,
        fileData: "",
        blobUrl: "",
        solutionCode: course.solutionCode,
        textContent: course.textContent,
        isPremium: !!course.isPremium,
        targetAudience: course.targetAudience,
        targetTiers: course.targetTiers,
        allowedTiers: course.allowedTiers
      };
    };

    const handleDirectDocumentSync = (e: Event) => {
      if (!isMounted) return;
      const detail = (e as CustomEvent)?.detail;
      if (!detail) return;
      const action = detail.action;
      const targetId = String(detail.id || detail.document?.id || "").trim();

      if (action === "DELETE" && targetId) {
        setAllDevoirs((prev) => prev.filter((d) => String(d.id) !== targetId));
        setShowDocModal((prev) => (prev && String(prev.id) === targetId ? null : prev));
        scheduleFetch();
        return;
      }

      if ((action === "CREATE" || action === "UPDATE") && detail.document) {
        const mapped = mapDocToDevoirItem(detail.document);
        const matchesStudentDevoir = filterDocuments(mapped, effectiveUserRef.current, {
          activeCategory: "all"
        });
        setAllDevoirs((prev) => {
          const exists = prev.some((d) => String(d.id) === String(mapped.id));
          if (exists) {
            return prev.map((d) => (String(d.id) === String(mapped.id) ? { ...d, ...mapped } : d));
          }
          return [mapped, ...prev];
        });
        setShowDocModal((prev) =>
          prev && String(prev.id) === String(mapped.id)
            ? matchesStudentDevoir
              ? { ...prev, ...mapped }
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
        t === "NEW_DOCUMENT_PUBLISHED"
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

  const filteredDevoirs = useMemo(() => {
    const isRevision = selectedTrimestre === "revision";
    return allDevoirs
      .filter((item) =>
        filterDocuments(item, effectiveUser, {
          selectedTrimestre,
          page: isRevision ? "revision" : "devoirs",
          activeCategory: "devoirs"
        })
      )
      .sort(compareFifoAscending);
  }, [allDevoirs, effectiveUser, selectedTrimestre]);

  // Filtres de chapitres interactifs (Tous les chapitres, Rappels + chapitres dynamiques)
  const [activeChapter, setActiveChapter] = useState<string>("ALL");

  const getItemChapterLabel = useCallback((item: DevoirItem): string => {
    const rawCh = String(item.module || item.chapterTitle || item.chapter || "").trim();
    const normCh = normalize(rawCh);
    const normTitle = normalize(item.title || "");
    const normSub = normalize(item.submenu || item.trimester || item.trimestre || "");
    const normCt = normalize(item.contentType || "");

    if (
      normCh === "rappels" ||
      normCh === "rappel" ||
      normCh.includes("rappel") ||
      normTitle.includes("rappel") ||
      normCt === "revision" ||
      normSub === "revision"
    ) {
      return "Rappels";
    }
    if (!rawCh || normCh === "general" || normCh === "fichiers" || normCh === "fichier") {
      return "";
    }
    return rawCh;
  }, []);

  const matchesDevoirChapter = useCallback(
    (item: DevoirItem, chapter: string): boolean => {
      if (chapter === "ALL" || chapter === "all") return true;
      const itemCh = getItemChapterLabel(item);
      const normChapter = normalize(chapter);
      const normItemCh = normalize(itemCh);
      const normRawModule = normalize(item.module || item.chapterTitle || item.chapter || "");

      if (normChapter === "rappels" || normChapter === "rappel") {
        return (
          normItemCh.includes("rappel") ||
          normRawModule.includes("rappel") ||
          normalize(item.title || "").includes("rappel") ||
          normalize(item.contentType || "") === "revision" ||
          normalize(item.submenu || item.trimester || "").includes("revision")
        );
      }
      return (Boolean(normItemCh) && normItemCh === normChapter) || (Boolean(normRawModule) && normRawModule === normChapter);
    },
    [getItemChapterLabel]
  );

  const availableChapters = useMemo(() => {
    const seenNormalized = new Set<string>(["rappels"]);
    const uniqueChapters: string[] = ["Rappels"];

    const addChapterIfUnique = (raw: string) => {
      const cleaned = String(raw || "").trim().replace(/\s+/g, " ");
      const normCh = normalize(cleaned);
      if (!cleaned || normCh === "general" || normCh === "fichiers" || normCh === "fichier") {
        return;
      }
      const canonicalKey = normCh === "rappel" || normCh === "rappels" || normCh.includes("rappel") ? "rappels" : normCh;
      if (!seenNormalized.has(canonicalKey)) {
        seenNormalized.add(canonicalKey);
        uniqueChapters.push(cleaned);
      }
    };

    for (const item of filteredDevoirs) {
      addChapterIfUnique(getItemChapterLabel(item));
      addChapterIfUnique(String(item.module || item.chapterTitle || item.chapter || ""));
    }
    const customChapters = getGlobalCustomChapters();
    for (const customCh of customChapters) {
      addChapterIfUnique(customCh);
    }
    return ["ALL", ...uniqueChapters].filter((ch) =>
      ch === "ALL"
        ? filteredDevoirs.length > 0
        : filteredDevoirs.some((item) => matchesDevoirChapter(item, ch))
    );
  }, [filteredDevoirs, getItemChapterLabel, matchesDevoirChapter]);

  const chapterOrderSection = selectedTrimestre === "revision" ? "revision-devoirs" : "devoirs";
  const {
    customOrder,
    orderedChapters,
    isCustomOrder,
    reorderChapters,
    resetOrder,
  } = useChapterOrder({
    userId,
    sectionKey: chapterOrderSection,
    trimester: selectedTrimestre || "all",
    defaultChapters: availableChapters,
  });

  const devoirsFilteredByChapter = useMemo(() => {
    if (activeChapter === "ALL") {
      return applyChapterOrder(
        orderedChapters,
        [...filteredDevoirs].sort(compareFifoAscending),
        customOrder,
        getItemChapterLabel
      ).orderedDocuments;
    }
    return filteredDevoirs
      .filter((item) => matchesDevoirChapter(item, activeChapter))
      .sort(compareFifoAscending);
  }, [filteredDevoirs, activeChapter, matchesDevoirChapter, orderedChapters, customOrder, getItemChapterLabel]);

  const {
    orderedDocuments: orderedDevoirsByChapter,
    isCustomOrder: isCustomDocOrder,
    reorderDocuments: reorderDevoirs,
    resetDocumentOrder: resetDevoirsOrder,
  } = useDocumentOrder({
    userId,
    sectionKey: chapterOrderSection,
    trimester: selectedTrimestre || "all",
    chapter: activeChapter,
    documents: devoirsFilteredByChapter,
  });

  const {
    paginatedData: paginatedDevoirs,
    currentPage: devoirCurrentPage,
    totalPages: devoirTotalPages,
    totalItems: devoirTotalItems,
    startIndex: devoirStartIndex,
    endIndex: devoirEndIndex,
    itemsPerPage: devoirItemsPerPage,
    goToPage: devoirGoToPage,
    setItemsPerPage: setDevoirItemsPerPage,
  } = usePagination({ data: orderedDevoirsByChapter, initialItemsPerPage: 50 });

  const handleTabChange = (chapter: string) => {
    setActiveChapter(chapter);
    devoirGoToPage(1);
  };

  const handleOpenResourceDirect = (item: DevoirItem) => {
    const fileName = item.filename || item.attachmentName || "";
    const fileUrl = item.fileUrl || "";
    const fileType = item.fileType || "";

    const isPython = fileName.toLowerCase().endsWith(".py") || fileUrl.toLowerCase().endsWith(".py") || fileType === "py";
    const isTxt = fileName.toLowerCase().endsWith(".txt") || fileUrl.toLowerCase().endsWith(".txt") || fileType === "txt";
    const isImg = ["png", "jpg", "jpeg"].includes(fileType.toLowerCase()) ||
      fileName.toLowerCase().endsWith(".png") || fileName.toLowerCase().endsWith(".jpg") || fileName.toLowerCase().endsWith(".jpeg") ||
      fileUrl.toLowerCase().endsWith(".png") || fileUrl.toLowerCase().endsWith(".jpg") || fileUrl.toLowerCase().endsWith(".jpeg");

    const imgExt = ["png", "jpg", "jpeg"].find(e => fileName.toLowerCase().endsWith("." + e) || fileUrl.toLowerCase().endsWith("." + e) || fileType.toLowerCase() === e) || "png";

    if (isPython || isTxt || isImg) {
      window.dispatchEvent(new CustomEvent("open-document-viewer", { detail: { ...item, fileType: isImg ? imgExt : isPython ? "py" : "txt" } }));
      if (isPython) {
        window.dispatchEvent(new CustomEvent("open-python-code-viewer", { detail: item }));
      } else if (isTxt) {
        window.dispatchEvent(new CustomEvent("open-txt-document-viewer", { detail: item }));
      }
      window.location.hash = `#/student/viewer/${item.id}`;
    } else {
      setShowDocModal(item);
    }
  };

  const resolvedTrimLabel = (() => {
    if (!selectedTrimestre) return "";
    const key = normalizePeriodKey(selectedTrimestre);
    if (key === "1er trimestre") return t.trim1;
    if (key === "2eme trimestre") return t.trim2;
    if (key === "3eme trimestre") return t.trim3;
    return formatPeriodDisplayLabel(selectedTrimestre);
  })();

  return (
    <div className="space-y-6 bg-white text-[#1F2937] text-left">
      {/* UNIFIED STUDENT HEADER BANNER */}
      <div className="w-full bg-white border border-slate-200/80 rounded-2xl p-5 mb-6 flex items-center justify-between shadow-sm text-left">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              Visualisation des Devoirs : <span className="text-emerald-600 font-extrabold">{resolvedTrimLabel}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Fiches corrigées et examens de contrôle pour votre niveau académique.
            </p>
          </div>
        </div>
        {/* Badge statut compact à droite */}
        <div className="hidden sm:flex items-center">
          <span className="bg-emerald-600 text-white text-[11px] font-extrabold uppercase tracking-wider px-3 py-1.5 rounded-full">
            {filteredDevoirs.length} SUJETS TROUVÉS
          </span>
        </div>
      </div>

      {/* Reorderable Chapter Filtering Tabs */}
      <ChapterReorderBar
        availableChapters={orderedChapters}
        activeChapter={activeChapter}
        handleTabChange={handleTabChange}
        onReorder={reorderChapters}
        isCustomOrder={isCustomOrder}
        onResetOrder={resetOrder}
        getChapterCount={(chapter) =>
          chapter === "ALL"
            ? filteredDevoirs.length
            : filteredDevoirs.filter((item) => matchesDevoirChapter(item, chapter)).length
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full py-2">
          <ShimmerSkeleton count={4} variant="card" />
        </div>
      ) : devoirsFilteredByChapter.length === 0 ? (
        <div className="text-center p-12 border border-dashed border-gray-200 rounded-3xl bg-slate-50/50 space-y-3">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-50 text-amber-500">
            <BookOpen size={20} />
          </div>
          <h4 className="text-xs font-bold text-gray-800">Aucun document disponible pour votre filière et ce trimestre</h4>
          <p className="text-[11px] text-gray-400 max-w-sm mx-auto leading-relaxed">
            {t.empty_devoirs_desc}
          </p>
        </div>
      ) : (
        <>
          <DocumentReorderGrid<DevoirItem>
            items={paginatedDevoirs}
            onReorder={(from, to) =>
              reorderDevoirs(from, to, (devoirCurrentPage - 1) * devoirItemsPerPage)
            }
            isCustomOrder={isCustomDocOrder}
            onResetOrder={resetDevoirsOrder}
            gridClassName="grid grid-cols-1 md:grid-cols-2 gap-4"
            renderItem={(item) => (
              <ResourceCard
                item={item}
                onOpenDetails={(i) => setShowDocModal(i as DevoirItem)}
                onOpenResource={(i) => handleOpenResourceDirect(i as DevoirItem)}
                isPremiumUser={isPremiumUser}
                userRole={userRole}
                onGoToShop={onGoToShop}
              />
            )}
          />

          <PaginationControls
            currentPage={devoirCurrentPage}
            totalPages={devoirTotalPages}
            totalItems={devoirTotalItems}
            startIndex={devoirStartIndex}
            endIndex={devoirEndIndex}
            itemsPerPage={devoirItemsPerPage}
            onPageChange={devoirGoToPage}
            onItemsPerPageChange={setDevoirItemsPerPage}
            pageSizeOptions={[6, 12, 24, 48]}
          />
        </>
      )}

      {/* Detail info card */}
      <div className="p-4 rounded-xl border border-blue-100 bg-blue-50/40 text-xs text-blue-800 flex gap-2 w-full text-left font-medium leading-relaxed">
        <Info size={16} className="text-blue-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Instructions pédagogiques importantes :</span>
          <p className="text-[11px] text-blue-700 mt-0.5">
            Pour tirer le meilleur parti de ces épreuves, résolvez-les en temps réel sans utiliser d'aide externe. Soumettez vos questions ou difficultés à votre agent d'apprentissage Professeur Nabil Chaouch lors des séances de soutien du dimanche ou via l'espace d'entraide.
          </p>
        </div>
      </div>

      {/* Document Viewer / Exercice Detail Modal */}
      {showDocModal && (
        <DocumentViewerModal
          document={showDocModal}
          onClose={() => setShowDocModal(null)}
          isPremiumUser={isPremiumUser}
          userRole={userRole}
          onGoToShop={onGoToShop}
        />
      )}

    </div>
  );
}

