import { resolveDocumentMediaInfo } from "../utils/documentNormalizer";

/**
 * Utility function for detecting media type from item/support URL
 * Uses canonical zero-mutation media resolution shared across Admin & Student views.
 */
export const getMediaType = (item: {
  type?: string;
  supportUrl?: string;
  support_url?: string;
  fileUrl?: string;
  file_url?: string;
  videoUrl?: string;
  video_url?: string;
  extension?: string;
  fileType?: string;
  file_type?: string;
  fileFormat?: string;
  attachmentName?: string;
  fileName?: string;
  filename?: string;
  contentType?: string;
  format?: string;
  mimeType?: string;
  [key: string]: any;
}) => {
  if (!item) return { isVideo: false, isCode: false, isImage: false, isPdf: false, isTxt: false, ext: "" };
  const media = resolveDocumentMediaInfo(item);
  return {
    isVideo: media.isVideo,
    isCode: media.isPython,
    isImage: media.isImage,
    isPdf: media.isPdf,
    isTxt: media.isTxt,
    ext: media.extension
  };
};

/**
 * Helper universel d'affichage du bouton pour n'importe quelle carte/section du tableau de bord étudiant
 */
export const getActionButtonLabel = (fileFormat?: string | null, fileName?: string | null, fullItem?: any) => {
  const media = resolveDocumentMediaInfo({
    ...(fullItem || {}),
    fileFormat: fullItem?.fileFormat || fileFormat || undefined,
    fileType: fullItem?.fileType || fileFormat || undefined,
    fileName: fullItem?.fileName || fullItem?.attachmentName || fileName || undefined
  });

  if (media.isVideo) {
    return { label: "Vidéo corrigée", isVideo: true, ext: media.extension || "mp4" };
  }
  if (media.isPython) {
    return { label: "Exécuter (.py)", isPy: true, ext: "py" };
  }
  if (media.isImage) {
    return { label: `Afficher (.${media.extension})`, isImage: true, ext: media.extension };
  }
  if (media.isTxt) {
    return { label: "Lire (.txt)", isTxt: true, ext: "txt" };
  }
  if (media.isPdf) {
    return { label: "Consulter", isPdf: true, ext: "pdf" };
  }

  return { label: `Télécharger (.${media.extension || "file"})`, isOther: true, ext: media.extension || "file" };
};

export const getGlobalActionButtonText = (fileType?: string | null, fileName?: string | null): string => {
  const result = getActionButtonLabel(fileType, fileName);
  return result.label;
};

export default getGlobalActionButtonText;
