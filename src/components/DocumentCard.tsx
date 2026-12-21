import React from "react";
import { FileText, Eye, Edit, Trash2, ExternalLink, PlayCircle, Terminal, Image as ImageIcon } from "lucide-react";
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

  // Student document card mode
  const { item, onOpen, className = "" } = props;
  if (!item) return null;

  const handleOpenDocument = () => {
    if (onOpen) onOpen(item);
  };

  const mediaInfo = resolveDocumentMediaInfo(item);
  const fileType = mediaInfo.extension || item.fileType || item.fileFormat || item.format || "pdf";
  const buttonInfo = getActionButtonLabel(fileType, item.filename || item.fileName || item.attachmentName, item);

  return (
    <div 
      className={`student-card-bg rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden relative ${className}`}
      style={{
        backgroundImage: "url('/hexagon-pattern.jpg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat"
      }}
    >
      <div className="p-5 bg-white/30 backdrop-blur-[1px] dark:bg-slate-900/40 h-full flex flex-col justify-between">
        <div>
          <div className="flex justify-between items-center text-xs text-gray-500 mb-2">
            <span className="font-bold text-gray-800 dark:text-gray-200 uppercase tracking-widest text-[10px]">
              {item.module || item.type || "Document"}
            </span>
            {/* Rendu des badges dynamiques autorisés */}
            <div className="flex flex-wrap gap-1 items-center justify-end">
              {(() => {
                const rawBadges: any[] = Array.isArray(item.allowedBadges) && item.allowedBadges.length > 0
                  ? item.allowedBadges
                  : Array.isArray(item.allowedTiers) && item.allowedTiers.length > 0
                  ? item.allowedTiers
                  : Array.isArray(item.targetTiers) && item.targetTiers.length > 0
                  ? item.targetTiers
                  : [item.requiredBadge || item.badgeType || (item.isPremium ? 'Essentiel' : 'Freemium')];

                const uniqueBadges = Array.from(new Set(rawBadges.map(b => normalizeBadgeName(b))));

                return uniqueBadges.map((badge: string) => {
                  return (
                    <span
                      key={badge}
                      className={`px-2 py-0.5 text-[10px] font-extrabold rounded-md shadow-2xs ${
                        BADGE_COLORS[badge] || BADGE_COLORS[badge.toUpperCase()] || 'bg-slate-100 text-slate-800 border border-slate-200'
                      }`}
                    >
                      {badge}
                    </span>
                  );
                });
              })()}
            </div>
          </div>
          <h3 className="font-bold text-slate-900 dark:text-white text-sm leading-snug">{item.title}</h3>
          {item.description && (
            <p className="text-xs text-slate-700 dark:text-slate-200 font-medium mt-2 line-clamp-2 leading-relaxed">
              {item.description}
            </p>
          )}
        </div>

        <div className="pt-4 border-t border-slate-200/60 mt-4 flex items-center justify-between">
          <span className="text-[11px] font-mono text-slate-400">
            {item.filename || `${fileType.toUpperCase()}`}
          </span>
          <button
            onClick={handleOpenDocument}
            className={`px-4 py-2 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all shadow-sm cursor-pointer ${
              buttonInfo.isVideo
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : buttonInfo.isPy
                ? 'bg-violet-600 hover:bg-violet-700'
                : buttonInfo.isImage
                ? 'bg-purple-600 hover:bg-purple-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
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
