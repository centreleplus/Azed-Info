import React, { useState } from "react";
import { X, Lock, BookOpen, Code, FileText, Clock, Image as ImageIcon, PlayCircle } from "lucide-react";
import PythonCodeViewer from "./PythonCodeViewer";
import { getFileAccessUrl, handleViewDocument, resolveDocumentMediaInfo } from "../utils/documentAccess";
import { extractCanonicalDocBadges, hasBadgeAccess, resolveUserCanonicalBadge } from "../utils/badgePolicy";
import { getActiveUserSynced } from "./AuthContext";

export interface ExerciseItem {
  id: string;
  _id?: string;
  title: string;
  type?: string;
  trimestre?: string;
  trimester?: string;
  module?: string;
  chapterTitle?: string;
  grade?: string;
  duration?: string;
  filename?: string;
  fileName?: string;
  attachmentName?: string;
  fileUrl?: string;
  supportUrl?: string;
  url?: string;
  pdfUrl?: string;
  downloadUrl?: string;
  videoUrl?: string;
  fileType?: "pdf" | "py" | "mp4" | "txt" | string;
  fileFormat?: string;
  extension?: string;
  mimeType?: string;
  storageKey?: string;
  description?: string;
  textContent?: string;
  solutionCode?: string;
  volume?: string;
  questionsCount?: number;
  isPremium?: boolean;
  allowedBadges?: string[];
  allowedTiers?: string[];
  targetTiers?: string[];
  targetAudience?: string[];
  requiredBadge?: string;
  target?: any;
  displayOrder?: number;
}

interface ExerciceDetailModalProps {
  exercise: ExerciseItem;
  onClose: () => void;
  isPremiumUser?: boolean;
  userRole?: string;
  userBadge?: string;
  onGoToShop?: () => void;
}

