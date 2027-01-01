import React from "react";
import { Lock, FileText, Code, BookOpen, Video, Image as ImageIcon } from "lucide-react";
import { ExerciseItem } from "./ExerciceDetailModal";
import { getFileAccessUrl, handleViewDocument, resolveDocumentMediaInfo } from "../utils/documentAccess";
import { extractCanonicalDocBadges, hasBadgeAccess, resolveUserCanonicalBadge } from "../utils/badgePolicy";
import { getActiveUserSynced } from "./AuthContext";
import { BADGE_COLORS } from "../constants/packages";

interface ResourceCardProps {
  key?: string;
  item: ExerciseItem;
  onOpenDetails: (item: ExerciseItem) => void;
  onOpenResource: (item: ExerciseItem) => void;
  isPremiumUser?: boolean;
  userRole?: string;
  userBadge?: string;
  onGoToShop?: () => void;
}

export default function ResourceCard({
  item,
  onOpenDetails,
  onOpenResource,
  isPremiumUser = false,
  userRole = "student",
  userBadge,
  onGoToShop
}: ResourceCardProps) {
  const effectiveUserBadge = userBadge || resolveUserCanonicalBadge(getActiveUserSynced()) || (isPremiumUser ? "ESSENTIEL" : "FREEMIUM");
  const docBadges = extractCanonicalDocBadges(item);
  const isLocked = userRole === "student" && (Boolean((item as any).isLocked) || !hasBadgeAccess(effectiveUserBadge, docBadges));
  const fileUrl = isLocked ? "" : getFileAccessUrl(item);
  const mediaInfo = resolveDocumentMediaInfo(item);

  const ext = mediaInfo.extension || "pdf";
  const isPdf = mediaInfo.isPdf;
  const isVideo = mediaInfo.isVideo;
  const isPython = mediaInfo.isPython;
  const isImage = mediaInfo.isImage;
  const isTxt = mediaInfo.isText;

  const handleOpenViewer = () => {
    const docId = item.id || item._id;
    if (docId) {
      window.dispatchEvent(
        new CustomEvent("open-document-viewer", {
          detail: {
            ...item,
            fileUrl,
            videoUrl: fileUrl || item.videoUrl,
            fileType: ext,
            fileFormat: mediaInfo.fileFormat,
            extension: ext,
            mimeType: mediaInfo.mimeType,
          },
        })
      );
      window.location.hash = `#/student/viewer/${docId}`;
      return;
    }
    if (onOpenResource) {
      onOpenResource(item);
    } else {
      alert("Le fichier est temporairement indisponible.");
    }
  };

  const handleAction = () => {
    if (isPdf) {
      // OUVERTURE SÉCURISÉE DE L'URL SERVEUR PERMANENTE DANS UN NOUVEL ONGLET
      handleViewDocument(item);
    } else {
      // VISUALISATION INTERNE PROTÉGÉE POUR LES AUTRES FORMATS
      handleOpenViewer();
    }
  };

  return (
    <div
      className={`resource-card student-card-bg rounded-2xl border transition-all hover:shadow-md duration-200 overflow-hidden relative ${
        item.type === "Devoir de Synthèse"
          ? "border-indigo-200 hover:border-indigo-400"
          : item.type === "Devoir de Contrôle"
          ? "border-emerald-200 hover:border-emerald-400"
          : "border-amber-200 hover:border-amber-400"
      }`}
      style={{
        backgroundImage: "url('/hexagon-pattern.jpg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat"
      }}
    >
      <div className="p-5 bg-white/30 backdrop-blur-[1px] dark:bg-slate-900/40 h-full w-full flex flex-col justify-between">
        <div>
          <div className="flex justify-between items-start gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {item.type && (
            <span
              className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                item.type === "Devoir de Synthèse"
                  ? "bg-indigo-100/90 text-indigo-800 border border-indigo-200"
                  : item.type === "Devoir de Contrôle"
                  ? "bg-emerald-100/90 text-emerald-800 border border-emerald-200"
                  : "bg-amber-100/90 text-amber-800 border border-amber-200"
              }`}
            >
              {item.type}
            </span>
          )}

          {isPython && (
            <span className="text-[9px] font-bold bg-emerald-100/90 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
              <Code size={10} />
              <span>PYTHON (.py)</span>
            </span>
          )}

          {isTxt && (
            <span className="text-[9px] font-bold bg-blue-100/90 text-blue-800 border border-blue-200 px-2 py-0.5 rounded-full flex items-center gap-1">
              <FileText size={10} />
              <span>TEXTE (.txt)</span>
            </span>
          )}

          {isImage && (
            <span className="text-[9px] font-bold bg-purple-100/90 text-purple-800 border border-purple-200 px-2 py-0.5 rounded-full flex items-center gap-1">
              <ImageIcon size={10} />
              <span>IMAGE (.{ext})</span>
            </span>
          )}

          {isVideo && (
            <span className="text-[9px] font-bold bg-indigo-100/90 text-indigo-800 border border-indigo-200 px-2 py-0.5 rounded-full flex items-center gap-1">
              <Video size={10} />
              <span>VIDÉO (.{ext.toUpperCase()})</span>
            </span>
          )}

          {docBadges.map((badge) => (
            <span
              key={badge}
              className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${
                BADGE_COLORS[badge] || "bg-slate-100 text-slate-800 border border-slate-200"
              }`}
            >
              {badge}
            </span>
          ))}
        </div>
      </div>

      <h3
        title={item.title}
        className="font-bold text-gray-900 dark:text-white text-xs mt-2.5 line-clamp-2 leading-tight min-h-[2rem]"
      >
        {item.title}
      </h3>
        </div>

      {/* Footer bar with metadata & action buttons */}
      <div className="mt-4 pt-3 border-t border-gray-200/60 flex items-center justify-between gap-2">
        <div className="text-[10px] text-gray-400">
          {(item.volume || (item.questionsCount !== undefined && item.questionsCount > 0)) ? (
            <span>
              <strong className="font-bold text-[#0F1E36]">
                {item.volume || `${item.questionsCount} parties`}
              </strong>
            </span>
          ) : (
            <span className="italic">Ressource A-Zed Info</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onOpenDetails(item)}
            className="px-2.5 py-1 text-[10px] font-bold text-gray-600 hover:text-gray-950 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Détails
          </button>

          {isLocked ? (
            <button
              onClick={() => {
                if (onGoToShop) {
                  onGoToShop();
                } else {
                  alert(`Accès réservé aux formules : ${docBadges.join(", ")}.`);
                }
              }}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all shadow-xs"
            >
              <Lock size={10} />
              <span>Débloquer</span>
            </button>
          ) : isPdf ? (
            <button
              onClick={handleAction}
              className="bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold px-3.5 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer shadow-xs active:scale-95"
            >
              <BookOpen size={11} />
              <span>Consulter</span>
            </button>
          ) : (
            <button
              onClick={handleAction}
              className={`text-white text-[10px] font-bold px-3.5 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer shadow-xs active:scale-95 ${
                isPython
                  ? "bg-violet-600 hover:bg-violet-700"
                  : isVideo
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : isTxt
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-purple-600 hover:bg-purple-700"
              }`}
            >
              {isVideo ? (
                <Video size={11} />
              ) : isPython ? (
                <Code size={11} />
              ) : isImage ? (
                <ImageIcon size={11} />
              ) : (
                <FileText size={11} />
              )}
              <span>
                {isPython
                  ? "Exécuter (.py)"
                  : isTxt
                  ? "Lire (.txt)"
                  : isVideo
                  ? `Visionner (.${ext})`
                  : isImage
                  ? `Afficher (.${ext})`
                  : `Consulter (.${ext})`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
    </div>
  );
}
