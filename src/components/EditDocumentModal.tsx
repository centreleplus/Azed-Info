import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  X,
  Save,
  BookOpen,
  Layers,
  Users,
  Shield,
  Calendar,
  FileType,
  AlertCircle,
  Check,
  Bookmark,
  Upload,
  FileText,
  Download,
  Hash,
  RotateCcw,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { normalizePackName } from "../constants/packages";

export interface CleanDocumentUpdatePayload {
  title: string;
  module: string;
  chapterTitle: string;
  chapter: string;
  category: string;
  contentType: string;
  trimester: string;
  trimestre: string;
  submenu: string;
  fileFormat: string;
  fileType: string;
  isPremium: boolean;
  accessType: "Gratuit" | "Premium";
  allowedBadges: string[];
  allowedTiers: string[];
  target: {
    gradeLevels: string[];
    streams: string[];
    userCategories: string[];
  };
  grade: string;
  section: string;
  displayOrder?: number;
}

export interface EditDocumentModalProps {
  isOpen: boolean;
  doc: any;
  availableChapters?: string[];
  onClose: () => void;
  /** Optional legacy callback after standalone save succeeds */
  onSave?: (updatedDoc: any) => void;
  /** Preferred async save handler (supports optimistic updates & rollback in parent) */
  onSubmitSave?: (
    docId: string,
    payload: CleanDocumentUpdatePayload,
    replacementFile: File | null
  ) => Promise<any>;
}

type ModalStep = 1 | 2 | 3;

const MODAL_STEPS: Array<{ id: ModalStep; label: string; shortLabel: string }> = [
  { id: 1, label: "Infos générales", shortLabel: "Infos" },
  { id: 2, label: "Ciblage", shortLabel: "Ciblage" },
  { id: 3, label: "Accès & Fichier", shortLabel: "Accès & Fichier" }
];

const GRADE_OPTIONS = ["Tous les niveaux", "1ère", "2ème", "3ème", "4ème"];

const STREAM_OPTIONS = [
  "Toutes les filières",
  "Sciences de l'Informatique",
  "Mathématiques",
  "Sciences Expérimentales",
  "Sciences Techniques",
  "Économie & Gestion",
  "Lettres",
  "Sport",
  "Tronc Commun"
];