export default function ExerciceDetailModal({
  exercise,
  onClose,
  isPremiumUser = false,
  userRole = "student",
  userBadge,
  onGoToShop
}: ExerciceDetailModalProps) {
  const [showPythonViewer, setShowPythonViewer] = useState(false);
  const effectiveUserBadge = userBadge || resolveUserCanonicalBadge(getActiveUserSynced()) || (isPremiumUser ? "ESSENTIEL" : "FREEMIUM");
  const docBadges = extractCanonicalDocBadges(exercise);
  const isLocked = userRole === "student" && (Boolean((exercise as any).isLocked) || !hasBadgeAccess(effectiveUserBadge, docBadges));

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

  const fileName = exercise.filename || exercise.fileName || exercise.attachmentName || "";
  const fileUrl = getFileAccessUrl(exercise);
  const mediaInfo = resolveDocumentMediaInfo(exercise);

  const isPythonFile = mediaInfo.isPython;
  const isTxtFile = mediaInfo.isText;
  const isImageFile = mediaInfo.isImage;
  const isVideoFile = mediaInfo.isVideo;
  const imageExt = mediaInfo.extension || "png";
  const isPdfFile = mediaInfo.isPdf;

  const handleOpenResource = () => {
    if (isPythonFile || isTxtFile || isImageFile || isVideoFile) {
      const enrichedDetail = {
        ...exercise,
        fileUrl: fileUrl || exercise.fileUrl,
        videoUrl: fileUrl || exercise.videoUrl,
        fileType: mediaInfo.extension,
        fileFormat: mediaInfo.fileFormat,
        extension: mediaInfo.extension,
        mimeType: mediaInfo.mimeType,
      };
      window.dispatchEvent(new CustomEvent("open-document-viewer", { detail: enrichedDetail }));
      if (isPythonFile) {
        window.dispatchEvent(new CustomEvent("open-python-code-viewer", { detail: enrichedDetail }));
      } else if (isTxtFile) {
        window.dispatchEvent(new CustomEvent("open-txt-document-viewer", { detail: enrichedDetail }));
      }
      window.location.hash = `#/student/viewer/${exercise.id}`;
      onClose();
    } else {
      handleViewDocument(exercise);
    }
  };

  if (showPythonViewer) {
    return (
      <PythonCodeViewer
        title={exercise.title}
        filename={fileName || "exercice.py"}
        code={exercise.solutionCode || exercise.textContent || ""}
        onClose={() => {
          setShowPythonViewer(false);
          onClose();
        }}
        isPremium={exercise.isPremium}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
      <div className="bg-white border text-left border-gray-200 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-fade-in p-6 space-y-4">
        
        {/* Header */}
        <div className="flex justify-between items-start gap-2">
          <div>
            {exercise.type && (
              <span className="text-[9px] font-bold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded-full uppercase tracking-wider">
                {exercise.type}
              </span>
            )}
            <h3 className="text-sm font-extrabold text-[#0F1E36] mt-1">{exercise.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-100 rounded-full transition-colors cursor-pointer text-gray-400"
          >
            <X size={16} />
          </button>
        </div>

        {/* Badge Lock Guard */}
        {isLocked ? (
          <div className="bg-rose-50 border border-rose-200 p-5 rounded-2xl text-center space-y-4 pt-6">
            <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center mx-auto text-rose-600 animate-pulse">
              <Lock size={20} />
            </div>
            <div className="space-y-1">
              <h4 className="text-xs font-bold text-rose-800 uppercase tracking-wider">
                Accès réservé : {docBadges.join(" / ")}
              </h4>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Ce contenu pédagogique est réservé aux élèves disposant de l'un des badges suivants : {docBadges.join(", ")}.
              </p>
            </div>
            <div className="pt-2 flex gap-2">
              <button
                onClick={onClose}
                className="flex-1 py-2 border border-gray-200 hover:bg-slate-50 rounded-xl text-[11px] font-bold text-gray-500 transition-colors cursor-pointer"
              >
                Fermer
              </button>
              <button
                onClick={() => {
                  onClose();
                  onGoToShop?.();
                }}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[11px] font-bold cursor-pointer transition-all shadow-xs"
              >
                Voir les offres
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Conditional Metadata Information - NO hardcoded values */}
            <div className="space-y-3 pt-2 text-[#4b5563]">
              {(exercise.trimestre || exercise.volume || exercise.questionsCount || exercise.duration) && (
                <div className="text-xs bg-slate-50 p-2.5 rounded-xl border border-gray-100 space-y-1.5 font-medium">
                  {exercise.trimestre && (
                    <p className="flex items-center gap-1.5">
                      <span>⏰</span>
                      <span className="font-bold text-[#0F1E36]">Trimestre :</span>
                      <span>{exercise.trimestre}</span>
                    </p>
                  )}
                  {(exercise.volume || (exercise.questionsCount !== undefined && exercise.questionsCount > 0)) && (
                    <p className="flex items-center gap-1.5">
                      <span>📊</span>
                      <span className="font-bold text-[#0F1E36]">Volume :</span>
                      <span>
                        {exercise.volume ? exercise.volume : `${exercise.questionsCount} Parties théoriques / pratiques`}
                      </span>
                    </p>
                  )}
                  {exercise.duration && (
                    <p className="flex items-center gap-1.5">
                      <Clock size={12} className="text-gray-500" />
                      <span className="font-bold text-[#0F1E36]">Durée estimée :</span>
                      <span>{exercise.duration}</span>
                    </p>
                  )}
                </div>
              )}

              {/* Description / Summary */}
              {exercise.description && (
                <div className="text-[11px] leading-relaxed text-gray-500 font-normal">
                  <span className="font-bold text-gray-800 text-xs block mb-1">Résumé pédagogique :</span>
                  <p>{exercise.description}</p>
                </div>
              )}

              {/* Filename if provided and not a technical filename */}
              {fileName && !isTechnicalFilename(fileName) && (
                <div className="text-[10px] text-gray-400">
                  📁 Document : <span className="font-mono text-gray-600 font-bold">{fileName}</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="pt-4 border-t border-gray-150 flex justify-end gap-2.5">
              <button
                onClick={onClose}
                className="px-4 py-2 border border-gray-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-gray-500 transition-colors cursor-pointer"
              >
                Retour
              </button>

              <button
                onClick={handleOpenResource}
                className="px-4 py-2 bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all transform active:scale-95 duration-100 shadow-sm"
              >
                {isImageFile ? (
                  <>
                    <ImageIcon size={14} />
                    <span>Afficher (.{imageExt})</span>
                  </>
                ) : isVideoFile ? (
                  <>
                    <PlayCircle size={14} />
                    <span>Visionner (.{mediaInfo.extension || "mp4"})</span>
                  </>
                ) : isPythonFile ? (
                  <>
                    <Code size={14} />
                    <span>💻 Exécuter (.py)</span>
                  </>
                ) : isTxtFile ? (
                  <>
                    <FileText size={14} />
                    <span>📝 Lire (.txt)</span>
                  </>
                ) : isPdfFile ? (
                  <>
                    <BookOpen size={14} />
                    <span>📄 Consulter</span>
                  </>
                ) : (
                  <>
                    <FileText size={14} />
                    <span>📥 Télécharger</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}

      </div>
    </div>
  );
}
