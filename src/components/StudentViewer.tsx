import React, { useEffect, useState, useMemo } from "react";
import {
  ShieldCheck,
  FileText,
  Code,
  BookOpen,
  Lock,
  Video,
  Image as ImageIcon,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  AlertCircle,
} from "lucide-react";
import { extractYouTubeId, getYouTubeEmbedUrl } from "../lib/youtube";
import { ExerciseItem } from "./ExerciceDetailModal";
import BackButton from "./BackButton";
import {
  isDocumentAllowedForStudent,
  getStudentActiveTier,
  getFileAccessUrl,
  resolveDocumentMediaInfo,
  verifyDocumentIntegrity,
} from "../utils/documentAccess";
import { normalizeBadgeName } from "../config/badges";
import { extractCanonicalDocBadges, hasBadgeAccess } from "../utils/badgePolicy";
import { getActiveUserSynced, ZED_BADGE_EVENT, ZED_BADGE_SYNC_EVENT } from "./AuthContext";
import { ZED_USER_DATA_SYNCED_EVENT } from "../services/UserService";
import ShimmerSkeleton from "./ui/ShimmerSkeleton";

export interface StudentViewerProps {
  exercise?: ExerciseItem | null;
  resourceId?: string;
  onBack?: () => void;
  isPremiumUser?: boolean;
  currentUser?: any;
  userPlan?: string;
  onRedirectToOffers?: () => void;
}

export type DocumentViewerProps = StudentViewerProps;

