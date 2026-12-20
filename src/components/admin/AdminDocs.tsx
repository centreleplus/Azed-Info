import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  BookOpen,
  Plus,
  Trash2,
  Search,
  AlertTriangle,
  X,
  GripVertical,
  Eye,
  Pencil,
  ExternalLink,
  Calendar,
  Download,
  MapPin,
  RotateCcw,
  CheckCircle2,
  FolderOpen,
  GraduationCap,
  ShieldCheck,
  Loader2,
  Layers,
  Clock,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Filter
} from "lucide-react";
import { CourseItem } from "../../types";
import { getCategoryStyle, getCategoryDisplayName } from "../DocumentManagementCard";
import { StudentBadgeView } from "../StudentBadgeView";
import { DynamicPagination } from "../DynamicPagination";
import { MultiSelectCheckboxFilter, MultiSelectOption } from "./MultiSelectCheckboxFilter";
import { EditDocumentModal, CleanDocumentUpdatePayload } from "../EditDocumentModal";
import { normalizePackName } from "../../constants/packages";
import { compareFifoAscending } from "../../utils/documentFilter";
import {
  ChapterOrderConfig,
  normalizeChapterOrderKey,
  normalizeGradeScope,
  normalizeCategoryScope,
  normalizePeriodScope,
  buildChapterOrderScopeKey,
  resolveChapterOrderForContext,
  sortChaptersBySyncedOrder,
  useSyncedChapterOrderConfig,
  writeCachedChapterOrderConfig,
  sanitizeChapterOrderConfig
} from "../../utils/chapterOrder";
import {
  getFileAccessUrl,
  handleViewDocument,
  normalizeUploadedDocumentMetadata,
  clearStudentSessionCache,
  saveDocument,
  deleteStoredDocument,
  getDeletedDocumentIds,
  initializeGlobalDocuments,
  mergeAndPersistDocuments,
  saveGlobalDocument,
  deleteGlobalDocument,
  getGlobalCustomChapters
} from "../../utils/documentAccess";

const STANDARD_FORMAT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "pdf", label: "Document PDF (.pdf)" },
  { value: "mp4", label: "Vidéo / Replay (.mp4)" },
  { value: "png", label: "Image PNG (.png)" },
  { value: "jpg", label: "Image JPG (.jpg, .jpeg)" },
  { value: "webp", label: "Image WEBP (.webp)" },
  { value: "py", label: "Script Python (.py)" },
  { value: "txt", label: "Texte / Exercice (.txt)" }
];

// Strictly aligned with platform reference (#/admin/users)
const GRADE_FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "1ère", label: "1ère" },
  { value: "2ème", label: "2ème" },
  { value: "3ème", label: "3ème" },
  { value: "4ème", label: "4ème" },
  { value: "Tous les niveaux", label: "Tous les niveaux" }
];

// Strictly aligned with platform reference (#/admin/users & #/admin/nouveau-doc)
const STANDARD_SECTION_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "Sciences de l'Informatique", label: "Sciences de l'Informatique" },
  { value: "Mathématiques", label: "Mathématiques" },
  { value: "Sciences Expérimentales", label: "Sciences Expérimentales" },
  { value: "Sciences Techniques", label: "Sciences Techniques" },
  { value: "Économie & Gestion", label: "Économie & Gestion" },
  { value: "Lettres", label: "Lettres" },
  { value: "Sport", label: "Sport" }
];

// Strictly aligned with #/admin/nouveau-doc
const CATEGORY_FILTER_OPTIONS: Array<{ value: string; label: string; accentClassName: string }> = [
  { value: "Fiches & cours", label: "Fiches & cours", accentClassName: "bg-indigo-600" },
  { value: "Devoirs & Exercices", label: "Devoirs & Exercices", accentClassName: "bg-emerald-600" },
  { value: "Zone Correction", label: "Zone Correction", accentClassName: "bg-rose-600" },
  { value: "Révision (Live Énoncé / Replay)", label: "Révision (Live Énoncé / Replay)", accentClassName: "bg-amber-500" },
  { value: "Quiz Interactifs", label: "Quiz Interactifs", accentClassName: "bg-purple-600" }
];

// Strictly aligned with #/admin/nouveau-doc
const STANDARD_PERIOD_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "1er Trimestre", label: "1er Trimestre" },
  { value: "2ème Trimestre", label: "2ème Trimestre" },
  { value: "3ème Trimestre", label: "3ème Trimestre" },
  { value: "Énoncé Live", label: "Énoncé Live" },
  { value: "Live Enregistré", label: "Live Enregistré" }
];

const TIER_FILTER_OPTIONS: Array<{ value: string; label: string; accentClassName: string }> = [
  { value: "FREEMIUM", label: "FREEMIUM", accentClassName: "bg-slate-400" },
  { value: "ESSENTIEL", label: "ESSENTIEL", accentClassName: "bg-blue-500" },
  { value: "LIVE+", label: "LIVE+", accentClassName: "bg-amber-500" },
  { value: "REVISION+", label: "REVISION+", accentClassName: "bg-purple-500" },
  { value: "INTEGRAL", label: "INTEGRAL", accentClassName: "bg-emerald-500" }
];

const DRAG_ACTIVATION_THRESHOLD_PX = 7;
const ITEMS_PER_PAGE = 12;
const MAX_VISIBLE_META_PILLS = 3;

export interface AdminDocsProps {
  courses: CourseItem[];
  setCourses?: React.Dispatch<React.SetStateAction<CourseItem[]>>;
  onRefresh?: () => void;
  onShowFeedback?: (msg: string, type: "success" | "error") => void;
  onNavigateToUpload?: () => void;
  onEditCourse?: (course: CourseItem) => void;
}

interface BuiltPublicationDoc {
  raw: CourseItem;
  id: string;
  title: string;
  chapterTitle: string;
  chapterKey: string;
  fileName: string;
  attachmentName: string;
  fileUrl: string;
  videoUrl: string;
  fileData: string;
  blobUrl: string;
  fileFormat: string;
  category: string;
  trimester: string;
  accessType: string;
  allowedBadges: string[];
  allowedTiers: string[];
  accessTiers: string[];
  tiers: string[];
  targetTiers: string[];
  target: {
    gradeLevels: string[];
    streams: string[];
    userCategories: string[];
  };
  metadata: {
    uploadedAt: string;
    studentSectionPath: string;
    downloadsCount: number;
  };
  formattedDate: string;
}

