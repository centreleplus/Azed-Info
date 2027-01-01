import React, { useEffect } from "react";
import ExerciceDetailModal, { ExerciseItem } from "./ExerciceDetailModal";
import { resolveDocumentMediaInfo, getFileAccessUrl } from "../utils/documentAccess";
import { extractCanonicalDocBadges, hasBadgeAccess, resolveUserCanonicalBadge } from "../utils/badgePolicy";
import { getActiveUserSynced } from "./AuthContext";

interface DocumentViewerModalProps {
  document: ExerciseItem;
  onClose: () => void;
  isPremiumUser?: boolean;
  userRole?: string;
  userBadge?: string;
  onGoToShop?: () => void;
}

export default function DocumentViewerModal({
  document,
  onClose,
  isPremiumUser = false,
  userRole = "student",
  userBadge,
  onGoToShop
}: DocumentViewerModalProps) {
  const effectiveUserBadge = userBadge || resolveUserCanonicalBadge(getActiveUserSynced()) || (isPremiumUser ? "ESSENTIEL" : "FREEMIUM");
  const docBadges = extractCanonicalDocBadges(document);
  const isStaff = userRole !== "student";
  const isUnlocked = isStaff || (!Boolean((document as any).isLocked) && hasBadgeAccess(effectiveUserBadge, docBadges));

  const mediaInfo = resolveDocumentMediaInfo(document);
  const resolvedUrl = isUnlocked ? getFileAccessUrl(document) : "";

  const isInlineViewerResource =
    mediaInfo.isPython || mediaInfo.isText || mediaInfo.isImage || mediaInfo.isVideo;

  useEffect(() => {
    if (isInlineViewerResource && isUnlocked) {
      const enrichedDetail = {
        ...document,
        fileUrl: resolvedUrl || document.fileUrl,
        videoUrl: resolvedUrl || document.videoUrl,
        fileType: mediaInfo.extension,
        fileFormat: mediaInfo.fileFormat,
        extension: mediaInfo.extension,
        mimeType: mediaInfo.mimeType,
      };
      window.dispatchEvent(new CustomEvent("open-document-viewer", { detail: enrichedDetail }));
      if (mediaInfo.isPython) {
        window.dispatchEvent(new CustomEvent("open-python-code-viewer", { detail: enrichedDetail }));
      } else if (mediaInfo.isText) {
        window.dispatchEvent(new CustomEvent("open-txt-document-viewer", { detail: enrichedDetail }));
      }
      window.location.hash = `#/student/viewer/${document.id}`;
      onClose();
    }
  }, [isInlineViewerResource, isUnlocked, document, resolvedUrl, mediaInfo.extension, mediaInfo.fileFormat, mediaInfo.mimeType, mediaInfo.isPython, mediaInfo.isText, onClose]);

  if (isInlineViewerResource && isUnlocked) {
    return null;
  }

  return (
    <ExerciceDetailModal
      exercise={document}
      onClose={onClose}
      isPremiumUser={isPremiumUser}
      userRole={userRole}
      userBadge={effectiveUserBadge}
      onGoToShop={onGoToShop}
    />
  );
}