export const StudentViewer: React.FC<StudentViewerProps> = ({
  exercise: initialExercise,
  resourceId,
  onBack,
  isPremiumUser = false,
  currentUser,
  userPlan,
  onRedirectToOffers
}) => {
  const [exercise, setExercise] = useState<ExerciseItem | null>(initialExercise || null);
  const [loading, setLoading] = useState<boolean>(!initialExercise && !!resourceId);
  const [redirectCountdown, setRedirectCountdown] = useState<number>(5);
  const [fetchedText, setFetchedText] = useState<string>("");
  const [loadingText, setLoadingText] = useState<boolean>(false);
  const [textError, setTextError] = useState<string>("");
  const [imgError, setImgError] = useState<boolean>(false);
  const [imgRetryKey, setImgRetryKey] = useState<number>(0);
  const [imgZoomed, setImgZoomed] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<boolean>(false);

  useEffect(() => {
    if (initialExercise) {
      setExercise(initialExercise);
      setLoading(false);
    }
    setFetchedText("");
    setTextError("");
    setImgError(false);
    setImgZoomed(false);
    setVideoError(false);
  }, [initialExercise, resourceId]);

  const [badgeSyncTick, setBadgeSyncTick] = useState<number>(0);

  useEffect(() => {
    const onBadgeChange = () => setBadgeSyncTick((n) => n + 1);
    const onRealtime = (e: Event) => {
      const msg = (e as CustomEvent)?.detail;
      const t = String(msg?.type || "").toUpperCase();
      if (t === "USER_BADGE_UPDATED" || t === "ENTITLEMENT_SYNC" || t === "ACCOUNT_UPDATED" || t === "USER_UPDATED") {
        onBadgeChange();
      }
    };
    window.addEventListener("user-badge-updated", onBadgeChange);
    window.addEventListener(ZED_BADGE_EVENT, onBadgeChange);
    window.addEventListener(ZED_BADGE_SYNC_EVENT, onBadgeChange);
    window.addEventListener(ZED_USER_DATA_SYNCED_EVENT, onBadgeChange);
    window.addEventListener("realtime-event", onRealtime);
    return () => {
      window.removeEventListener("user-badge-updated", onBadgeChange);
      window.removeEventListener(ZED_BADGE_EVENT, onBadgeChange);
      window.removeEventListener(ZED_BADGE_SYNC_EVENT, onBadgeChange);
      window.removeEventListener(ZED_USER_DATA_SYNCED_EVENT, onBadgeChange);
      window.removeEventListener("realtime-event", onRealtime);
    };
  }, []);

  const effectiveUser = useMemo(() => {
    const synced = getActiveUserSynced();
    const base = currentUser || synced;
    if (base) {
      return synced ? { ...base, ...synced } : base;
    }
    return {
      role: "student",
      subscriptionPlan: userPlan,
      accountType: isPremiumUser ? "premium" : "freemium"
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, userPlan, isPremiumUser, badgeSyncTick]);

  // Gestion dynamique et universelle du bouton « Retour »
  const handleBack = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (onBack) {
      onBack();
      return;
    }
    try {
      const stored = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("lastStudentTab") : null;
      if (stored && !stored.includes("viewer")) {
        const target = stored === "cours" ? "student/courses" : stored;
        window.location.hash = `#/${target}`;
        return;
      }
    } catch {
      // ignore
    }
    window.location.hash = "#/student/courses";
  };

  const handleGoToOffers = () => {
    if (onRedirectToOffers) {
      onRedirectToOffers();
    } else {
      window.location.hash = "#/student/offers";
    }
  };

  // Fetch document metadata & UTF-8 content if resourceId was provided without exercise object
  useEffect(() => {
    if (!initialExercise && resourceId) {
      let cancelled = false;
      setLoading(true);
      fetch(`/api/courses/code/${encodeURIComponent(resourceId)}`)
        .then((res) => {
          if (!res.ok) throw new Error("Impossible de charger le document");
          return res.json();
        })
        .then((data) => {
          if (cancelled) return;
          const media = resolveDocumentMediaInfo(data);
          setExercise({
            ...data,
            id: data.id || resourceId,
            title: data.title || "Document Pédagogique",
            filename: data.filename || data.fileName || data.attachmentName || `${resourceId}.${media.extension}`,
            attachmentName: data.attachmentName || data.fileName || data.filename,
            textContent: data.textContent || data.code || data.content || "",
            solutionCode: data.solutionCode || (media.isPython ? data.code : "") || "",
            videoUrl: media.url,
            fileUrl: media.url,
            supportUrl: media.url,
            fileType: media.extension,
            fileFormat: media.fileFormat,
            extension: media.extension,
            mimeType: media.mimeType,
            isPremium: data.isPremium,
            allowedBadges: data.allowedBadges || data.allowedTiers,
            targetAudience: data.targetAudience,
            targetTiers: data.targetTiers,
            allowedTiers: data.allowedTiers,
          });
        })
        .catch(() => {
          if (cancelled) return;
          const directUrl = (resourceId.startsWith("/uploads/") || resourceId.startsWith("http")) ? resourceId : "";
          const media = resolveDocumentMediaInfo({ id: resourceId, fileUrl: directUrl, filename: resourceId });
          setExercise({
            id: resourceId,
            title: "Support Pédagogique d'Apprentissage",
            filename: media.fileName || `document.${media.extension}`,
            fileUrl: directUrl,
            fileType: media.extension,
            fileFormat: media.fileFormat,
            extension: media.extension,
            mimeType: media.mimeType,
            textContent: "",
          });
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }
  }, [initialExercise, resourceId]);

  // Keyboard anti-copy protection (Ctrl+C, Ctrl+U, Ctrl+S, Ctrl+A, Ctrl+P, F12)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrCmd = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (
        (isCtrlOrCmd && ['c', 'u', 's', 'a', 'p', 'x'].includes(key)) ||
        e.key === 'F12' ||
        (isCtrlOrCmd && e.shiftKey && ['i', 'j', 'c'].includes(key))
      ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  const activeEx = exercise || initialExercise;
  const isStaff = String(effectiveUser?.role || "student").toLowerCase() !== "student";
  const isAllowed =
    !activeEx ||
    isStaff ||
    (!Boolean((activeEx as any).isLocked) &&
      isDocumentAllowedForStudent(activeEx, effectiveUser) &&
      hasBadgeAccess(getStudentActiveTier(effectiveUser), extractCanonicalDocBadges(activeEx)));

  const mediaInfo = useMemo(() => {
    const fallbackUrl = resourceId && (resourceId.startsWith("/uploads/") || resourceId.startsWith("http")) ? resourceId : "";
    return resolveDocumentMediaInfo(activeEx || { id: resourceId, fileUrl: fallbackUrl });
  }, [activeEx, resourceId]);

  const fileUrl = useMemo(() => {
    if (activeEx) {
      const resolved = getFileAccessUrl(activeEx);
      if (resolved) return resolved;
    }
    return mediaInfo.url || (resourceId && (resourceId.startsWith("/uploads/") || resourceId.startsWith("http")) ? resourceId : "");
  }, [activeEx, mediaInfo.url, resourceId]);

  useEffect(() => {
    if (activeEx) {
      verifyDocumentIntegrity(activeEx, "StudentViewer");
    }
  }, [activeEx]);

  // Safeguard: If a genuine PDF resource lands in StudentViewer, open native PDF in _blank and return back
  useEffect(() => {
    if (activeEx && mediaInfo.isPdf) {
      const targetPdfUrl = fileUrl || (activeEx.id ? `/api/courses/pdf/${activeEx.id}` : "");
      if (targetPdfUrl) {
        window.open(targetPdfUrl, "_blank", "noopener,noreferrer");
      }
      handleBack();
    }
  }, [activeEx, mediaInfo.isPdf, fileUrl]);

  // Auto-fetch UTF-8 source content for Python (.py) or Text (.txt) documents when not already inline
  const inlineTextContent = useMemo(() => {
    if (!activeEx) return "";
    if (mediaInfo.isPython) {
      return activeEx.solutionCode || activeEx.textContent || "";
    }
    if (mediaInfo.isText) {
      return activeEx.textContent || activeEx.solutionCode || "";
    }
    return "";
  }, [activeEx, mediaInfo.isPython, mediaInfo.isText]);

  useEffect(() => {
    if (!activeEx || !isAllowed || !(mediaInfo.isPython || mediaInfo.isText) || inlineTextContent.trim().length > 0) {
      return;
    }
    let cancelled = false;
    setLoadingText(true);
    setTextError("");

    const loadUtf8Content = async () => {
      try {
        if (activeEx.id) {
          const apiRes = await fetch(`/api/courses/code/${encodeURIComponent(String(activeEx.id))}`);
          if (apiRes.ok) {
            const payload = await apiRes.json();
            const textFromApi = String(payload?.code || payload?.solutionCode || payload?.textContent || "");
            if (textFromApi.length > 0) {
              if (!cancelled) setFetchedText(textFromApi);
              return;
            }
          }
        }
        if (fileUrl && (fileUrl.startsWith("/uploads/") || /^https?:\/\//i.test(fileUrl))) {
          const directRes = await fetch(fileUrl);
          if (directRes.ok) {
            const buffer = await directRes.arrayBuffer();
            const decoded = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
            if (!cancelled) setFetchedText(decoded);
            return;
          }
        }
        if (!cancelled && activeEx.description) {
          setFetchedText(activeEx.description);
        } else if (!cancelled) {
          setTextError("Impossible de charger le contenu texte de ce document.");
        }
      } catch {
        if (!cancelled) {
          setTextError("Impossible de charger le contenu du fichier. Vérifiez votre connexion et réessayez.");
        }
      } finally {
        if (!cancelled) setLoadingText(false);
      }
    };

    loadUtf8Content();
    return () => {
      cancelled = true;
    };
  }, [activeEx, isAllowed, mediaInfo.isPython, mediaInfo.isText, inlineTextContent, fileUrl]);

  useEffect(() => {
    if (!loading && activeEx && !isAllowed) {
      const timer = setInterval(() => {
        setRedirectCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleGoToOffers();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [loading, activeEx, isAllowed]);

  const isTechnicalFilename = (str?: string | null): boolean => {
    if (!str) return true;
    const s = str.trim().toLowerCase();
    if (/\.(jpg|jpeg|png|webp|gif|svg|pdf|txt|py|mp4|webm|mov|doc|docx)$/i.test(s)) {
      return true;
    }
    if (["document", "document.txt", "exercice.py", "image", "file", "support", "document d'apprentissage"].includes(s)) {
      return true;
    }
    return false;
  };

  const hasCleanTitle = Boolean(activeEx?.title && !isTechnicalFilename(activeEx.title));
  const cleanTitle = hasCleanTitle
    ? activeEx!.title
    : (activeEx?.module && activeEx.module !== "Général" ? `Support : ${activeEx.module}` : "Support de Cours");
  const title = cleanTitle;
  const moduleName = activeEx?.chapterTitle || activeEx?.module || activeEx?.type || "Général";

  const isImage = mediaInfo.isImage;
  const imageExt = mediaInfo.fileFormat || "PNG";
  const isVideo = mediaInfo.isVideo;
  const isPython = mediaInfo.isPython;
  const youtubeId = isVideo ? extractYouTubeId(fileUrl) : null;
  const youtubeEmbedUrl = youtubeId ? getYouTubeEmbedUrl(fileUrl) : null;

  const rawText = inlineTextContent || fetchedText || activeEx?.description || "";

  const requiredAudiences = (activeEx?.allowedBadges && activeEx.allowedBadges.length > 0)
    ? activeEx.allowedBadges
    : (activeEx?.targetAudience && activeEx.targetAudience.length > 0)
    ? activeEx.targetAudience
    : (activeEx?.targetTiers && activeEx.targetTiers.length > 0)
    ? activeEx.targetTiers
    : (activeEx?.allowedTiers && activeEx.allowedTiers.length > 0)
    ? activeEx.allowedTiers
    : [activeEx?.requiredBadge || (activeEx?.isPremium ? "Essentiel" : "Freemium")];

  const studentTier = normalizeBadgeName(getStudentActiveTier(effectiveUser));

  return (
    <div 
      className="w-full relative z-0 text-slate-800 select-none font-sans py-2"
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      style={{
        userSelect: 'none',
        WebkitUserSelect: 'none',
        MozUserSelect: 'none',
        msUserSelect: 'none',
      }}
    >
      {/* Subheader Toolbar & Mode Lecture Seule Banner with Safe Stacking Context */}
      <header className="bg-white border border-slate-200 rounded-2xl p-4 sm:px-6 shadow-xs relative z-10 flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-4 min-w-0">
          <BackButton onClick={handleBack} label="Retour" />

          <div className="h-6 w-px bg-slate-200 hidden sm:block shrink-0" />

          <div className="min-w-0">
            {/* Breadcrumb Navigation */}
            <nav aria-label="Fil d'Ariane" className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-500 mb-1.5 flex-wrap font-medium">
              <button
                type="button"
                onClick={() => { window.location.hash = "#/student/dashboard"; }}
                className="hover:text-emerald-600 transition-colors cursor-pointer"
              >
                Espace Élève
              </button>
              <ChevronRight size={12} className="text-slate-400 shrink-0" />
              <button
                type="button"
                onClick={handleBack}
                className="hover:text-emerald-600 transition-colors cursor-pointer"
              >
                {isVideo ? "Vidéos & Cours" : moduleName ? `Chapitre : ${moduleName}` : "Supports de Cours"}
              </button>
              <ChevronRight size={12} className="text-slate-400 shrink-0" />
              <span className="text-slate-800 font-bold truncate max-w-[180px] sm:max-w-[320px]">
                {title}
              </span>
            </nav>

            <div className="flex items-center gap-2 flex-wrap">
              <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                isImage
                  ? "bg-purple-50 text-purple-700 border border-purple-200"
                  : isVideo
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : isPython 
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-blue-50 text-blue-700 border border-blue-200"
              }`}>
                {isImage ? <ImageIcon size={11} /> : isVideo ? <Video size={11} /> : isPython ? <Code size={11} /> : <FileText size={11} />}
                <span>
                  {isImage
                    ? `IMAGE (.${imageExt})`
                    : isVideo
                    ? `VIDÉO (.${mediaInfo.fileFormat || "MP4"})`
                    : isPython
                    ? "CODE PYTHON (.PY)"
                    : `DOCUMENT (.${mediaInfo.fileFormat || "TXT"})`}
                </span>
              </span>

              {moduleName && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full truncate">
                  <BookOpen size={10} />
                  <span>Chapitre : {moduleName}</span>
                </span>
              )}

              {activeEx?.isPremium && (
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  <Lock size={10} />
                  <span>PREMIUM</span>
                </span>
              )}
            </div>

            <h1 className="text-base sm:text-lg font-bold text-slate-900 mt-1 line-clamp-1">
              {title}
            </h1>
          </div>
        </div>

        {/* Protected Read-Only Badge + Optional Image Zoom */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {isImage && fileUrl && !imgError && (
            <button
              type="button"
              onClick={() => setImgZoomed((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              {imgZoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
              <span>{imgZoomed ? "Ajuster à l'écran" : "Taille réelle (100%)"}</span>
            </button>
          )}
          <div className="flex items-center gap-2 text-amber-800 bg-amber-50 px-3.5 py-1.5 rounded-full border border-amber-200 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0"/>
            <span>Mode Lecture Seule Protégé</span>
          </div>
        </div>
      </header>

      {/* Main Container - Natural Page Scroll without Height Restrictions */}
      <main className="w-full max-w-5xl mx-auto">
        {loading ? (
          <ShimmerSkeleton variant="viewer" />
        ) : !isAllowed ? (
          /* ACCÈS RESTREINT - UPGRADE PROMPT BANNER & DIRECT URL PROTECTION */
          <div className="bg-white border-2 border-amber-300 rounded-3xl shadow-xl overflow-hidden p-8 sm:p-12 text-center max-w-2xl mx-auto my-6 space-y-6">
            <div className="w-20 h-20 bg-gradient-to-tr from-amber-100 to-amber-200 text-amber-700 rounded-3xl flex items-center justify-center mx-auto shadow-inner border border-amber-300">
              <ShieldAlert className="w-10 h-10 stroke-[2.2]" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-100/80 text-amber-900 rounded-full text-[11px] font-black uppercase tracking-wider">
                <Lock className="w-3 h-3" />
                <span>Ressource Réservée aux Abonnés</span>
              </div>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                Accès non autorisé pour ce contenu
              </h2>
              <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                Ce document pédagogique (<span className="font-bold text-slate-800">{title}</span>) nécessite un forfait spécifique.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-2 max-w-md mx-auto text-left">
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 font-semibold">Votre offre actuelle :</span>
                <span className="font-black px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-800 uppercase tracking-wider text-[10px]">
                  {studentTier}
                </span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-slate-500 font-semibold">Offres autorisées :</span>
                <div className="flex flex-wrap gap-1 justify-end">
                  {requiredAudiences.map((aud) => (
                    <span key={aud} className="font-black px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px]">
                      {normalizeBadgeName(aud)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleGoToOffers}
                className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-xs font-black shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <Sparkles className="w-4 h-4 text-emerald-200" />
                <span>Découvrir les Offres & Mettre à Niveau</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              
              <button
                type="button"
                onClick={handleBack}
                className="w-full sm:w-auto px-5 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Retourner aux documents
              </button>
            </div>

            <p className="text-[11px] text-slate-400 font-medium">
              Redirection automatique vers les offres dans <span className="font-black text-slate-700">{redirectCountdown}s</span>...
            </p>
          </div>
        ) : (
          <div 
            className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden select-none"
            onContextMenu={(e) => e.preventDefault()}
            onCopy={(e) => e.preventDefault()}
            onCut={(e) => e.preventDefault()}
            style={{
              userSelect: 'none',
              WebkitUserSelect: 'none',
              MozUserSelect: 'none',
              msUserSelect: 'none',
            }}
          >
            {/* Titre personnalisé propre uniquement s'il existe et n'est pas un nom de fichier technique */}
            {hasCleanTitle && (
              <div className="px-6 py-4 border-b border-slate-100 bg-white">
                <h2 className="text-lg sm:text-xl font-bold text-gray-800">{activeEx?.title}</h2>
              </div>
            )}

            {/* Document Body: Native Uncropped Image, Direct HTML5 / YouTube Video, UTF-8 Python, or Text */}
            {isImage ? (
              <div className={`viewer-content w-full flex items-center justify-center p-4 sm:p-8 bg-slate-50/70 min-h-[50vh] ${imgZoomed ? "overflow-auto" : "overflow-hidden"}`}>
                {fileUrl && !imgError ? (
                  <img
                    key={`${fileUrl}-${imgRetryKey}`}
                    src={fileUrl}
                    alt={hasCleanTitle ? activeEx?.title : "Document pédagogique"}
                    loading="eager"
                    decoding="sync"
                    onError={() => setImgError(true)}
                    onLoad={() => setImgError(false)}
                    className={
                      imgZoomed
                        ? "max-w-none w-auto h-auto rounded-lg shadow-sm"
                        : "max-w-full max-h-[78vh] w-auto h-auto object-contain rounded-lg shadow-sm"
                    }
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="p-8 text-center text-slate-500 space-y-3">
                    <ImageIcon className="w-12 h-12 text-slate-300 mx-auto" />
                    <p className="font-bold text-sm text-slate-700">
                      {fileUrl ? "Erreur de chargement de l'image" : "Image non disponible"}
                    </p>
                    {fileUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setImgError(false);
                          setImgRetryKey((k) => k + 1);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Réessayer</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : isVideo ? (
              <div className="w-full max-w-4xl mx-auto aspect-video bg-black rounded-2xl overflow-hidden shadow-lg border border-slate-800 flex items-center justify-center my-6">
                {youtubeEmbedUrl ? (
                  <iframe
                    src={youtubeEmbedUrl}
                    title={title}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                ) : fileUrl && !videoError ? (
                  <video
                    src={fileUrl}
                    controls
                    playsInline
                    preload="metadata"
                    controlsList="nodownload"
                    onError={() => setVideoError(true)}
                    className="w-full h-full object-contain bg-black"
                  >
                    Votre navigateur ne supporte pas la lecture vidéo intégrée.
                  </video>
                ) : (
                  <div className="p-8 text-center text-slate-300 space-y-2">
                    <Video className="w-12 h-12 text-slate-500 mx-auto" />
                    <p className="text-sm font-bold">Source vidéo indisponible</p>
                    {fileUrl && videoError && (
                      <button
                        type="button"
                        onClick={() => setVideoError(false)}
                        className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Réessayer</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : isPython ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-x-auto m-4">
                {loadingText ? (
                  <ShimmerSkeleton variant="viewer" />
                ) : textError && !rawText ? (
                  <div className="flex items-center gap-2 text-rose-600 text-xs font-semibold py-4">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{textError}</span>
                  </div>
                ) : (
                  <pre className="font-mono text-xs sm:text-[13px] text-slate-800 leading-relaxed whitespace-pre tab-size-4">
                    <code>{rawText || "# Aucun code source disponible pour ce document."}</code>
                  </pre>
                )}
              </div>
            ) : (
              <article className="p-6 sm:p-10 font-sans bg-white text-slate-800 text-sm sm:text-base leading-relaxed whitespace-pre-wrap break-words border-b border-slate-100">
                {loadingText ? (
                  <ShimmerSkeleton variant="viewer" />
                ) : textError && !rawText ? (
                  <div className="flex items-center gap-2 text-rose-600 text-xs font-semibold py-4">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{textError}</span>
                  </div>
                ) : (
                  rawText || "Contenu du document non disponible."
                )}
              </article>
            )}

            {/* Footer Notice */}
            <div className="bg-slate-50 p-4 text-center text-xs text-slate-500 font-medium border-t border-slate-100">
              A-Zed Info — Document à usage exclusivement pédagogique. Reproduction et diffusion strictement interdites.
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export const DocumentViewerPage = StudentViewer;
export const DocumentViewer = StudentViewer;
export default StudentViewer;