interface ActiveDragState {
  id: string;
  startIndex: number;
  currentIndex: number;
  pointerX: number;
  pointerY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

function normalizeDocFormat(doc: CourseItem): string {
  const raw = String(doc.fileFormat || doc.fileType || "pdf")
    .toLowerCase()
    .trim()
    .replace(/^\./, "");
  if (raw === "jpeg") return "jpg";
  return raw || "pdf";
}

function normalizeDocCategory(doc: CourseItem): string {
  const catRaw = String(doc.category || doc.contentType || "course")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

  if (catRaw === "exercise_corrected" || catRaw.includes("correction")) {
    return "Zone Correction";
  }
  if (
    catRaw === "exercise" ||
    catRaw.includes("devoir") ||
    catRaw.includes("exercice") ||
    catRaw === "devoirs_exercices_fiches_cours"
  ) {
    return "Devoirs & Exercices";
  }
  if (catRaw === "revision" || catRaw.includes("revision") || catRaw.includes("examen") || catRaw.includes("live")) {
    return "Révision (Live Énoncé / Replay)";
  }
  if (catRaw === "quiz" || catRaw.includes("quiz")) {
    return "Quiz Interactifs";
  }
  return "Fiches & cours";
}

function normalizeDocPeriod(doc: CourseItem): string {
  const raw = String(doc.trimester || doc.trimestre || (doc as any).submenu || (doc as any).subMenu || "1er Trimestre").trim();
  const norm = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  if (!norm || norm === "1" || norm === "t1" || norm.startsWith("1er") || norm.includes("1ere")) {
    return "1er Trimestre";
  }
  if (norm === "2" || norm === "t2" || norm.startsWith("2e") || norm.includes("2eme")) {
    return "2ème Trimestre";
  }
  if (norm === "3" || norm === "t3" || norm.startsWith("3e") || norm.includes("3eme")) {
    return "3ème Trimestre";
  }
  if (norm.includes("enonce")) {
    return "Énoncé Live";
  }
  if (norm.includes("enregistre") || norm.includes("replay") || norm === "correction") {
    return "Live Enregistré";
  }
  if (norm === "revision" || norm.includes("periode revision")) {
    return "Période Révision";
  }
  return raw;
}

function extractDocChapterLabel(doc: CourseItem): string {
  const raw = String(doc.module || doc.chapterTitle || (doc as any).chapter || "").trim().replace(/\s+/g, " ");
  const key = normalizeChapterOrderKey(raw);
  if (!key || key === "general" || key === "fichiers" || key === "fichier") {
    const titleKey = normalizeChapterOrderKey(doc.title || "");
    if (titleKey.includes("rappel")) return "Rappels";
    return raw || "Général";
  }
  if (key === "rappels") return "Rappels";
  return raw;
}

function extractDocGrades(doc: CourseItem): string[] {
  if (doc.target?.gradeLevels && doc.target.gradeLevels.length > 0) {
    return doc.target.gradeLevels.map((g) => String(g).trim()).filter(Boolean);
  }
  if (doc.grade) {
    const raw = String(doc.grade).trim();
    if (raw.toLowerCase().includes("tous")) return ["Tous les niveaux"];
    return raw.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return ["Tous les niveaux"];
}

function extractDocTiers(doc: CourseItem): string[] {
  const rawList: string[] =
    Array.isArray(doc.allowedBadges) && doc.allowedBadges.length > 0
      ? doc.allowedBadges
      : Array.isArray(doc.allowedTiers) && doc.allowedTiers.length > 0
      ? doc.allowedTiers
      : Array.isArray(doc.accessTiers) && doc.accessTiers.length > 0
      ? doc.accessTiers
      : Array.isArray((doc as any).tiers) && (doc as any).tiers.length > 0
      ? (doc as any).tiers
      : Array.isArray(doc.targetTiers) && doc.targetTiers.length > 0
      ? doc.targetTiers
      : Array.isArray(doc.target?.userCategories) && doc.target.userCategories.length > 0
      ? doc.target.userCategories
      : [];

  if (rawList.length > 0) {
    return rawList.map((t) => normalizePackName(String(t)));
  }
  return doc.isPremium ? ["ESSENTIEL"] : ["FREEMIUM"];
}

function matchesSingleGradeFilter(docGrades: string[], filterGrade: string): boolean {
  const target = filterGrade
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  if (target.includes("tous")) {
    return docGrades.some((g) => g.toLowerCase().includes("tous"));
  }
  return docGrades.some((g) => {
    const norm = g
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (norm.includes("tous")) return true;
    if (norm === target) return true;
    if (target.includes("1") && norm.includes("1")) return true;
    if (target.includes("2") && norm.includes("2")) return true;
    if (target.includes("3") && norm.includes("3")) return true;
    if (target.includes("4") && (norm.includes("4") || norm.includes("bac"))) return true;
    return false;
  });
}

function normalizeSectionToken(raw: string): string {
  const clean = String(raw || "").trim().replace(/\s+/g, " ");
  if (!clean) return "";
  const norm = clean
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.’'`]/g, "'")
    .replace(/\s+/g, " ")
    .trim();

  if (
    norm === "all" ||
    norm === "tous" ||
    norm === "toutes" ||
    norm.includes("toutes les filiere") ||
    norm.includes("toutes les section") ||
    norm === "tous les filieres" ||
    norm === "tous les sections"
  ) {
    return "Toutes les filières";
  }
  if (norm === "tc" || norm === "tronc commun" || norm.includes("tronc commun")) {
    return "Tronc Commun";
  }
  if (
    norm === "si" ||
    norm === "info" ||
    norm === "informatique" ||
    norm === "sc info" ||
    norm === "sc. info" ||
    norm === "sciences info" ||
    norm === "sciences informatique" ||
    norm === "sciences de l'informatique" ||
    norm.includes("informatique")
  ) {
    return "Sciences de l'Informatique";
  }
  if (
    norm === "math" ||
    norm === "maths" ||
    norm === "mathematique" ||
    norm === "mathematiques" ||
    norm.startsWith("math")
  ) {
    return "Mathématiques";
  }
  if (
    norm === "exp" ||
    norm === "sc exp" ||
    norm === "sc. exp" ||
    norm === "sciences exp" ||
    norm === "sciences exp." ||
    norm.includes("experimentale") ||
    norm.includes("experimental")
  ) {
    return "Sciences Expérimentales";
  }
  if (
    norm === "tech" ||
    norm === "technique" ||
    norm === "techniques" ||
    norm === "sc tech" ||
    norm === "sc. tech" ||
    norm === "sciences tech" ||
    norm === "sciences tech." ||
    norm.includes("technique")
  ) {
    return "Sciences Techniques";
  }
  if (
    norm === "eco" ||
    norm === "eco gestion" ||
    norm === "eco & gestion" ||
    norm === "economie" ||
    norm.includes("economie") ||
    norm.includes("gestion")
  ) {
    return "Économie & Gestion";
  }
  if (norm === "lettre" || norm === "lettres" || norm.includes("lettre")) {
    return "Lettres";
  }
  if (norm === "sport" || norm === "sports" || norm.includes("sport")) {
    return "Sport";
  }
  return clean;
}

/**
 * Extracts normalized sections/filières from a document.
 * Documents with no explicit section return [] (excluded when a specific filière filter is checked).
 */
function extractDocSections(doc: CourseItem): string[] {
  const rawTokens: string[] = [];

  if (Array.isArray(doc.target?.streams) && doc.target.streams.length > 0) {
    rawTokens.push(...doc.target.streams.map((s) => String(s)));
  } else if (Array.isArray((doc as any).streams) && (doc as any).streams.length > 0) {
    rawTokens.push(...(doc as any).streams.map((s: any) => String(s)));
  } else if (Array.isArray((doc as any).filieres) && (doc as any).filieres.length > 0) {
    rawTokens.push(...(doc as any).filieres.map((s: any) => String(s)));
  } else {
    const rawStr = String(
      doc.section || (doc as any).stream || (doc as any).filiere || ""
    ).trim();
    if (rawStr) {
      rawTokens.push(...rawStr.split(/[,;|/]+/));
    }
  }

  const normalized = rawTokens
    .map((tok) => normalizeSectionToken(tok))
    .filter(Boolean);

  return Array.from(new Set(normalized));
}

function matchesSingleSectionFilter(docSections: string[], filterSection: string): boolean {
  if (docSections.length === 0) return false;
  const canonicalFilter = normalizeSectionToken(filterSection);
  if (!canonicalFilter) return false;

  if (canonicalFilter === "Toutes les filières") {
    return docSections.includes("Toutes les filières");
  }
  if (canonicalFilter === "Tronc Commun") {
    return docSections.includes("Tronc Commun");
  }
  return (
    docSections.includes(canonicalFilter) ||
    docSections.includes("Toutes les filières")
  );
}

function buildPublicationDoc(c: CourseItem): BuiltPublicationDoc {
  const gradeList = extractDocGrades(c);
  const streamList =
    c.target?.streams && c.target.streams.length > 0
      ? c.target.streams
      : c.section
      ? c.section === "Tous" || c.section === "Toutes les filières" || c.section === "Toutes les sections"
        ? ["Toutes les filières"]
        : c.section.split(",").map((s: string) => s.trim())
      : ["Toutes les filières"];

  const catFormatted = normalizeDocCategory(c);
  const fmtRaw = (c.fileFormat || c.fileType || "pdf").toUpperCase().replace(/^\./, "");
  const trimFormatted = normalizeDocPeriod(c);
  const chapterLabel = extractDocChapterLabel(c);
  const chapterKey = normalizeChapterOrderKey(chapterLabel);

  const isPrem = typeof c.isPremium === "boolean" ? c.isPremium : true;
  const accessFormatted = c.accessType || (isPrem ? "Premium" : "Gratuit");
  const resolvedUrl = getFileAccessUrl(c);

  const fileNameStr =
    c.fileName ||
    c.attachmentName ||
    (resolvedUrl && !resolvedUrl.startsWith("data:") && !resolvedUrl.startsWith("blob:")
      ? resolvedUrl.split("/").pop()
      : "") ||
    `${c.title}.${fmtRaw.toLowerCase()}`;

  const sectionPath =
    c.metadata?.studentSectionPath ||
    (catFormatted.includes("cours") || catFormatted.includes("fiche")
      ? "Espace Élève ➔ Apprentissage & Révisions ➔ Fiches & cours"
      : catFormatted.includes("Correction")
      ? "Espace Élève ➔ Zone Correction"
      : catFormatted.includes("Devoirs")
      ? "Espace Élève ➔ Apprentissage & Révisions ➔ Devoirs & Exercices"
      : catFormatted.includes("Quiz")
      ? "Espace Élève ➔ Quiz Interactifs"
      : "Espace Élève ➔ Apprentissage & Révisions");

  const docTiers: string[] =
    Array.isArray(c.allowedBadges) && c.allowedBadges.length > 0
      ? c.allowedBadges
      : Array.isArray(c.allowedTiers) && c.allowedTiers.length > 0
      ? c.allowedTiers
      : Array.isArray(c.accessTiers) && c.accessTiers.length > 0
      ? c.accessTiers
      : Array.isArray((c as any).tiers) && (c as any).tiers.length > 0
      ? (c as any).tiers
      : Array.isArray(c.targetTiers) && c.targetTiers.length > 0
      ? c.targetTiers
      : Array.isArray(c.target?.userCategories) && c.target.userCategories.length > 0
      ? c.target.userCategories
      : ["FREEMIUM"];

  const uploadedAtIso = c.metadata?.uploadedAt || c.createdAt || new Date().toISOString();
  const parsedDate = new Date(uploadedAtIso);
  const formattedDate = Number.isNaN(parsedDate.getTime())
    ? "—"
    : parsedDate.toLocaleString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });

  return {
    raw: c,
    id: String(c.id),
    title: c.title || c.chapterTitle || "Document sans titre",
    chapterTitle: chapterLabel,
    chapterKey,
    fileName: fileNameStr,
    attachmentName: fileNameStr,
    fileUrl: resolvedUrl,
    videoUrl: resolvedUrl,
    fileData: "",
    blobUrl: "",
    fileFormat: fmtRaw,
    category: catFormatted,
    trimester: trimFormatted,
    accessType: accessFormatted,
    allowedBadges: docTiers,
    allowedTiers: docTiers,
    accessTiers: docTiers,
    tiers: docTiers,
    targetTiers: docTiers,
    target: {
      gradeLevels: gradeList,
      streams: streamList,
      userCategories: docTiers
    },
    metadata: {
      uploadedAt: uploadedAtIso,
      studentSectionPath: sectionPath,
      downloadsCount: c.metadata?.downloadsCount ?? (c as any).downloadsCount ?? 0
    },
    formattedDate
  };
}

function getCurrentAdminHeaders(includeJsonContentType: boolean = true): Record<string, string> {
  const headers: Record<string, string> = {
    "x-user-role": "admin"
  };
  if (includeJsonContentType) {
    headers["Content-Type"] = "application/json";
  }
  try {
    const rawUser =
      localStorage.getItem("zed_current_user") ||
      localStorage.getItem("zed_user") ||
      localStorage.getItem("currentUser") ||
      localStorage.getItem("user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      const uid = parsed?.id || parsed?._id || parsed?.email;
      if (uid) headers["x-user-id"] = String(uid);
      if (parsed?.role) headers["x-user-role"] = String(parsed.role).toLowerCase();
    }
  } catch {
    // Keep default admin header fallback
  }
  return headers;
}

