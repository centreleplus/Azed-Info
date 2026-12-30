import React from "react";
import { FileText, Sparkles, PlayCircle, Terminal, Image as ImageIcon, Lock } from "lucide-react";
import { getActionButtonLabel } from "../lib/buttonUtils";
import { resolveDocumentMediaInfo } from "../utils/documentAccess";
import { PublicationDocument } from "../types";
import { BADGE_COLORS } from "../constants/packages";
import { normalizeBadgeName } from "../config/badges";
import { DocumentManagementCard, getCategoryStyle, getCategoryDisplayName } from "./DocumentManagementCard";

export interface DocumentCardItem {
  id: string;
  title: string;
  module?: string;
  type?: string;
  fileType?: string;
  format?: string;
  filename?: string;
  description?: string;
  isPremium?: boolean;
  [key: string]: any;
}

export interface DocumentCardProps {
  item?: DocumentCardItem;
  doc?: PublicationDocument;
  onOpen?: (item: DocumentCardItem) => void;
  onEdit?: (doc: PublicationDocument) => void;
  onDelete?: (id: string) => void;
  className?: string;
}

export const DocumentCard: React.FC<DocumentCardProps> = (props) => {
  // If doc is passed (Document management mode from /admin/gestion-docs)
  if (props.doc) {
    return (
      <DocumentManagementCard
        doc={props.doc}
        onEdit={props.onEdit}
        onDelete={props.onDelete}
      />
    );
  }

  // Student document card mode (standardized minimalist template)
  const { item, onOpen, className = "" } = props;
  if (!item) return null;

  const isLocked = Boolean(item.isLocked || item.locked || item.accessDenied);

  const handleOpenDocument = () => {
    if (isLocked) return;
    if (onOpen) onOpen(item);
  };

  const mediaInfo = resolveDocumentMediaInfo(item);
  const fileType = mediaInfo.extension || item.fileType || item.fileFormat || item.format || "pdf";
  const buttonInfo = getActionButtonLabel(fileType, item.filename || item.fileName || item.attachmentName, item);
  const chapterLabel = item.module || item.type || "Document";

  return (
    <div
      className={`student-card-bg rounded-2xl border border-[#E5E7EB] dark:border-slate-700 shadow-sm hover:shadow-md transition-all overflow-hidden relative flex flex-col ${className}`}
      style={{
        backgroundImage: "url('/hexagon-pattern.jpg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat"
      }}
    >
      <div className="p-5 bg-white/30 backdrop-blur-[1px] dark:bg-slate-900/40 h-full flex-1 flex flex-col justify-between space-y-4">
        <div>
          <div className="flex justify-between items-center text-xs text-gray-500 mb-1 gap-2">
            <span
              className="font-bold text-gray-800 dark:text-gray-200 uppercase tracking-widest text-[10px] truncate"
              title={chapterLabel}
            >
              {chapterLabel}
            </span>
          </div>

          <h3
            title={item.title}
            className="font-semibold text-slate-800 dark:text-white text-base leading-snug line-clamp-2 min-h-[2.75rem]"
          >
            {item.title}
          </h3>

          <div className="pt-2 flex flex-wrap gap-1.5 min-h-[24px]">
            {(() => {
              const rawBadges: any[] = Array.isArray(item.allowedBadges) && item.allowedBadges.length > 0
                ? item.allowedBadges
                : Array.isArray(item.allowedTiers) && item.allowedTiers.length > 0
                ? item.allowedTiers
                : Array.isArray(item.targetTiers) && item.targetTiers.length > 0
                ? item.targetTiers
                : [item.requiredBadge || item.badgeType || (item.isPremium ? "ESSENTIEL" : "FREEMIUM")];

              const uniqueBadges = Array.from(new Set(rawBadges.map((b) => normalizeBadgeName(b))));

              return uniqueBadges.map((badge: string) => (
                <span
                  key={badge}
                  className={`px-2 py-0.5 text-[9px] font-bold rounded ${
                    BADGE_COLORS[badge] || BADGE_COLORS[badge.toUpperCase()] || "bg-slate-100 text-slate-800 border border-slate-200"
                  }`}
                >
                  {badge}
                </span>
              ));
            })()}
          </div>
        </div>

        <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs gap-2">
          {isLocked ? (
            <>
              <div className="text-amber-600 font-bold flex items-center gap-1 shrink-0">
                <Lock size={12} />
                <span>Verrouillé</span>
              </div>
              <button
                type="button"
                disabled
                className="px-3.5 py-1.5 bg-slate-200 text-slate-500 font-bold text-xs rounded-lg flex items-center gap-1 cursor-not-allowed shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{normalizeBadgeName(item.requiredBadge || (Array.isArray(item.allowedBadges) && item.allowedBadges[0]) || "ESSENTIEL")}</span>
              </button>
            </>
          ) : (
            <>
              <div className="text-[#10B981] font-medium flex items-center gap-1 shrink-0">
                <Sparkles size={12} />
                <span>Disponible</span>
              </div>
              <button
                onClick={handleOpenDocument}
                className={`px-3.5 py-1.5 text-white font-bold text-xs rounded-lg flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
                  buttonInfo.isVideo
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : buttonInfo.isPy
                    ? "bg-violet-600 hover:bg-violet-700"
                    : buttonInfo.isImage
                    ? "bg-purple-600 hover:bg-purple-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {buttonInfo.isVideo ? (
                  <PlayCircle className="w-3.5 h-3.5" />
                ) : buttonInfo.isPy ? (
                  <Terminal className="w-3.5 h-3.5" />
                ) : buttonInfo.isImage ? (
                  <ImageIcon className="w-3.5 h-3.5" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                <span>{buttonInfo.label}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export { DocumentManagementCard, getCategoryStyle, getCategoryDisplayName };
export const ExerciseCard = DocumentCard;
export const HomeworkCard = DocumentCard;
export const ContentRenderer = DocumentCard;

export default DocumentCard;