const BADGE_OPTIONS = [
  { id: "FREEMIUM", label: "FREEMIUM", color: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600" },
  { id: "ESSENTIEL", label: "ESSENTIEL", color: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800" },
  { id: "LIVE+", label: "LIVE+", color: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800" },
  { id: "REVISION+", label: "REVISION+", color: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800" },
  { id: "INTEGRAL", label: "INTEGRAL", color: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800" }
];

const CATEGORY_OPTIONS = [
  { value: "course", label: "Fiches & cours" },
  { value: "exercise", label: "Devoirs & Exercices" },
  { value: "exercise_corrected", label: "Zone Correction" },
  { value: "revision", label: "Révision (Live Énoncé / Replay)" },
  { value: "quiz", label: "Quiz Interactifs" }
];

const PERIOD_OPTIONS = [
  { value: "1er Trimestre", label: "1er Trimestre" },
  { value: "2ème Trimestre", label: "2ème Trimestre" },
  { value: "3ème Trimestre", label: "3ème Trimestre" },
  { value: "Énoncé Live", label: "Énoncé Live" },
  { value: "Live Enregistré", label: "Live Enregistré" },
  { value: "Période Révision", label: "Période Révision" }
];

const FORMAT_OPTIONS = [
  { value: "PDF", label: "Document PDF (.pdf)" },
  { value: "MP4", label: "Vidéo / Replay (.mp4)" },
  { value: "PNG", label: "Image PNG (.png)" },
  { value: "JPG", label: "Image JPG (.jpg)" },
  { value: "WEBP", label: "Image WEBP (.webp)" },
  { value: "PY", label: "Script Python (.py)" },
  { value: "TXT", label: "Texte / Exercice (.txt)" }
];

function hydrateCanonicalCategory(doc: any): string {
  const raw = String(doc?.contentType || doc?.category || "course")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (raw === "exercise_corrected" || raw.includes("correction")) return "exercise_corrected";
  if (raw === "exercise" || raw.includes("devoir") || raw.includes("exercice") || raw === "devoirs_exercices_fiches_cours") {
    return "exercise";
  }
  if (raw === "revision" || raw.includes("revision") || raw.includes("examen") || raw.includes("live")) {
    return "revision";
  }
  if (raw === "quiz" || raw.includes("quiz")) return "quiz";
  return "course";
}

function hydrateCanonicalPeriod(doc: any): string {
  const raw = String(doc?.trimester || doc?.trimestre || doc?.submenu || doc?.subMenu || "1er Trimestre").trim();
  const norm = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (!norm || norm === "1" || norm === "t1" || norm.startsWith("1er") || norm.includes("1ere")) return "1er Trimestre";
  if (norm === "2" || norm === "t2" || norm.startsWith("2e") || norm.includes("2eme")) return "2ème Trimestre";
  if (norm === "3" || norm === "t3" || norm.startsWith("3e") || norm.includes("3eme")) return "3ème Trimestre";
  if (norm.includes("enonce")) return "Énoncé Live";
  if (norm.includes("enregistre") || norm.includes("replay")) return "Live Enregistré";
  if (norm.includes("revision")) return "Période Révision";
  return raw;
}

function hydrateCanonicalGrade(raw: string): string {
  const clean = String(raw || "").trim();
  const norm = clean
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!norm || norm === "all" || norm === "tous" || norm.includes("tous")) return "Tous les niveaux";
  if (norm === "1" || norm.startsWith("1er") || norm.includes("1ere")) return "1ère";
  if (norm === "2" || norm.startsWith("2e") || norm.includes("2eme")) return "2ème";
  if (norm === "3" || norm.startsWith("3e") || norm.includes("3eme")) return "3ème";
  if (norm === "4" || norm.startsWith("4e") || norm.includes("4eme") || norm.includes("bac")) return "4ème";
  return clean;
}

function hydrateCanonicalStream(raw: string): string {
  const clean = String(raw || "").trim();
  const norm = clean
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!norm || norm === "all" || norm === "tous" || norm.includes("toutes les")) return "Toutes les filières";
  if (norm.includes("economie") && norm.includes("gestion")) return "Économie & Gestion";
  return clean;
}

function hydrateCanonicalChapter(doc: any): string {
  const raw = String(doc?.module || doc?.chapterTitle || doc?.chapter || "").trim();
  return raw || "Général";
}

function getStandaloneAdminHeaders(isMultipart: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    "x-user-role": "admin"
  };
  if (!isMultipart) {
    headers["Content-Type"] = "application/json";
  }
  try {
    const rawUser = localStorage.getItem("zed_user") || localStorage.getItem("user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      const uid = parsed?.id || parsed?._id || parsed?.email;
      if (uid) headers["x-user-id"] = String(uid);
      if (parsed?.role) headers["x-user-role"] = String(parsed.role).toLowerCase();
    }
  } catch {
    // Keep default admin role header
  }
  return headers;
}

export const EditDocumentModal: React.FC<EditDocumentModalProps> = ({
  isOpen,
  doc,
  availableChapters = [],
  onClose,
  onSave,
  onSubmitSave
}) => {
  const [activeStep, setActiveStep] = useState<ModalStep>(1);
  const [title, setTitle] = useState("");
  const [chapter, setChapter] = useState("");
  const [category, setCategory] = useState("course");
  const [trimester, setTrimester] = useState("1er Trimestre");
  const [fileFormat, setFileFormat] = useState("PDF");
  const [selectedGrades, setSelectedGrades] = useState<string[]>(["Tous les niveaux"]);
  const [selectedStreams, setSelectedStreams] = useState<string[]>(["Toutes les filières"]);
  const [selectedBadges, setSelectedBadges] = useState<string[]>(["FREEMIUM"]);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const docId = doc ? String(doc.id || doc._id || "").trim() : "";

  const existingFileName = useMemo(() => {
    if (!doc) return "";
    return String(
      doc.attachmentName ||
        doc.fileName ||
        (typeof doc.fileUrl === "string" && doc.fileUrl.includes("/")
          ? doc.fileUrl.split("/").pop()
          : "") ||
        ""
    ).trim();
  }, [doc]);

  const preservedDownloadsCount = useMemo(() => {
    if (!doc) return 0;
    if (typeof doc.metadata?.downloadsCount === "number") return doc.metadata.downloadsCount;
    if (typeof doc.downloadsCount === "number") return doc.downloadsCount;
    return 0;
  }, [doc]);

  const preservedDisplayOrder = useMemo(() => {
    if (!doc) return undefined;
    if (typeof doc.displayOrder === "number" && Number.isFinite(doc.displayOrder)) {
      return doc.displayOrder;
    }
    if (typeof doc.sortOrder === "number" && Number.isFinite(doc.sortOrder)) {
      return doc.sortOrder;
    }
    return undefined;
  }, [doc]);

  const chapterSuggestions = useMemo(() => {
    const base = new Set<string>(["Rappels", "Général"]);
    for (const ch of availableChapters) {
      const clean = String(ch || "").trim();
      if (clean) base.add(clean);
    }
    if (doc) {
      const cur = hydrateCanonicalChapter(doc);
      if (cur) base.add(cur);
    }
    return Array.from(base);
  }, [availableChapters, doc]);

  const formatSelectOptions = useMemo(() => {
    const exists = FORMAT_OPTIONS.some((o) => o.value === fileFormat);
    if (exists || !fileFormat) return FORMAT_OPTIONS;
    return [...FORMAT_OPTIONS, { value: fileFormat, label: `Fichier .${fileFormat.toLowerCase()}` }];
  }, [fileFormat]);

  const categoryLabel = useMemo(
    () => CATEGORY_OPTIONS.find((opt) => opt.value === category)?.label || "Fiches & cours",
    [category]
  );

  // Hydrate modal form strictly from target document on open / doc change
  useEffect(() => {
    if (!isOpen || !doc) return;

    setActiveStep(1);
    setTitle(String(doc.title || "").trim());
    setChapter(hydrateCanonicalChapter(doc));
    setCategory(hydrateCanonicalCategory(doc));
    setTrimester(hydrateCanonicalPeriod(doc));

    const fmt = String(doc.fileFormat || doc.fileType || "PDF")
      .replace(/^\./, "")
      .trim()
      .toUpperCase();
    setFileFormat(fmt === "JPEG" ? "JPG" : fmt || "PDF");

    // Grades
    const rawGrades: string[] =
      Array.isArray(doc.target?.gradeLevels) && doc.target.gradeLevels.length > 0
        ? doc.target.gradeLevels
        : Array.isArray(doc.levels) && doc.levels.length > 0
        ? doc.levels
        : doc.grade
        ? String(doc.grade).split(",").map((s: string) => s.trim()).filter(Boolean)
        : ["Tous les niveaux"];
    const hydratedGrades = Array.from(
      new Set(rawGrades.map(hydrateCanonicalGrade).filter((g) => GRADE_OPTIONS.includes(g)))
    );
    setSelectedGrades(
      hydratedGrades.length === 0 || hydratedGrades.includes("Tous les niveaux")
        ? ["Tous les niveaux"]
        : hydratedGrades
    );

    // Streams
    const rawStreams: string[] =
      Array.isArray(doc.target?.streams) && doc.target.streams.length > 0
        ? doc.target.streams
        : Array.isArray(doc.streams) && doc.streams.length > 0
        ? doc.streams
        : doc.section || doc.stream
        ? String(doc.section || doc.stream).split(",").map((s: string) => s.trim()).filter(Boolean)
        : ["Toutes les filières"];
    const hydratedStreams = Array.from(
      new Set(rawStreams.map(hydrateCanonicalStream).filter((s) => STREAM_OPTIONS.includes(s)))
    );
    setSelectedStreams(
      hydratedStreams.length === 0 || hydratedStreams.includes("Toutes les filières")
        ? ["Toutes les filières"]
        : hydratedStreams
    );

    // Badges
    const rawBadges: string[] =
      Array.isArray(doc.allowedBadges) && doc.allowedBadges.length > 0
        ? doc.allowedBadges
        : Array.isArray(doc.allowedTiers) && doc.allowedTiers.length > 0
        ? doc.allowedTiers
        : Array.isArray(doc.target?.userCategories) && doc.target.userCategories.length > 0
        ? doc.target.userCategories
        : Array.isArray(doc.accessTiers) && doc.accessTiers.length > 0
        ? doc.accessTiers
        : doc.isPremium
        ? ["ESSENTIEL"]
        : ["FREEMIUM"];
    const hydratedBadges = Array.from(
      new Set(rawBadges.map((b) => normalizePackName(String(b))).filter(Boolean))
    );
    setSelectedBadges(hydratedBadges.length > 0 ? hydratedBadges : ["FREEMIUM"]);

    setReplacementFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setErrorMsg(null);
    setIsSaving(false);

    // Subtle focus on title input
    window.setTimeout(() => {
      titleInputRef.current?.focus();
    }, 30);
  }, [isOpen, doc]);

  // Escape key to close (blocked while saving)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen || !doc) return null;

  const toggleGrade = (grade: string) => {
    if (isSaving) return;
    if (grade === "Tous les niveaux") {
      setSelectedGrades(["Tous les niveaux"]);
      return;
    }
    let next = selectedGrades.filter((g) => g !== "Tous les niveaux");
    if (next.includes(grade)) {
      next = next.filter((g) => g !== grade);
    } else {
      next = [...next, grade];
    }
    setSelectedGrades(next.length === 0 ? ["Tous les niveaux"] : next);
  };

  const toggleStream = (stream: string) => {
    if (isSaving) return;
    if (stream === "Toutes les filières") {
      setSelectedStreams(["Toutes les filières"]);
      return;
    }
    let next = selectedStreams.filter((s) => s !== "Toutes les filières");
    if (next.includes(stream)) {
      next = next.filter((s) => s !== stream);
    } else {
      next = [...next, stream];
    }
    setSelectedStreams(next.length === 0 ? ["Toutes les filières"] : next);
  };

  const toggleBadge = (badgeId: string) => {
    if (isSaving) return;
    setSelectedBadges((prev) => {
      if (prev.includes(badgeId)) {
        return prev.filter((b) => b !== badgeId);
      }
      return [...prev, badgeId];
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] || null;
    if (!picked) {
      setReplacementFile(null);
      return;
    }
    if (picked.size === 0) {
      setErrorMsg("Le fichier sélectionné est vide. Veuillez choisir un fichier valide.");
      setReplacementFile(null);
      e.target.value = "";
      return;
    }
    setErrorMsg(null);
    setReplacementFile(picked);
    const ext = picked.name.split(".").pop()?.toUpperCase();
    if (ext && ext.length <= 8) {
      setFileFormat(ext === "JPEG" ? "JPG" : ext);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setActiveStep(1);
      setErrorMsg("Le titre du document est obligatoire.");
      window.setTimeout(() => titleInputRef.current?.focus(), 30);
      return;
    }
    if (cleanTitle.length > 300) {
      setActiveStep(1);
      setErrorMsg("Le titre ne doit pas dépasser 300 caractères.");
      window.setTimeout(() => titleInputRef.current?.focus(), 30);
      return;
    }
    if (selectedBadges.length === 0) {
      setActiveStep(3);
      setErrorMsg("Veuillez sélectionner au moins un badge d'accès autorisé.");
      return;
    }
    if (!docId) {
      setErrorMsg("Identifiant du document introuvable. Veuillez actualiser la page.");
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);

    const resolvedCategoryLabel =
      CATEGORY_OPTIONS.find((opt) => opt.value === category)?.label || "Fiches & cours";
    const cleanChapter = chapter.trim() || "Général";
    const normalizedGrades =
      selectedGrades.length === 0 || selectedGrades.includes("Tous les niveaux")
        ? ["Tous les niveaux"]
        : selectedGrades;
    const normalizedStreams =
      selectedStreams.length === 0 || selectedStreams.includes("Toutes les filières")
        ? ["Toutes les filières"]
        : selectedStreams;
    const isPremium = !selectedBadges.includes("FREEMIUM");
    const cleanFmt = (fileFormat || "PDF").replace(/^\./, "").trim().toUpperCase() || "PDF";

    // Explicit sanitized payload — NEVER spread raw UI object
    const cleanPayload: CleanDocumentUpdatePayload = {
      title: cleanTitle,
      module: cleanChapter,
      chapterTitle: cleanChapter,
      chapter: cleanChapter,
      category: resolvedCategoryLabel,
      contentType: category,
      trimester,
      trimestre: trimester,
      submenu: trimester,
      fileFormat: cleanFmt,
      fileType: cleanFmt.toLowerCase(),
      isPremium,
      accessType: isPremium ? "Premium" : "Gratuit",
      allowedBadges: selectedBadges,
      allowedTiers: selectedBadges,
      target: {
        gradeLevels: normalizedGrades,
        streams: normalizedStreams,
        userCategories: selectedBadges
      },
      grade: normalizedGrades.join(", "),
      section: normalizedStreams.join(", "),
      ...(preservedDisplayOrder !== undefined ? { displayOrder: preservedDisplayOrder } : {})
    };

    try {
      if (onSubmitSave) {
        await onSubmitSave(docId, cleanPayload, replacementFile);
        onClose();
        return;
      }

      // Standalone fallback (if modal used outside AdminDocs)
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
          headers: getStandaloneAdminHeaders(true),
          body: formData
        });
      } else {
        res = await fetch(`/api/documents/${encodeURIComponent(docId)}`, {
          method: "PATCH",
          headers: getStandaloneAdminHeaders(false),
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
        const serverErr =
          parsed?.error ||
          parsed?.message ||
          (res.status === 404
            ? "Document introuvable sur le serveur (404)."
            : res.status === 403
            ? "Droits administrateur requis pour modifier ce document (403)."
            : res.status === 415
            ? "Format de requête ou de fichier non supporté (415)."
            : `Échec de la sauvegarde serveur (HTTP ${res.status}).`);
        throw new Error(serverErr);
      }

      if (!parsed || typeof parsed !== "object") {
        throw new Error("Réponse invalide reçue du serveur lors de la sauvegarde.");
      }

      const confirmedDoc = parsed.document || parsed;
      if (onSave) {
        onSave(confirmedDoc);
      }
      onClose();
    } catch (err: any) {
      // Keep modal open and preserve admin's draft on any failure
      setErrorMsg(
        err?.message || "Erreur réseau lors de l'enregistrement. Vos modifications sont conservées."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const goToPrevStep = () => {
    if (isSaving) return;
    setActiveStep((prev) => (prev > 1 ? ((prev - 1) as ModalStep) : 1));
  };

  const goToNextStep = () => {
    if (isSaving) return;
    setActiveStep((prev) => (prev < 3 ? ((prev + 1) as ModalStep) : 3));
  };

  const gradeSummary = selectedGrades.includes("Tous les niveaux")
    ? "Tous niveaux"
    : selectedGrades.join(", ");

  const streamSummary = selectedStreams.includes("Toutes les filières")
    ? "Toutes filières"
    : selectedStreams.length === 1
    ? selectedStreams[0]
    : `${selectedStreams.length} filières`;

  const badgeSummary =
    selectedBadges.length > 0 ? selectedBadges.join(", ") : "Aucun badge";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-doc-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div className="relative bg-white dark:bg-slate-900 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 text-left">
        {/* Barre shimmer locale discrète pendant la sauvegarde */}
        {isSaving && (
          <div className="absolute top-0 inset-x-0 h-1 bg-emerald-100 dark:bg-emerald-950 overflow-hidden z-20">
            <div className="h-full w-1/2 bg-gradient-to-r from-emerald-400 via-emerald-600 to-teal-400 animate-pulse" />
          </div>
        )}

        {/* Header fixe (shrink-0) */}
        <div className="shrink-0 bg-slate-50/80 dark:bg-slate-950/70 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-3.5 pb-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 flex items-center justify-center shrink-0">
                <BookOpen size={17} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3
                    id="edit-doc-modal-title"
                    className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate"
                  >
                    Modifier le document
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    Étape {activeStep}/3
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Sauvegarde globale en base de données et synchronisation immédiate élèves.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              aria-label="Fermer la fenêtre de modification"
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          {/* Barre d'étapes / onglets compacte */}
          <div
            role="tablist"
            aria-label="Étapes d'édition du document"
            className="grid grid-cols-3 gap-1.5 px-5 sm:px-6 pb-3"
          >
            {MODAL_STEPS.map((step) => {
              const isActive = activeStep === step.id;
              const isPast = activeStep > step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  disabled={isSaving}
                  onClick={() => setActiveStep(step.id)}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold border transition whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                    isActive
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                      : isPast
                      ? "bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/50"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                  }`}
                >
                  <span
                    className={`w-4.5 h-4.5 rounded-full text-[10px] font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                      isActive
                        ? "bg-white/20 text-white"
                        : isPast
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {isPast ? <Check size={10} strokeWidth={3} /> : step.id}
                  </span>
                  <span className="hidden sm:inline truncate">{step.label}</span>
                  <span className="sm:hidden truncate">{step.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Corps scrollable (flex-1 overflow-y-auto px-6 py-4) */}
        <form
          id="edit-document-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4"
        >
          {/* Input fichier conservé monté pour la référence fileInputRef */}
          <input
            ref={fileInputRef}
            type="file"
            disabled={isSaving}
            onChange={handleFileChange}
            className="hidden"
            id="edit-doc-replacement-file"
          />

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-xl border border-rose-200 dark:border-rose-800/70"
            >
              <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <div className="flex-1 space-y-0.5">
                <p className="font-bold">Impossible d&apos;enregistrer les modifications</p>
                <p className="font-medium opacity-95">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* ÉTAPE 1 — Infos générales */}
          {activeStep === 1 && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="edit-doc-title"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Titre du document <span className="text-rose-500">*</span>
                </label>
                <input
                  ref={titleInputRef}
                  id="edit-doc-title"
                  type="text"
                  value={title}
                  maxLength={300}
                  disabled={isSaving}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex : Les structures de données avancées..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition disabled:opacity-60"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="edit-doc-chapter"
                  className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  <Bookmark size={12} className="text-amber-500" />
                  <span>Chapitre / Module</span>
                </label>
                <input
                  id="edit-doc-chapter"
                  type="text"
                  list="edit-doc-chapters-list"
                  value={chapter}
                  maxLength={180}
                  disabled={isSaving}
                  onChange={(e) => setChapter(e.target.value)}
                  placeholder="Ex : Rappels, Les tris et les recherches, La récursivité..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition disabled:opacity-60"
                />
                <datalist id="edit-doc-chapters-list">
                  {chapterSuggestions.map((ch) => (
                    <option key={ch} value={ch} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="edit-doc-category"
                    className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                  >
                    <Layers size={12} className="text-indigo-500" />
                    <span>Catégorie</span>
                  </label>
                  <select
                    id="edit-doc-category"
                    value={category}
                    disabled={isSaving}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 disabled:opacity-60"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-doc-period"
                    className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                  >
                    <Calendar size={12} className="text-sky-500" />
                    <span>Période / Sous-menu</span>
                  </label>
                  <select
                    id="edit-doc-period"
                    value={trimester}
                    disabled={isSaving}
                    onChange={(e) => setTrimester(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 disabled:opacity-60"
                  >
                    {PERIOD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-doc-format"
                    className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                  >
                    <FileType size={12} className="text-purple-500" />
                    <span>Format</span>
                  </label>
                  <select
                    id="edit-doc-format"
                    value={fileFormat}
                    disabled={isSaving}
                    onChange={(e) => setFileFormat(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 disabled:opacity-60"
                  >
                    {formatSelectOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ÉTAPE 2 — Ciblage (Niveaux & Filières) */}
          {activeStep === 2 && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                    <Users size={12} className="text-blue-500" />
                    <span>Niveaux scolaires ciblés</span>
                  </label>
                  <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                    {gradeSummary}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {GRADE_OPTIONS.map((grade) => {
                    const isSelected = selectedGrades.includes(grade);
                    return (
                      <button
                        key={grade}
                        type="button"
                        disabled={isSaving}
                        onClick={() => toggleGrade(grade)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                          isSelected
                            ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                            : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-300"
                        }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={3} />}
                        <span>{grade}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                    <Users size={12} className="text-emerald-500" />
                    <span>Filières / Sections ciblées</span>
                  </label>
                  <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                    {streamSummary}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STREAM_OPTIONS.map((stream) => {
                    const isSelected = selectedStreams.includes(stream);
                    return (
                      <button
                        key={stream}
                        type="button"
                        disabled={isSaving}
                        onClick={() => toggleStream(stream)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                          isSelected
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                            : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-300"
                        }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={3} />}
                        <span>{stream}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ÉTAPE 3 — Accès, Fichier & Options */}
          {activeStep === 3 && (
            <div className="space-y-4">
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
                  <Shield size={12} className="text-emerald-600" />
                  <span>
                    Badges d&apos;accès autorisés <span className="text-rose-500">*</span>
                  </span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {BADGE_OPTIONS.map((b) => {
                    const isSelected = selectedBadges.includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        disabled={isSaving}
                        onClick={() => toggleBadge(b.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                          isSelected
                            ? `${b.color} ring-2 ring-offset-1 ring-emerald-500 dark:ring-offset-slate-900 shadow-2xs`
                            : "bg-slate-50 dark:bg-slate-800/60 text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={3} />}
                        <span>{b.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Support conservé + remplacement optionnel */}
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText size={15} className="text-slate-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                        Support attaché (conservé automatiquement)
                      </p>
                      <p
                        className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[320px]"
                        title={existingFileName || "Aucun nom de fichier"}
                      >
                        {replacementFile
                          ? `Nouveau fichier : ${replacementFile.name}`
                          : existingFileName || "Fichier existant conservé"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {replacementFile ? (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => {
                          setReplacementFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition cursor-pointer"
                      >
                        <RotateCcw size={12} />
                        <span>Annuler le remplacement</span>
                      </button>
                    ) : (
                      <label
                        htmlFor="edit-doc-replacement-file"
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 hover:text-emerald-700 transition cursor-pointer ${
                          isSaving ? "opacity-50 pointer-events-none" : ""
                        }`}
                      >
                        <Upload size={12} />
                        <span>Remplacer le fichier</span>
                      </label>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Download size={11} />
                    <span>{preservedDownloadsCount} téléchargements conservés</span>
                  </span>
                  {preservedDisplayOrder !== undefined && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Hash size={11} />
                      <span>Position #{preservedDisplayOrder + 1} conservée</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Récapitulatif compact sur une ligne */}
              <div
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/50 text-[11px] text-slate-700 dark:text-slate-300"
                title={`${title.trim() || "Sans titre"} · ${categoryLabel} · ${trimester} · ${gradeSummary} · ${badgeSummary}`}
              >
                <span className="font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                  Récap :
                </span>
                <span className="truncate font-medium">
                  {title.trim() || "Sans titre"} · {categoryLabel} · {trimester} · {gradeSummary} · {badgeSummary}
                </span>
              </div>
            </div>
          )}
        </form>

        {/* Footer fixe (shrink-0) */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-5 sm:px-6 py-3.5 bg-slate-50/80 dark:bg-slate-950/70 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2">
            {activeStep === 1 ? (
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                Annuler
              </button>
            ) : (
              <button
                type="button"
                disabled={isSaving}
                onClick={goToPrevStep}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <ChevronLeft size={14} />
                <span>Précédent</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeStep < 3 && (
              <button
                type="button"
                disabled={isSaving}
                onClick={goToNextStep}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 rounded-xl transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <span>Suivant</span>
                <ChevronRight size={14} />
              </button>
            )}

            <button
              type="submit"
              form="edit-document-form"
              disabled={isSaving}
              className="relative overflow-hidden px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              {isSaving && (
                <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-pulse" />
              )}
              <Save size={14} className="relative z-10 shrink-0" />
              <span className="relative z-10 hidden sm:inline">
                {isSaving ? "Enregistrement..." : "Enregistrer les modifications"}
              </span>
              <span className="relative z-10 sm:hidden">
                {isSaving ? "Enregistrement..." : "Enregistrer"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