function reorderArray<T>(list: T[], fromIdx: number, toIdx: number): T[] {
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export const AdminDocs: React.FC<AdminDocsProps> = ({
  courses = [],
  setCourses,
  onRefresh,
  onShowFeedback,
  onNavigateToUpload,
  onEditCourse
}) => {
  const prefersReducedMotion = useReducedMotion();

  // Multi-select filter states (empty array = all included)
  const [courseSearchText, setCourseSearchText] = useState("");
  const [selectedFormats, setSelectedFormats] = useState<string[]>([]);
  const [selectedGrades, setSelectedGrades] = useState<string[]>([]);
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [selectedTiers, setSelectedTiers] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([]);
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);

  const [courseHistoryPage, setCourseHistoryPage] = useState(1);
  const [docToEdit, setDocToEdit] = useState<CourseItem | null>(null);
  const [docToDelete, setDocToDelete] = useState<any>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [isSavingChapterOrder, setIsSavingChapterOrder] = useState(false);
  const [expandedPillsByCard, setExpandedPillsByCard] = useState<Record<string, boolean>>({});
  const [localToast, setLocalToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  // Synced chapter order config (Admin <-> DB <-> Students)
  const {
    config: chapterOrderConfig,
    setConfig: setChapterOrderConfig
  } = useSyncedChapterOrderConfig();

  // Chapter bar HTML5 drag state
  const [draggingChapterIdx, setDraggingChapterIdx] = useState<number | null>(null);
  const [dragOverChapterIdx, setDragOverChapterIdx] = useState<number | null>(null);

  const [storedAdminDocs, setStoredAdminDocs] = useState<CourseItem[]>(() => {
    return initializeGlobalDocuments(courses) as CourseItem[];
  });

  // Document card 2D drag-and-drop state & refs
  const [activeDrag, setActiveDrag] = useState<ActiveDragState | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const pendingDragRef = useRef<{
    id: string;
    index: number;
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
  } | null>(null);
  const activeDragRef = useRef<ActiveDragState | null>(null);
  const reorderInFlightRef = useRef(false);
  const saveInFlightRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (msg: string, type: "success" | "error") => {
      if (onShowFeedback) {
        onShowFeedback(msg, type);
      }
      setLocalToast({ msg, type });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setLocalToast(null);
      }, 3600);
    },
    [onShowFeedback]
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchServerAuthoritativeDocs = async () => {
      if (reorderInFlightRef.current || saveInFlightRef.current) return;
      try {
        const res = await fetch("/api/admin/documents", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const serverList: CourseItem[] = Array.isArray(data?.documents)
          ? data.documents
          : Array.isArray(data?.courses)
          ? data.courses
          : Array.isArray(data)
          ? data
          : [];
        if (!isMounted || reorderInFlightRef.current || saveInFlightRef.current) return;
        const deletedIds = getDeletedDocumentIds();
        const mergedList = mergeAndPersistDocuments(serverList)
          .filter((doc: any) => doc && doc.id && !deletedIds.has(String(doc.id)))
          .sort(compareFifoAscending) as CourseItem[];
        setStoredAdminDocs(mergedList);
        if (setCourses) {
          setCourses(mergedList);
        }
      } catch {
        // Fallback to current state if network is temporarily unreachable
      }
    };

    const syncFromStorageAndEvent = (e?: any) => {
      if (reorderInFlightRef.current || saveInFlightRef.current) return;
      const detail = e?.detail || e?.data;
      const evtType = String(detail?.type || "").toUpperCase();

      if (evtType === "CHAPTERS_REORDERED") {
        return;
      }

      if (evtType === "DOCUMENTS_REORDERED") {
        fetchServerAuthoritativeDocs();
        return;
      }

      const deletedId = String(
        detail?.payload?.id || detail?.id || detail?.document?.id || detail?.course?.id || ""
      ).trim();

      if (
        evtType === "DOCUMENT_DELETED" ||
        evtType === "COURSE_DELETED" ||
        detail?.deleted === true ||
        detail?.payload?.deleted === true ||
        detail?.action === "DELETE"
      ) {
        if (deletedId) {
          setStoredAdminDocs((prev) => prev.filter((d) => String(d.id) !== deletedId));
          if (setCourses) {
            setCourses((prev) => prev.filter((c) => String(c.id) !== deletedId));
          }
        }
        fetchServerAuthoritativeDocs();
        return;
      }

      const incomingDoc =
        detail?.payload || detail?.document || detail?.course || detail?.doc || (detail?.id ? detail : null);

      if (
        evtType === "SYNC_NEW_DOCUMENT" ||
        evtType === "NEW_DOCUMENT_PUBLISHED" ||
        evtType === "DOCUMENT_CREATED" ||
        evtType === "DOCUMENT_UPDATED_GLOBAL" ||
        evtType === "DOCUMENT_UPDATED" ||
        evtType === "COURSES_UPDATED"
      ) {
        if (incomingDoc && incomingDoc.id && !incomingDoc.deleted) {
          const normalizedDoc = normalizeUploadedDocumentMetadata(incomingDoc) as CourseItem;
          saveDocument(normalizedDoc, true);
          saveGlobalDocument(normalizedDoc);
          setStoredAdminDocs((prev) =>
            [normalizedDoc, ...prev.filter((d) => String(d.id) !== String(normalizedDoc.id))].sort(
              compareFifoAscending
            )
          );
          if (setCourses) {
            setCourses((prev) =>
              [normalizedDoc, ...prev.filter((c) => String(c.id) !== String(normalizedDoc.id))].sort(
                compareFifoAscending
              )
            );
          }
        }
        fetchServerAuthoritativeDocs();
        return;
      }

      if (
        incomingDoc &&
        incomingDoc.id &&
        !incomingDoc.deleted &&
        !getDeletedDocumentIds().has(String(incomingDoc.id))
      ) {
        const normalizedDoc = normalizeUploadedDocumentMetadata(incomingDoc) as CourseItem;
        setStoredAdminDocs((prev) =>
          [normalizedDoc, ...prev.filter((d: any) => String(d.id) !== String(normalizedDoc.id))].sort(
            compareFifoAscending
          )
        );
        if (setCourses) {
          setCourses((prev) =>
            [normalizedDoc, ...prev.filter((c) => String(c.id) !== String(normalizedDoc.id))].sort(
              compareFifoAscending
            )
          );
        }
      }
      fetchServerAuthoritativeDocs();
    };

    fetchServerAuthoritativeDocs();
    if (onRefresh) onRefresh();

    window.addEventListener("zed-documents-updated", syncFromStorageAndEvent as any);
    window.addEventListener("admin-document-created", syncFromStorageAndEvent as any);
    window.addEventListener("document-updated", syncFromStorageAndEvent as any);
    window.addEventListener("admin-content-updated", syncFromStorageAndEvent as any);
    window.addEventListener("realtime-event", syncFromStorageAndEvent as any);

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("azed_docs_sync");
      bc.onmessage = (event) => syncFromStorageAndEvent(event);
    } catch {
      // BroadcastChannel unavailable
    }

    return () => {
      isMounted = false;
      window.removeEventListener("zed-documents-updated", syncFromStorageAndEvent as any);
      window.removeEventListener("admin-document-created", syncFromStorageAndEvent as any);
      window.removeEventListener("document-updated", syncFromStorageAndEvent as any);
      window.removeEventListener("admin-content-updated", syncFromStorageAndEvent as any);
      window.removeEventListener("realtime-event", syncFromStorageAndEvent as any);
      if (bc) {
        try {
          bc.close();
        } catch {
          // Ignore close error
        }
      }
    };
  }, []);

  // Unified list strictly sorted by displayOrder (admin) then FIFO ascending
  const unifiedCourses = useMemo(() => {
    const deletedIds = getDeletedDocumentIds();
    const map = new Map<string, CourseItem>();
    for (const item of [...courses, ...storedAdminDocs]) {
      if (!item || !item.id) continue;
      const idStr = String(item.id);
      if (deletedIds.has(idStr)) continue;
      if (typeof item.fileUrl === "string" && item.fileUrl.startsWith("blob:")) continue;
      if (!map.has(idStr)) {
        map.set(idStr, item);
      } else {
        map.set(idStr, { ...map.get(idStr)!, ...item });
      }
    }
    return Array.from(map.values()).sort(compareFifoAscending);
  }, [storedAdminDocs, courses]);

  // Active target scope keys for synchronized chapter ordering
  const activeChapterScopeInfo = useMemo(() => {
    const gradeScopes =
      selectedGrades.length > 0
        ? Array.from(new Set(selectedGrades.map((g) => normalizeGradeScope(g))))
        : ["*"];
    const categoryScopes =
      selectedCategories.length > 0
        ? Array.from(new Set(selectedCategories.map((c) => normalizeCategoryScope(c))))
        : ["*"];
    const periodScopes =
      selectedPeriods.length > 0
        ? Array.from(new Set(selectedPeriods.map((p) => normalizePeriodScope(p))))
        : ["*"];

    const scopeKeys: string[] = [];
    for (const g of gradeScopes) {
      for (const c of categoryScopes) {
        for (const p of periodScopes) {
          const key = `${g}|${c}|${p}`;
          if (!scopeKeys.includes(key) && scopeKeys.length < 25) {
            scopeKeys.push(key);
          }
        }
      }
    }

    const primaryContext = {
      grade: selectedGrades.length === 1 ? selectedGrades[0] : "*",
      category: selectedCategories.length === 1 ? selectedCategories[0] : "*",
      period: selectedPeriods.length === 1 ? selectedPeriods[0] : "*"
    };
    const primaryScopeKey = buildChapterOrderScopeKey(primaryContext);

    const labelParts: string[] = [];
    if (selectedGrades.length > 0) labelParts.push(selectedGrades.join(", "));
    if (selectedCategories.length > 0) labelParts.push(selectedCategories.join(", "));
    if (selectedPeriods.length > 0) labelParts.push(selectedPeriods.join(", "));
    const scopeLabel = labelParts.length > 0 ? labelParts.join(" · ") : "Globale (tous les élèves)";

    return {
      scopeKeys: scopeKeys.length > 0 ? scopeKeys : ["*|*|*"],
      primaryContext,
      primaryScopeKey,
      scopeLabel
    };
  }, [selectedGrades, selectedCategories, selectedPeriods]);

  // Helper matching all filters EXCEPT section & chapter (for accurate faceted section counts)
  const coursesFilteredWithoutSectionOrChapter = useMemo(() => {
    return unifiedCourses.filter((c) => {
      if (selectedFormats.length > 0) {
        const docFmt = normalizeDocFormat(c);
        const matchesFmt = selectedFormats.some((sel) => {
          const normSel = sel.toLowerCase().trim().replace(/^\./, "");
          if (normSel === "jpg") return docFmt === "jpg" || docFmt === "jpeg";
          return docFmt === normSel;
        });
        if (!matchesFmt) return false;
      }

      if (selectedGrades.length > 0) {
        const docGrades = extractDocGrades(c);
        if (!selectedGrades.some((sel) => matchesSingleGradeFilter(docGrades, sel))) return false;
      }

      if (selectedCategories.length > 0) {
        const docCat = normalizeDocCategory(c);
        if (!selectedCategories.includes(docCat)) return false;
      }

      if (selectedPeriods.length > 0) {
        const docPeriod = normalizeDocPeriod(c);
        if (!selectedPeriods.includes(docPeriod)) return false;
      }

      if (selectedTiers.length > 0) {
        const docTiers = extractDocTiers(c);
        const matchesTier = selectedTiers.some((sel) => {
          const normSel = normalizePackName(sel);
          return docTiers.some((t) => normalizePackName(t) === normSel);
        });
        if (!matchesTier) return false;
      }

      if (courseSearchText.trim()) {
        const q = courseSearchText.trim().toLowerCase();
        const matchTitle = (c.title || "").toLowerCase().includes(q);
        const matchModule = (c.module || c.chapterTitle || "").toLowerCase().includes(q);
        const matchFile = (c.attachmentName || c.fileName || "").toLowerCase().includes(q);
        if (!matchTitle && !matchModule && !matchFile) return false;
      }

      return true;
    });
  }, [
    unifiedCourses,
    selectedFormats,
    selectedGrades,
    selectedCategories,
    selectedPeriods,
    selectedTiers,
    courseSearchText
  ]);

  // Courses filtered by everything EXCEPT chapter (includes Filière OR-matching)
  const coursesBeforeChapterFilter = useMemo(() => {
    if (selectedSections.length === 0) return coursesFilteredWithoutSectionOrChapter;
    return coursesFilteredWithoutSectionOrChapter.filter((c) => {
      const docSections = extractDocSections(c);
      return selectedSections.some((sel) => matchesSingleSectionFilter(docSections, sel));
    });
  }, [coursesFilteredWithoutSectionOrChapter, selectedSections]);

  // Ordered chapters list (taxonomy from docs + custom chapters, ordered by synced admin config)
  const orderedChapterEntries = useMemo(() => {
    const labelByKey = new Map<string, string>();
    const countByKey = new Map<string, number>();

    for (const doc of coursesBeforeChapterFilter) {
      const label = extractDocChapterLabel(doc);
      const key = normalizeChapterOrderKey(label);
      if (!key || key === "ALL" || key === "fichiers" || key === "fichier" || key === "general") continue;
      if (!labelByKey.has(key)) labelByKey.set(key, label);
      countByKey.set(key, (countByKey.get(key) || 0) + 1);
    }

    // Also include chapters from unifiedCourses / custom chapters if none are filtered out
    if (labelByKey.size === 0) {
      for (const doc of unifiedCourses) {
        const label = extractDocChapterLabel(doc);
        const key = normalizeChapterOrderKey(label);
        if (!key || key === "ALL" || key === "fichiers" || key === "fichier" || key === "general") continue;
        if (!labelByKey.has(key)) labelByKey.set(key, label);
      }
      for (const customCh of getGlobalCustomChapters()) {
        const key = normalizeChapterOrderKey(customCh);
        if (!key || key === "ALL" || key === "fichiers" || key === "fichier" || key === "general") continue;
        if (!labelByKey.has(key)) labelByKey.set(key, key === "rappels" ? "Rappels" : customCh);
      }
    }

    const rawLabels = Array.from(labelByKey.values());
    const resolvedOrder = resolveChapterOrderForContext(
      chapterOrderConfig,
      activeChapterScopeInfo.primaryContext
    );
    const sortedLabels = sortChaptersBySyncedOrder(rawLabels, resolvedOrder);

    return sortedLabels.map((label) => {
      const key = normalizeChapterOrderKey(label);
      return {
        key,
        label,
        count: countByKey.get(key) || 0
      };
    });
  }, [coursesBeforeChapterFilter, unifiedCourses, chapterOrderConfig, activeChapterScopeInfo.primaryContext]);

  const hasCustomOrderForCurrentScope = useMemo(() => {
    if (activeChapterScopeInfo.primaryScopeKey === "*|*|*") {
      return chapterOrderConfig.globalOrder.length > 0;
    }
    return Boolean(
      chapterOrderConfig.scopedOrders[activeChapterScopeInfo.primaryScopeKey]?.length
    );
  }, [chapterOrderConfig, activeChapterScopeInfo.primaryScopeKey]);

  // Dynamic Format options with counts
  const formatFilterOptions: MultiSelectOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const doc of unifiedCourses) {
      const fmt = normalizeDocFormat(doc);
      counts.set(fmt, (counts.get(fmt) || 0) + 1);
    }
    const knownSet = new Set(STANDARD_FORMAT_OPTIONS.map((o) => o.value));
    const merged: MultiSelectOption[] = STANDARD_FORMAT_OPTIONS.map((opt) => ({
      value: opt.value,
      label: opt.label,
      count: counts.get(opt.value) || 0
    }));
    for (const [fmt, count] of counts.entries()) {
      if (!knownSet.has(fmt)) {
        merged.push({ value: fmt, label: `Fichier .${fmt}`, count });
      }
    }
    return merged;
  }, [unifiedCourses]);

  // Grade options (strictly 1ère, 2ème, 3ème, 4ème, Tous les niveaux) with counts
  const gradeFilterOptions: MultiSelectOption[] = useMemo(() => {
    return GRADE_FILTER_OPTIONS.map((opt) => ({
      value: opt.value,
      label: opt.label,
      count: unifiedCourses.filter((doc) => matchesSingleGradeFilter(extractDocGrades(doc), opt.value)).length
    }));
  }, [unifiedCourses]);

  // Section / Filière options (aligned with #/admin/users + Tronc Commun / Toutes les filières if present) with dynamic counts
  const sectionFilterOptions: MultiSelectOption[] = useMemo(() => {
    // Apply chapter filter too when computing faceted counts across all OTHER active filters
    const baseDocsForCounts =
      selectedChapters.length === 0
        ? coursesFilteredWithoutSectionOrChapter
        : coursesFilteredWithoutSectionOrChapter.filter((c) => {
            const chapterSet = new Set(selectedChapters.map((ch) => normalizeChapterOrderKey(ch)));
            return chapterSet.has(normalizeChapterOrderKey(extractDocChapterLabel(c)));
          });

    const knownValues = new Set(STANDARD_SECTION_OPTIONS.map((o) => o.value));
    const merged: MultiSelectOption[] = STANDARD_SECTION_OPTIONS.map((opt) => ({
      value: opt.value,
      label: opt.label,
      count: baseDocsForCounts.filter((doc) =>
        matchesSingleSectionFilter(extractDocSections(doc), opt.value)
      ).length
    }));

    // Conditionally append Tronc Commun / Toutes les filières (or other normalized sections) if present in dataset, without duplicates
    const extraOrder = ["Tronc Commun", "Toutes les filières"];
    const presentExtraSections = new Set<string>();
    for (const doc of unifiedCourses) {
      for (const sec of extractDocSections(doc)) {
        if (!knownValues.has(sec)) {
          presentExtraSections.add(sec);
        }
      }
    }

    for (const preferred of extraOrder) {
      if (presentExtraSections.has(preferred)) {
        merged.push({
          value: preferred,
          label: preferred,
          count: baseDocsForCounts.filter((doc) =>
            matchesSingleSectionFilter(extractDocSections(doc), preferred)
          ).length
        });
        presentExtraSections.delete(preferred);
      }
    }

    for (const extra of Array.from(presentExtraSections).sort((a, b) => a.localeCompare(b, "fr"))) {
      merged.push({
        value: extra,
        label: extra,
        count: baseDocsForCounts.filter((doc) =>
          matchesSingleSectionFilter(extractDocSections(doc), extra)
        ).length
      });
    }

    return merged;
  }, [unifiedCourses, coursesFilteredWithoutSectionOrChapter, selectedChapters]);

  // Category options (aligned with #/admin/nouveau-doc) with counts
  const categoryFilterOptions: MultiSelectOption[] = useMemo(() => {
    return CATEGORY_FILTER_OPTIONS.map((opt) => ({
      value: opt.value,
      label: opt.label,
      accentClassName: opt.accentClassName,
      count: unifiedCourses.filter((doc) => normalizeDocCategory(doc) === opt.value).length
    }));
  }, [unifiedCourses]);

  // Period options (aligned with #/admin/nouveau-doc + any extra DB normalized period) with counts
  const periodFilterOptions: MultiSelectOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const doc of unifiedCourses) {
      const p = normalizeDocPeriod(doc);
      counts.set(p, (counts.get(p) || 0) + 1);
    }
    const knownSet = new Set(STANDARD_PERIOD_OPTIONS.map((o) => o.value));
    const merged: MultiSelectOption[] = STANDARD_PERIOD_OPTIONS.map((opt) => ({
      value: opt.value,
      label: opt.label,
      count: counts.get(opt.value) || 0
    }));
    for (const [p, count] of counts.entries()) {
      if (!knownSet.has(p)) {
        merged.push({ value: p, label: p, count });
      }
    }
    return merged;
  }, [unifiedCourses]);

  // Chapter multi-select options (all chapters across unifiedCourses, ordered by synced config)
  const chapterFilterOptions: MultiSelectOption[] = useMemo(() => {
    const labelByKey = new Map<string, string>();
    const countByKey = new Map<string, number>();

    for (const doc of unifiedCourses) {
      const label = extractDocChapterLabel(doc);
      const key = normalizeChapterOrderKey(label);
      if (!key || key === "ALL" || key === "fichiers" || key === "fichier" || key === "general") continue;
      if (!labelByKey.has(key)) labelByKey.set(key, label);
      countByKey.set(key, (countByKey.get(key) || 0) + 1);
    }

    const resolvedOrder = resolveChapterOrderForContext(
      chapterOrderConfig,
      activeChapterScopeInfo.primaryContext
    );
    const sortedLabels = sortChaptersBySyncedOrder(Array.from(labelByKey.values()), resolvedOrder);

    return sortedLabels.map((label) => {
      const key = normalizeChapterOrderKey(label);
      return {
        value: key,
        label,
        count: countByKey.get(key) || 0
      };
    });
  }, [unifiedCourses, chapterOrderConfig, activeChapterScopeInfo.primaryContext]);

  // Access tier options with live counts
  const tierFilterOptions: MultiSelectOption[] = useMemo(() => {
    return TIER_FILTER_OPTIONS.map((opt) => {
      const normOpt = normalizePackName(opt.value);
      const count = unifiedCourses.filter((doc) =>
        extractDocTiers(doc).some((t) => normalizePackName(t) === normOpt)
      ).length;
      return {
        value: opt.value,
        label: opt.label,
        accentClassName: opt.accentClassName,
        count
      };
    });
  }, [unifiedCourses]);

  // Final filtered list (OR intra-filter, AND inter-filters including Chapitre)
  const filteredCourses = useMemo(() => {
    if (selectedChapters.length === 0) return coursesBeforeChapterFilter;
    const chapterSet = new Set(selectedChapters.map((ch) => normalizeChapterOrderKey(ch)));
    return coursesBeforeChapterFilter.filter((c) => {
      const chKey = normalizeChapterOrderKey(extractDocChapterLabel(c));
      return chapterSet.has(chKey);
    });
  }, [coursesBeforeChapterFilter, selectedChapters]);

  const hasActiveFilters =
    selectedFormats.length > 0 ||
    selectedGrades.length > 0 ||
    selectedSections.length > 0 ||
    selectedTiers.length > 0 ||
    selectedCategories.length > 0 ||
    selectedPeriods.length > 0 ||
    selectedChapters.length > 0 ||
    courseSearchText.trim().length > 0;

  const activeFiltersCount =
    selectedFormats.length +
    selectedGrades.length +
    selectedSections.length +
    selectedTiers.length +
    selectedCategories.length +
    selectedPeriods.length +
    selectedChapters.length +
    (courseSearchText.trim() ? 1 : 0);

  const clearAllFilters = () => {
    setSelectedFormats([]);
    setSelectedGrades([]);
    setSelectedSections([]);
    setSelectedTiers([]);
    setSelectedCategories([]);
    setSelectedPeriods([]);
    setSelectedChapters([]);
    setCourseSearchText("");
    setCourseHistoryPage(1);
  };

  // Persist synchronized chapter order to server + broadcast to students
  const persistChapterOrder = useCallback(
    async (nextOrderedKeys: string[], isReset: boolean = false) => {
      const previousConfig: ChapterOrderConfig = {
        globalOrder: [...chapterOrderConfig.globalOrder],
        scopedOrders: { ...chapterOrderConfig.scopedOrders },
        updatedAt: chapterOrderConfig.updatedAt
      };

      const targetScopeKeys = activeChapterScopeInfo.scopeKeys;

      // Optimistic local state update
      const optimisticScoped = { ...previousConfig.scopedOrders };
      let optimisticGlobal = [...previousConfig.globalOrder];
      for (const sk of targetScopeKeys) {
        if (sk === "*|*|*") {
          optimisticGlobal = isReset ? [] : nextOrderedKeys;
        } else if (isReset) {
          delete optimisticScoped[sk];
        } else {
          optimisticScoped[sk] = nextOrderedKeys;
        }
      }
      const optimisticConfig: ChapterOrderConfig = {
        globalOrder: optimisticGlobal,
        scopedOrders: optimisticScoped,
        updatedAt: new Date().toISOString()
      };

      setIsSavingChapterOrder(true);
      setChapterOrderConfig(optimisticConfig);
      writeCachedChapterOrderConfig(optimisticConfig);

      try {
        const res = await fetch("/api/chapters/order", {
          method: "PATCH",
          headers: getCurrentAdminHeaders(),
          body: JSON.stringify({
            orderedChapters: nextOrderedKeys,
            scopeKeys: targetScopeKeys,
            reset: isReset
          })
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson?.error || "Impossible de sauvegarder l'ordre des chapitres.");
        }

        const data = await res.json();
        const confirmed = sanitizeChapterOrderConfig(data);
        setChapterOrderConfig(confirmed);
        writeCachedChapterOrderConfig(confirmed);

        try {
          window.dispatchEvent(new CustomEvent("zed-chapters-order-updated", { detail: confirmed }));
          const bc = new BroadcastChannel("azed_docs_sync");
          bc.postMessage({ type: "CHAPTERS_REORDERED", ...confirmed });
          bc.close();
        } catch {
          // Ignore BroadcastChannel errors
        }

        showToast(
          isReset
            ? "Ordre des chapitres réinitialisé pour cette portée"
            : "Ordre des chapitres synchronisé avec les élèves",
          "success"
        );
      } catch (err: any) {
        setChapterOrderConfig(previousConfig);
        writeCachedChapterOrderConfig(previousConfig);
        showToast(
          err?.message || "Erreur réseau : l'ordre précédent des chapitres a été restauré.",
          "error"
        );
      } finally {
        setIsSavingChapterOrder(false);
      }
    },
    [chapterOrderConfig, activeChapterScopeInfo.scopeKeys, setChapterOrderConfig, showToast]
  );

  const handleMoveChapter = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (
        isSavingChapterOrder ||
        fromIdx === toIdx ||
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= orderedChapterEntries.length ||
        toIdx >= orderedChapterEntries.length
      ) {
        return;
      }
      const nextEntries = reorderArray<{ key: string; label: string; count: number }>(
        orderedChapterEntries,
        fromIdx,
        toIdx
      );
      const nextKeys = nextEntries.map((e) => e.key);
      setLiveAnnouncement(
        `Chapitre « ${orderedChapterEntries[fromIdx].label} » déplacé en position ${toIdx + 1} sur ${orderedChapterEntries.length}.`
      );
      persistChapterOrder(nextKeys, false);
    },
    [isSavingChapterOrder, orderedChapterEntries, persistChapterOrder]
  );

  // Clamp page index when filters narrow the list
  const totalPages = Math.max(1, Math.ceil(filteredCourses.length / ITEMS_PER_PAGE));
  useEffect(() => {
    if (courseHistoryPage > totalPages) {
      setCourseHistoryPage(totalPages);
    }
  }, [courseHistoryPage, totalPages]);

  const pageOffset = (courseHistoryPage - 1) * ITEMS_PER_PAGE;
  const paginatedCourses = useMemo(
    () => filteredCourses.slice(pageOffset, pageOffset + ITEMS_PER_PAGE),
    [filteredCourses, pageOffset]
  );

  // Compute live visual order during document card drag preview
  const displayedCourses = useMemo<CourseItem[]>(() => {
    if (!activeDrag) return paginatedCourses;
    return reorderArray<CourseItem>(paginatedCourses, activeDrag.startIndex, activeDrag.currentIndex);
  }, [paginatedCourses, activeDrag]);

  const builtDocs = useMemo(
    () => displayedCourses.map((c) => buildPublicationDoc(c)),
    [displayedCourses]
  );

  const draggedDoc = useMemo(() => {
    if (!activeDrag) return null;
    const found = paginatedCourses.find((c) => String(c.id) === activeDrag.id);
    return found ? buildPublicationDoc(found) : null;
  }, [activeDrag, paginatedCourses]);

  // Persist reordered document sequence optimistically + backend PATCH + WS broadcast
  const commitReorder = useCallback(
    async (fromPageIndex: number, toPageIndex: number) => {
      if (fromPageIndex === toPageIndex) return;
      const fromFilteredIdx = pageOffset + fromPageIndex;
      const toFilteredIdx = pageOffset + toPageIndex;
      if (
        fromFilteredIdx < 0 ||
        toFilteredIdx < 0 ||
        fromFilteredIdx >= filteredCourses.length ||
        toFilteredIdx >= filteredCourses.length
      ) {
        return;
      }

      const previousDocs: CourseItem[] = [...unifiedCourses];
      const filteredIds: string[] = filteredCourses.map((c) => String(c.id));
      const reorderedFilteredIds: string[] = reorderArray<string>(filteredIds, fromFilteredIdx, toFilteredIdx);

      const filteredIdSet = new Set(filteredIds);
      const docById = new Map<string, CourseItem>(unifiedCourses.map((d) => [String(d.id), d]));
      let visibleCursor = 0;
      const nextUnified: CourseItem[] = unifiedCourses.map((doc) => {
        const idStr = String(doc.id);
        if (!filteredIdSet.has(idStr)) return doc;
        const nextId = reorderedFilteredIds[visibleCursor++];
        return docById.get(nextId) || doc;
      });

      const stampedNextUnified: CourseItem[] = nextUnified.map((doc, idx) => ({
        ...doc,
        displayOrder: idx,
        sortOrder: idx
      }));

      const orderedItems = stampedNextUnified.map((doc, idx) => ({
        id: String(doc.id),
        displayOrder: idx
      }));

      reorderInFlightRef.current = true;
      setIsSavingOrder(true);
      setStoredAdminDocs(stampedNextUnified);
      if (setCourses) {
        setCourses(stampedNextUnified);
      }

      const movedDoc = filteredCourses[fromFilteredIdx];
      setLiveAnnouncement(
        `« ${movedDoc?.title || "Document"} » déplacé en position ${toFilteredIdx + 1} sur ${filteredCourses.length}.`
      );

      try {
        const res = await fetch("/api/documents/reorder", {
          method: "PATCH",
          headers: getCurrentAdminHeaders(),
          body: JSON.stringify({ orderedItems })
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson?.error || "Impossible de sauvegarder l'ordre des documents.");
        }

        mergeAndPersistDocuments(stampedNextUnified);
        clearStudentSessionCache();

        try {
          const bc = new BroadcastChannel("azed_docs_sync");
          bc.postMessage({ type: "DOCUMENTS_REORDERED", orderedItems });
          bc.close();
        } catch {
          // Ignore BroadcastChannel errors
        }

        showToast("Ordre mis à jour et synchronisé avec les élèves", "success");
      } catch (err: any) {
        setStoredAdminDocs(previousDocs);
        if (setCourses) {
          setCourses(previousDocs);
        }
        mergeAndPersistDocuments(previousDocs);
        showToast(
          err?.message || "Erreur réseau : l'ordre précédent a été restauré.",
          "error"
        );
      } finally {
        setIsSavingOrder(false);
        window.setTimeout(() => {
          reorderInFlightRef.current = false;
        }, 450);
      }
    },
    [filteredCourses, pageOffset, setCourses, showToast, unifiedCourses]
  );

  // Global pointer move/up listeners for smooth 2D grid drag
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const pending = pendingDragRef.current;
      if (pending && !activeDragRef.current) {
        if (event.pointerId !== pending.pointerId) return;
        const dx = event.clientX - pending.startX;
        const dy = event.clientY - pending.startY;
        if (Math.hypot(dx, dy) < DRAG_ACTIVATION_THRESHOLD_PX) return;

        const started: ActiveDragState = {
          id: pending.id,
          startIndex: pending.index,
          currentIndex: pending.index,
          pointerX: event.clientX,
          pointerY: event.clientY,
          offsetX: pending.offsetX,
          offsetY: pending.offsetY,
          width: pending.width,
          height: pending.height
        };
        activeDragRef.current = started;
        setActiveDrag(started);
        document.body.style.userSelect = "none";
        document.body.style.cursor = "grabbing";
      }

      const current = activeDragRef.current;
      if (!current) return;

      const previewOrder: CourseItem[] = reorderArray<CourseItem>(
        paginatedCourses,
        current.startIndex,
        current.currentIndex
      );
      let nextIndex = current.currentIndex;

      let bestDistance = Number.POSITIVE_INFINITY;
      let hitIndex = -1;

      previewOrder.forEach((doc, idx) => {
        const el = cardRefs.current.get(String(doc.id));
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const insideX = event.clientX >= rect.left && event.clientX <= rect.right;
        const insideY = event.clientY >= rect.top && event.clientY <= rect.bottom;
        if (insideX && insideY) {
          hitIndex = idx;
        }
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = Math.hypot(event.clientX - cx, event.clientY - cy);
        if (dist < bestDistance) {
          bestDistance = dist;
          if (hitIndex === -1) {
            nextIndex = idx;
          }
        }
      });

      if (hitIndex !== -1) {
        nextIndex = hitIndex;
      }

      const updated: ActiveDragState = {
        ...current,
        pointerX: event.clientX,
        pointerY: event.clientY,
        currentIndex: nextIndex
      };
      activeDragRef.current = updated;
      setActiveDrag(updated);
    };

    const finishDrag = () => {
      pendingDragRef.current = null;
      const current = activeDragRef.current;
      if (!current) return;

      activeDragRef.current = null;
      setActiveDrag(null);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";

      if (current.startIndex !== current.currentIndex) {
        commitReorder(current.startIndex, current.currentIndex);
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, [paginatedCourses, commitReorder]);

  const startCardPointerDown = (
    event: React.PointerEvent<HTMLElement>,
    docId: string,
    index: number,
    fromHandle: boolean
  ) => {
    if (event.button !== 0 || isSavingOrder) return;
    if (!fromHandle) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("button, a, input, select, textarea, [data-no-drag='true']")) {
        return;
      }
    }

    const cardEl = cardRefs.current.get(docId);
    if (!cardEl) return;
    const rect = cardEl.getBoundingClientRect();

    pendingDragRef.current = {
      id: docId,
      index,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      width: rect.width,
      height: rect.height
    };
  };

  const handleHandleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!event.altKey || isSavingOrder) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      if (index > 0) {
        event.preventDefault();
        commitReorder(index, index - 1);
      }
    } else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      if (index < paginatedCourses.length - 1) {
        event.preventDefault();
        commitReorder(index, index + 1);
      }
    }
  };

  const requestDeleteCourse = (courseObj: any) => {
    setDocToDelete(courseObj);
  };

  const confirmDeleteCourse = async () => {
    if (!docToDelete) return;
    const courseId = String(docToDelete.id || docToDelete._id || "").trim();
    if (!courseId) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(courseId)}`, {
        method: "DELETE"
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData?.error || errData?.message || "Échec de la suppression sur le serveur."
        );
      }

      deleteStoredDocument(courseId, { skipRealtimeEvent: true });
      deleteGlobalDocument(courseId);
      setStoredAdminDocs((prev) =>
        prev.filter((c) => String(c.id) !== courseId && String((c as any)._id) !== courseId)
      );
      if (setCourses) {
        setCourses((prev) =>
          prev.filter((c) => String(c.id) !== courseId && String((c as any)._id) !== courseId)
        );
      }
      try {
        window.dispatchEvent(
          new CustomEvent("zed-document-sync", {
            detail: { action: "DELETE", id: courseId }
          })
        );
        window.dispatchEvent(new Event("zed-documents-updated"));
      } catch {
        // Ignore event dispatch errors
      }
      showToast("Document supprimé définitivement avec succès.", "success");
      setDocToDelete(null);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      showToast(err.message || "Erreur de suppression", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEditDocument = (rawCourse: CourseItem) => {
    // Open EditDocumentModal directly with the clean raw course record (never a computed UI spread)
    setDocToEdit(rawCourse);
  };

  const handleSaveEditedDocument = useCallback(
    async (
      docId: string,
      cleanPayload: CleanDocumentUpdatePayload,
      replacementFile: File | null
    ) => {
      const previousDocs: CourseItem[] = [...unifiedCourses];
      const existingDoc = previousDocs.find(
        (c) => String(c.id) === docId || String((c as any)._id) === docId
      );

      // Build optimistic record preserving untouched fileUrl, downloadsCount, displayOrder, createdAt
      const optimisticDoc: CourseItem = normalizeUploadedDocumentMetadata({
        ...(existingDoc || { id: docId }),
        ...cleanPayload,
        id: String(existingDoc?.id || docId),
        fileUrl: existingDoc?.fileUrl || (existingDoc as any)?.videoUrl || "",
        videoUrl: (existingDoc as any)?.videoUrl || existingDoc?.fileUrl || "",
        fileName: replacementFile?.name || existingDoc?.fileName || existingDoc?.attachmentName || "",
        attachmentName: replacementFile?.name || existingDoc?.attachmentName || existingDoc?.fileName || "",
        displayOrder:
          typeof existingDoc?.displayOrder === "number"
            ? existingDoc.displayOrder
            : cleanPayload.displayOrder,
        sortOrder:
          typeof existingDoc?.sortOrder === "number"
            ? existingDoc.sortOrder
            : cleanPayload.displayOrder,
        createdAt: existingDoc?.createdAt || existingDoc?.metadata?.uploadedAt,
        metadata: {
          ...(existingDoc?.metadata || {}),
          uploadedAt: existingDoc?.metadata?.uploadedAt || existingDoc?.createdAt || new Date().toISOString(),
          downloadsCount:
            typeof existingDoc?.metadata?.downloadsCount === "number"
              ? existingDoc.metadata.downloadsCount
              : typeof (existingDoc as any)?.downloadsCount === "number"
              ? (existingDoc as any).downloadsCount
              : 0
        }
      }) as CourseItem;

      const applyListUpdate = (targetDoc: CourseItem, sourceList: CourseItem[]): CourseItem[] => {
        const replaced = sourceList.map((item) =>
          String(item.id) === docId || String((item as any)._id) === docId ? targetDoc : item
        );
        return replaced.sort(compareFifoAscending);
      };

      const optimisticList = applyListUpdate(optimisticDoc, previousDocs);
      saveInFlightRef.current = true;
      setStoredAdminDocs(optimisticList);
      if (setCourses) {
        setCourses(optimisticList);
      }

      try {
        let res: Response;
        if (replacementFile) {
          const formData = new FormData();
          formData.append("file", replacementFile);
          formData.append("hasFile", "true");
          formData.append("fileName", replacementFile.name);
          formData.append("attachmentName", replacementFile.name);
          formData.append("payload", JSON.stringify(cleanPayload));

          res = await fetch(`/api/documents/${encodeURIComponent(docId)}`, {
            method: "PATCH",
            headers: getCurrentAdminHeaders(false),
            body: formData
          });
        } else {
          res = await fetch(`/api/documents/${encodeURIComponent(docId)}`, {
            method: "PATCH",
            headers: getCurrentAdminHeaders(true),
            body: JSON.stringify(cleanPayload)
          });
        }

        const rawText = await res.text();
        let parsed: any = null;
        if (rawText) {
          try {
            parsed = JSON.parse(rawText);
          } catch {
            parsed = null;
          }
        }

        if (!res.ok) {
          const errMessage =
            parsed?.error ||
            parsed?.message ||
            (res.status === 404
              ? "Document introuvable sur le serveur (404)."
              : res.status === 403
              ? "Droits administrateur requis pour modifier ce document (403)."
              : res.status === 415
              ? "Type de contenu ou fichier non pris en charge par le serveur (415)."
              : `Échec de la mise à jour serveur (HTTP ${res.status}).`);
          throw new Error(errMessage);
        }

        if (!parsed || typeof parsed !== "object") {
          throw new Error("Réponse invalide ou vide reçue du serveur.");
        }

        const serverDocRaw = parsed.document || parsed;
        const confirmedDoc = normalizeUploadedDocumentMetadata(serverDocRaw) as CourseItem;

        // Persist confirmed authoritative record locally and globally
        saveDocument(confirmedDoc, true);
        saveGlobalDocument(confirmedDoc);
        clearStudentSessionCache();

        const confirmedList = applyListUpdate(confirmedDoc, previousDocs);
        setStoredAdminDocs(confirmedList);
        if (setCourses) {
          setCourses(confirmedList);
        }

        try {
          window.dispatchEvent(
            new CustomEvent("realtime-event", {
              detail: {
                type: "DOCUMENT_UPDATED",
                id: confirmedDoc.id,
                payload: confirmedDoc,
                document: confirmedDoc,
                doc: confirmedDoc
              }
            })
          );
          window.dispatchEvent(
            new CustomEvent("zed-documents-updated", {
              detail: {
                type: "DOCUMENT_UPDATED",
                id: confirmedDoc.id,
                payload: confirmedDoc,
                document: confirmedDoc
              }
            })
          );
          const bc = new BroadcastChannel("azed_docs_sync");
          bc.postMessage({
            type: "DOCUMENT_UPDATED",
            id: confirmedDoc.id,
            payload: confirmedDoc,
            document: confirmedDoc,
            doc: confirmedDoc
          });
          bc.close();
        } catch {
          // Ignore BroadcastChannel / CustomEvent errors
        }

        setLiveAnnouncement(`Document « ${confirmedDoc.title} » mis à jour et synchronisé avec les élèves.`);
        showToast("Document mis à jour et synchronisé avec les élèves", "success");
        return confirmedDoc;
      } catch (err: any) {
        // Full rollback to exact previous state on any failure
        setStoredAdminDocs(previousDocs);
        if (setCourses) {
          setCourses(previousDocs);
        }
        const message =
          err?.message || "Erreur réseau : impossible d'enregistrer les modifications.";
        showToast(message, "error");
        throw new Error(message);
      } finally {
        saveInFlightRef.current = false;
      }
    },
    [unifiedCourses, setCourses, showToast]
  );

  const renderCardInner = (
    pubDoc: BuiltPublicationDoc,
    visualIndex: number,
    isOverlay: boolean
  ) => {
    const globalPosition = pageOffset + visualIndex + 1;
    const cleanFmt = pubDoc.fileFormat.toLowerCase().replace(/^\./, "");

    // Build compact academic pills list (levels + streams + trimester) with overflow "+N"
    const metaPills: Array<{ key: string; label: string; className: string }> = [
      ...pubDoc.target.gradeLevels.map((grade, i) => ({
        key: `g-${i}`,
        label: grade,
        className:
          "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60"
      })),
      ...pubDoc.target.streams.map((stream, i) => ({
        key: `s-${i}`,
        label: stream,
        className:
          "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60"
      })),
      ...(pubDoc.trimester
        ? [
            {
              key: "trim",
              label: pubDoc.trimester,
              className:
                "bg-sky-100 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800/60"
            }
          ]
        : [])
    ];

    const isExpanded = Boolean(expandedPillsByCard[pubDoc.id]);
    const visibleMetaPills = isExpanded ? metaPills : metaPills.slice(0, MAX_VISIBLE_META_PILLS);
    const hiddenMetaPills = isExpanded ? [] : metaPills.slice(MAX_VISIBLE_META_PILLS);

    return (
      <>
        {/* 1. En-tête : Poignée drag discrète + Badge catégorie + Index #N */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800/80 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <button
              type="button"
              onPointerDown={
                isOverlay
                  ? undefined
                  : (e) => {
                      e.stopPropagation();
                      startCardPointerDown(e, pubDoc.id, visualIndex, true);
                    }
              }
              onKeyDown={isOverlay ? undefined : (e) => handleHandleKeyDown(e, visualIndex)}
              aria-label={`Déplacer « ${pubDoc.title} » (Alt + Flèches ou glisser-déposer)`}
              title="Glisser pour réorganiser (Alt + Flèches au clavier)"
              className="inline-flex items-center justify-center w-6 h-6 rounded-md text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-grab active:cursor-grabbing touch-none shrink-0"
            >
              <GripVertical size={15} />
            </button>

            <span
              title={getCategoryDisplayName(pubDoc.category)}
              className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-md shadow-2xs truncate max-w-full !leading-tight ${getCategoryStyle(
                pubDoc.category
              )}`}
            >
              {getCategoryDisplayName(pubDoc.category)}
            </span>
          </div>

          <span
            className="shrink-0 text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200/70 dark:border-slate-700 !leading-tight"
            title={`Position #${globalPosition}`}
          >
            #{globalPosition}
          </span>
        </div>

        {/* 2. Corps : Format + Pills compactes (+N) + Badges d'accès + Titre + Support */}
        <div className="pt-2.5 space-y-2 flex-1 min-w-0">
          {/* Format + Pills académiques compactes avec limite +N */}
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/70 dark:border-purple-800/70 shrink-0 !leading-tight">
              .{cleanFmt}
            </span>

            {visibleMetaPills.map((pill) => (
              <span
                key={pill.key}
                title={pill.label}
                className={`px-1.5 py-0.5 text-[10px] font-semibold rounded max-w-[135px] truncate !leading-tight ${pill.className}`}
              >
                {pill.label}
              </span>
            ))}

            {hiddenMetaPills.length > 0 && (
              <button
                type="button"
                data-no-drag="true"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedPillsByCard((prev) => ({ ...prev, [pubDoc.id]: true }));
                }}
                title={hiddenMetaPills.map((p) => p.label).join(" • ")}
                className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer shrink-0 !leading-tight"
              >
                +{hiddenMetaPills.length}
              </button>
            )}

            {isExpanded && metaPills.length > MAX_VISIBLE_META_PILLS && (
              <button
                type="button"
                data-no-drag="true"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedPillsByCard((prev) => ({ ...prev, [pubDoc.id]: false }));
                }}
                className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 border border-slate-200 dark:border-slate-700 transition cursor-pointer shrink-0 !leading-tight"
              >
                Réduire
              </button>
            )}
          </div>

          {/* Badges d'accès + Chapitre */}
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            {pubDoc.allowedBadges.map((tier) => (
              <StudentBadgeView key={tier} badge={tier} />
            ))}
            {pubDoc.chapterTitle && pubDoc.chapterTitle !== "Général" && (
              <span
                title={`Chapitre : ${pubDoc.chapterTitle}`}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 max-w-[160px] truncate !leading-tight"
              >
                <Bookmark size={9} className="shrink-0" />
                <span className="truncate">{pubDoc.chapterTitle}</span>
              </span>
            )}
          </div>

          {/* Titre du document */}
          <h4
            title={pubDoc.title}
            className="text-[13.5px] font-extrabold text-slate-900 dark:text-white line-clamp-2 !leading-snug break-words"
          >
            {pubDoc.title}
          </h4>

          {/* Lien Support cliquable */}
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
            <span className="shrink-0 font-medium">Support :</span>
            <button
              type="button"
              data-no-drag="true"
              onClick={(e) => {
                e.stopPropagation();
                handleViewDocument(pubDoc, e);
              }}
              className="min-w-0 max-w-full inline-flex items-center gap-1 font-mono text-[11px] text-blue-700 dark:text-blue-300 hover:text-blue-900 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-300 transition cursor-pointer !leading-tight"
              title={`Cliquer pour ouvrir : ${pubDoc.fileName}`}
            >
              <span className="truncate">{pubDoc.fileName}</span>
              <ExternalLink size={11} className="shrink-0 text-blue-600 dark:text-blue-400" />
            </button>
          </div>
        </div>

        {/* 3. Pied de carte : Date + Téléchargements + Section Élève + Barre d'actions Icônes (Œil, Crayon, Corbeille) */}
        <div className="pt-2.5 mt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
            <span
              className="inline-flex items-center gap-1 truncate min-w-0 !leading-tight"
              title={`Mis en ligne le : ${pubDoc.formattedDate}`}
            >
              <Calendar size={11} className="shrink-0 text-slate-400" />
              <span className="truncate font-medium text-slate-600 dark:text-slate-300">
                {pubDoc.formattedDate}
              </span>
            </span>
            <span
              className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 text-[10px] font-semibold tabular-nums !leading-tight"
              title={`${pubDoc.metadata.downloadsCount} téléchargements`}
            >
              <Download size={10} className="shrink-0" />
              <span>{pubDoc.metadata.downloadsCount}</span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100/80 dark:border-slate-800/60 min-w-0">
            <div
              className="flex items-center gap-1 text-[10.5px] text-indigo-600 dark:text-indigo-400 font-semibold min-w-0 flex-1 !leading-tight"
              title={`Section Élève : ${pubDoc.metadata.studentSectionPath}`}
            >
              <MapPin size={11} className="shrink-0 text-indigo-500" />
              <span className="truncate">{pubDoc.metadata.studentSectionPath}</span>
            </div>

            {/* Actions icônes compactes : Zéro chevauchement / Zéro rognage */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-no-drag="true"
                onClick={(e) => {
                  e.stopPropagation();
                  handleViewDocument(pubDoc, e);
                }}
                aria-label="Voir / Ouvrir"
                title="Voir / Ouvrir"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/70 transition-colors cursor-pointer shrink-0"
              >
                <Eye size={15} />
              </button>

              <button
                type="button"
                data-no-drag="true"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleEditDocument(pubDoc.raw);
                }}
                aria-label={`Modifier ${pubDoc.title}`}
                title="Modifier"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/70 transition-colors cursor-pointer shrink-0"
              >
                <Pencil size={14} />
              </button>

              <button
                type="button"
                data-no-drag="true"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  requestDeleteCourse(pubDoc.raw);
                }}
                aria-label={`Supprimer ${pubDoc.title}`}
                title="Supprimer"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rose-500 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800/70 transition-colors cursor-pointer shrink-0"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        </div>
      </>
    );
  };

  return (
    <div className="border border-[#E5E7EB] dark:border-slate-800 rounded-2xl p-5 bg-white dark:bg-slate-900 shadow-xs space-y-5 max-w-7xl mx-auto text-left">
      {/* Screen-reader live region for reorder feedback */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* En-tête */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-gray-100 dark:border-slate-800 pb-3.5">
        <div className="text-left space-y-0.5">
          <h3 className="font-extrabold text-[#0F1E36] dark:text-white text-sm flex items-center gap-2 !leading-snug">
            <BookOpen className="text-blue-600 shrink-0" size={18} />
            <span>Gestion des Documents & Ressources Pédagogiques</span>
          </h3>
          <p className="text-[11.5px] text-slate-500 dark:text-slate-400 !leading-snug">
            Filtrez en multi-sélection et réorganisez chapitres ou cartes — synchronisé instantanément avec l&apos;espace élève.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(isSavingOrder || isSavingChapterOrder) && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-full !leading-none">
              <Loader2 size={12} className="animate-spin" />
              <span>Synchronisation...</span>
            </span>
          )}

          <span className="text-[10.5px] font-bold bg-[#0F1E36] text-white px-2.5 py-1 rounded-full uppercase tracking-wider !leading-tight">
            {filteredCourses.length !== unifiedCourses.length
              ? `${filteredCourses.length} filtrés sur ${unifiedCourses.length}`
              : `${unifiedCourses.length} documents`}
          </span>

          {onNavigateToUpload && (
            <button
              type="button"
              onClick={onNavigateToUpload}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs !leading-tight"
            >
              <Plus size={13} />
              <span>Nouveau Document</span>
            </button>
          )}
        </div>
      </div>

      {/* Toast discret de synchronisation */}
      {localToast && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
            localToast.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
              : "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
          }`}
        >
          <span className="flex items-center gap-2">
            {localToast.type === "success" ? (
              <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle size={15} className="text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{localToast.msg}</span>
          </span>
          <button
            type="button"
            onClick={() => setLocalToast(null)}
            className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Fermer la notification"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Barre de recherche et Filtres Multi-Sélection par Cases à Cocher */}
      <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-3 text-left">
        {/* Ligne 1 : Recherche + Catégories + Période académique + Chapitre */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Recherche textuelle */}
          <div className="space-y-1">
            <label
              htmlFor="admin-docs-search"
              className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide !leading-tight"
            >
              <Search size={11} className="shrink-0" />
              <span>Recherche par titre</span>
            </label>
            <div className="relative">
              <input
                id="admin-docs-search"
                type="text"
                placeholder="Saisir un mot-clé..."
                value={courseSearchText}
                onChange={(e) => {
                  setCourseSearchText(e.target.value);
                  setCourseHistoryPage(1);
                }}
                className="w-full h-9 pl-3 pr-8 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden !leading-tight"
              />
              {courseSearchText && (
                <button
                  type="button"
                  onClick={() => {
                    setCourseSearchText("");
                    setCourseHistoryPage(1);
                  }}
                  aria-label="Effacer la recherche"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Catégories & Types de ressource */}
          <MultiSelectCheckboxFilter
            id="admin-docs-filter-category"
            label="Catégories & Types de ressource"
            icon={<Layers size={11} />}
            placeholder="Toutes les catégories"
            options={categoryFilterOptions}
            selectedValues={selectedCategories}
            onChange={(next) => {
              setSelectedCategories(next);
              setCourseHistoryPage(1);
            }}
          />

          {/* Période académique / sous-menu */}
          <MultiSelectCheckboxFilter
            id="admin-docs-filter-period"
            label="Période académique / sous-menu"
            icon={<Clock size={11} />}
            placeholder="Toutes les périodes"
            options={periodFilterOptions}
            selectedValues={selectedPeriods}
            onChange={(next) => {
              setSelectedPeriods(next);
              setCourseHistoryPage(1);
            }}
          />

          {/* Chapitre */}
          <MultiSelectCheckboxFilter
            id="admin-docs-filter-chapter"
            label="Chapitre"
            icon={<Bookmark size={11} />}
            placeholder="Tous les chapitres"
            options={chapterFilterOptions}
            selectedValues={selectedChapters}
            onChange={(next) => {
              setSelectedChapters(next);
              setCourseHistoryPage(1);
            }}
          />
        </div>

        {/* Ligne 2 : Niveau Scolaire + Filière + Format + Statut d'Accès */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Niveau Scolaire (aligné strictement sur #/admin/users) */}
          <MultiSelectCheckboxFilter
            id="admin-docs-filter-grade"
            label="Niveau Scolaire"
            icon={<GraduationCap size={11} />}
            placeholder="Tous les niveaux"
            options={gradeFilterOptions}
            selectedValues={selectedGrades}
            onChange={(next) => {
              setSelectedGrades(next);
              setCourseHistoryPage(1);
            }}
          />

          {/* Filière / Section (aligné strictement sur #/admin/users) */}
          <MultiSelectCheckboxFilter
            id="admin-docs-filter-section"
            label="Filière"
            icon={<Filter size={11} />}
            placeholder="Toutes les sections"
            options={sectionFilterOptions}
            selectedValues={selectedSections}
            onChange={(next) => {
              setSelectedSections(next);
              setCourseHistoryPage(1);
            }}
          />

          {/* Format */}
          <MultiSelectCheckboxFilter
            id="admin-docs-filter-format"
            label="Format"
            icon={<FolderOpen size={11} />}
            placeholder="Tous les formats"
            options={formatFilterOptions}
            selectedValues={selectedFormats}
            onChange={(next) => {
              setSelectedFormats(next);
              setCourseHistoryPage(1);
            }}
          />

          {/* Statut d'Accès */}
          <MultiSelectCheckboxFilter
            id="admin-docs-filter-tier"
            label="Statut d'Accès"
            icon={<ShieldCheck size={11} />}
            placeholder="Tous les accès"
            options={tierFilterOptions}
            selectedValues={selectedTiers}
            onChange={(next) => {
              setSelectedTiers(next);
              setCourseHistoryPage(1);
            }}
          />
        </div>

        {/* Bandeau de résumé des filtres actifs + bouton global Effacer les filtres */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mr-1">
                Filtres actifs ({activeFiltersCount}) :
              </span>

              {selectedCategories.map((cat) => (
                <button
                  key={`chip-cat-${cat}`}
                  type="button"
                  onClick={() => setSelectedCategories((prev) => prev.filter((v) => v !== cat))}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 text-[10.5px] font-semibold hover:bg-indigo-200/80 transition cursor-pointer !leading-tight"
                >
                  <span>{cat}</span>
                  <X size={10} />
                </button>
              ))}

              {selectedPeriods.map((per) => (
                <button
                  key={`chip-per-${per}`}
                  type="button"
                  onClick={() => setSelectedPeriods((prev) => prev.filter((v) => v !== per))}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 text-[10.5px] font-semibold hover:bg-sky-200/80 transition cursor-pointer !leading-tight"
                >
                  <span>{per}</span>
                  <X size={10} />
                </button>
              ))}

              {selectedChapters.map((chKey) => {
                const label =
                  chapterFilterOptions.find((o) => o.value === chKey)?.label || chKey;
                return (
                  <button
                    key={`chip-ch-${chKey}`}
                    type="button"
                    onClick={() => setSelectedChapters((prev) => prev.filter((v) => v !== chKey))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 text-[10.5px] font-semibold hover:bg-amber-200/80 transition cursor-pointer !leading-tight"
                  >
                    <span>{label}</span>
                    <X size={10} />
                  </button>
                );
              })}

              {selectedGrades.map((grade) => (
                <button
                  key={`chip-grade-${grade}`}
                  type="button"
                  onClick={() => {
                    setSelectedGrades((prev) => prev.filter((v) => v !== grade));
                    setCourseHistoryPage(1);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 text-[10.5px] font-semibold hover:bg-blue-200/80 transition cursor-pointer !leading-tight"
                >
                  <span>{grade}</span>
                  <X size={10} />
                </button>
              ))}

              {selectedSections.map((sec) => (
                <button
                  key={`chip-section-${sec}`}
                  type="button"
                  onClick={() => {
                    setSelectedSections((prev) => prev.filter((v) => v !== sec));
                    setCourseHistoryPage(1);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 text-[10.5px] font-semibold hover:bg-teal-200/80 transition cursor-pointer !leading-tight"
                >
                  <span>{sec}</span>
                  <X size={10} />
                </button>
              ))}

              {selectedFormats.map((fmt) => (
                <button
                  key={`chip-fmt-${fmt}`}
                  type="button"
                  onClick={() => setSelectedFormats((prev) => prev.filter((v) => v !== fmt))}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 text-[10.5px] font-semibold hover:bg-purple-200/80 transition cursor-pointer !leading-tight"
                >
                  <span>.{fmt}</span>
                  <X size={10} />
                </button>
              ))}

              {selectedTiers.map((tier) => (
                <button
                  key={`chip-tier-${tier}`}
                  type="button"
                  onClick={() => setSelectedTiers((prev) => prev.filter((v) => v !== tier))}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 text-[10.5px] font-semibold hover:bg-emerald-200/80 transition cursor-pointer !leading-tight"
                >
                  <span>{tier}</span>
                  <X size={10} />
                </button>
              ))}

              {courseSearchText.trim() && (
                <button
                  type="button"
                  onClick={() => setCourseSearchText("")}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-[10.5px] font-semibold hover:bg-slate-300 transition cursor-pointer !leading-tight"
                >
                  <span>« {courseSearchText.trim()} »</span>
                  <X size={10} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:border-rose-300 dark:hover:text-rose-400 transition cursor-pointer !leading-tight"
            >
              <RotateCcw size={11} />
              <span>Effacer les filtres</span>
            </button>
          </div>
        )}
      </div>

      {/* Barre compacte de Chapitres réordonnables (Synchronisée avec l'Espace Élève) */}
      {orderedChapterEntries.length > 0 && (
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 uppercase tracking-wide !leading-tight">
                <Bookmark size={12} className="text-emerald-600 shrink-0" />
                <span>Ordre des chapitres (synchronisé élèves)</span>
              </span>
              <span
                title={`Portée appliquée : ${activeChapterScopeInfo.scopeLabel}`}
                className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 truncate max-w-[320px] !leading-tight"
              >
                Portée : {activeChapterScopeInfo.scopeLabel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {selectedChapters.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedChapters([]);
                    setCourseHistoryPage(1);
                  }}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition cursor-pointer !leading-tight"
                >
                  Afficher tous les chapitres
                </button>
              )}

              {hasCustomOrderForCurrentScope && (
                <button
                  type="button"
                  disabled={isSavingChapterOrder}
                  onClick={() => persistChapterOrder([], true)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[10.5px] font-bold text-slate-500 hover:text-rose-600 hover:border-rose-300 transition cursor-pointer disabled:opacity-50 !leading-tight"
                >
                  <RotateCcw size={11} />
                  <span>Réinitialiser l&apos;ordre</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {orderedChapterEntries.map((entry, idx) => {
              const isSelected = selectedChapters.includes(entry.key);
              const isDragTarget = dragOverChapterIdx === idx && draggingChapterIdx !== idx;

              return (
                <div
                  key={entry.key}
                  draggable={!isSavingChapterOrder && orderedChapterEntries.length > 1}
                  onDragStart={(e) => {
                    setDraggingChapterIdx(idx);
                    e.dataTransfer.effectAllowed = "move";
                    try {
                      e.dataTransfer.setData("text/plain", entry.key);
                    } catch {
                      // Ignore drag data errors
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverChapterIdx !== idx) setDragOverChapterIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverChapterIdx === idx) setDragOverChapterIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromIdx = draggingChapterIdx;
                    setDraggingChapterIdx(null);
                    setDragOverChapterIdx(null);
                    if (fromIdx !== null && fromIdx !== idx) {
                      handleMoveChapter(fromIdx, idx);
                    }
                  }}
                  onDragEnd={() => {
                    setDraggingChapterIdx(null);
                    setDragOverChapterIdx(null);
                  }}
                  className={`group shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-xl border text-xs font-semibold transition-all select-none ${
                    isDragTarget
                      ? "border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40"
                      : isSelected
                      ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                      : "bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600"
                  } ${draggingChapterIdx === idx ? "opacity-50" : ""}`}
                >
                  {orderedChapterEntries.length > 1 && (
                    <span
                      title="Glisser pour déplacer ce chapitre"
                      className={`cursor-grab active:cursor-grabbing ${
                        isSelected ? "text-emerald-100" : "text-slate-400 group-hover:text-emerald-600"
                      }`}
                    >
                      <GripVertical size={13} />
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChapters((prev) =>
                        prev.includes(entry.key)
                          ? prev.filter((k) => k !== entry.key)
                          : [...prev, entry.key]
                      );
                      setCourseHistoryPage(1);
                    }}
                    className="inline-flex items-center gap-1.5 cursor-pointer !leading-tight"
                    title={`Filtrer par chapitre : ${entry.label}`}
                  >
                    <span className="whitespace-nowrap">{entry.label}</span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums !leading-none ${
                        isSelected
                          ? "bg-emerald-700 text-white"
                          : "bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {entry.count}
                    </span>
                  </button>

                  {orderedChapterEntries.length > 1 && (
                    <div className="inline-flex items-center ml-0.5 border-l border-current/15 pl-0.5">
                      <button
                        type="button"
                        disabled={idx === 0 || isSavingChapterOrder}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveChapter(idx, idx - 1);
                        }}
                        aria-label={`Déplacer « ${entry.label} » à gauche`}
                        title="Déplacer à gauche"
                        className={`p-0.5 rounded transition cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed ${
                          isSelected
                            ? "hover:bg-emerald-700 text-white"
                            : "hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
                        }`}
                      >
                        <ChevronLeft size={12} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedChapterEntries.length - 1 || isSavingChapterOrder}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveChapter(idx, idx + 1);
                        }}
                        aria-label={`Déplacer « ${entry.label} » à droite`}
                        title="Déplacer à droite"
                        className={`p-0.5 rounded transition cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed ${
                          isSelected
                            ? "hover:bg-emerald-700 text-white"
                            : "hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
                        }`}
                      >
                        <ChevronRight size={12} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Grille de cartes carrées déplaçables (Drag & Drop 2D) */}
      {filteredCourses.length === 0 ? (
        <div className="text-center p-10 bg-slate-50 dark:bg-slate-800/40 rounded-2xl space-y-3 border border-dashed border-slate-300 dark:border-slate-700">
          <p className="text-slate-500 dark:text-slate-400 font-medium text-xs">
            Aucun document ne correspond aux filtres sélectionnés.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-4 py-2 bg-[#10B981] hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
            >
              <RotateCcw size={13} />
              <span>Effacer les filtres</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {builtDocs.map((pubDoc, visualIndex) => {
            const isBeingDragged = activeDrag?.id === pubDoc.id;

            return (
              <motion.div
                key={pubDoc.id}
                layout={!prefersReducedMotion}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 420, damping: 32, mass: 0.7 }
                }
                ref={(el) => {
                  if (el) {
                    cardRefs.current.set(pubDoc.id, el);
                  } else {
                    cardRefs.current.delete(pubDoc.id);
                  }
                }}
                onPointerDown={(e) => startCardPointerDown(e, pubDoc.id, visualIndex, false)}
                className={`relative flex flex-col justify-between min-h-[290px] min-w-0 overflow-hidden rounded-2xl p-4 text-left transition-shadow select-none ${
                  isBeingDragged
                    ? "border-2 border-dashed border-emerald-400/90 dark:border-emerald-500/70 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-none"
                    : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 cursor-grab active:cursor-grabbing"
                }`}
              >
                {isBeingDragged ? (
                  <div className="flex-1 flex flex-col items-center justify-center gap-1.5 text-emerald-600/80 dark:text-emerald-400/80 pointer-events-none">
                    <GripVertical size={20} />
                    <span className="text-[11px] font-bold">Emplacement cible</span>
                  </div>
                ) : (
                  renderCardInner(pubDoc, visualIndex, false)
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Overlay flottant de la carte en cours de déplacement */}
      {activeDrag && draggedDoc && (
        <div
          style={{
            position: "fixed",
            left: activeDrag.pointerX - activeDrag.offsetX,
            top: activeDrag.pointerY - activeDrag.offsetY,
            width: activeDrag.width,
            minHeight: activeDrag.height,
            zIndex: 60,
            pointerEvents: "none"
          }}
          className="flex flex-col justify-between min-w-0 overflow-hidden rounded-2xl p-4 bg-white dark:bg-slate-900 border border-emerald-400 shadow-2xl ring-2 ring-emerald-500/60 scale-[1.03] text-left"
        >
          {renderCardInner(draggedDoc, activeDrag.currentIndex, true)}
        </div>
      )}

      {filteredCourses.length > ITEMS_PER_PAGE && (
        <DynamicPagination
          totalItems={filteredCourses.length}
          itemsPerPage={ITEMS_PER_PAGE}
          currentPage={courseHistoryPage}
          onPageChange={setCourseHistoryPage}
        />
      )}

      {/* Modale d'édition globale avec sauvegarde persistante et synchro temps réel */}
      <EditDocumentModal
        isOpen={Boolean(docToEdit)}
        doc={docToEdit}
        availableChapters={chapterFilterOptions.map((opt) => opt.label)}
        onClose={() => setDocToEdit(null)}
        onSubmitSave={handleSaveEditedDocument}
      />

      {/* Modale de confirmation avant suppression définitive */}
      {docToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Confirmer la suppression définitive
                  </h4>
                  <p className="text-xs text-slate-500">Cette action est irréversible.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDocToDelete(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 space-y-1">
              <p>Voulez-vous vraiment supprimer définitivement le document :</p>
              <p className="font-bold text-slate-900 dark:text-white truncate">
                « {docToDelete.title || docToDelete.fileName || "Document"} »
              </p>
              <p className="text-[11px] text-slate-500">
                Il sera immédiatement retiré de la liste d&apos;administration et de l&apos;espace étudiant.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDocToDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 text-xs font-bold transition cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteCourse}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              >
                <Trash2 size={14} />
                <span>{isDeleting ? "Suppression..." : "Supprimer définitivement"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDocs;
