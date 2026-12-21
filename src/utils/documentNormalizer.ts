import { extractYouTubeId } from "../lib/youtube";
import { normalizePackName } from "../constants/packages";

export interface DocumentDTO {
  id: string;
  _id?: string;
  title: string;
  fileUrl: string;
  videoUrl?: string;
  supportUrl?: string;
  fileName: string;
  attachmentName: string;
  filename?: string;
  fileType: string;
  fileFormat: string;
  extension: string;
  mimeType: string;
  storageKey: string;
  displayOrder?: number;
  sortOrder?: number;
  category: string;
  contentType?: string;
  trimester: string;
  trimestre?: string;
  submenu?: string;
  module: string;
  chapterTitle: string;
  chapter?: string;
  grade: string;
  levels: string[];
  section: string;
  stream?: string;
  streams: string[];
  allowedBadges: string[];
  allowedTiers: string[];
  isPremium: boolean;
  accessType?: string;
  solutionCode?: string;
  textContent?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
  target: {
    gradeLevels: string[];
    streams: string[];
    userCategories: string[];
  };
  metadata: {
    uploadedAt: string;
    updatedAt?: string;
    studentSectionPath?: string;
    downloadsCount: number;
  };
  [key: string]: any;
}

export interface DocumentMediaInfo {
  extension: string;
  fileType: string;
  fileFormat: string;
  mimeType: string;
  storageKey: string;
  fileUrl: string;
  url: string;
  fileName: string;
  isImage: boolean;
  isVideo: boolean;
  isYouTube: boolean;
  isDirectVideo: boolean;
  isPdf: boolean;
  isPython: boolean;
  isTxt: boolean;
  isText: boolean;
  actionLabel: string;
}

export const EXTENSION_TO_MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  m4v: "video/x-m4v",
  py: "text/x-python; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
};

export const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
export const VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov", "m4v"]);
const KNOWN_EXTENSIONS = new Set(Object.keys(EXTENSION_TO_MIME));

const LOGGED_INTEGRITY_WARNINGS = new Set<string>();

/**
 * Checks whether a URL is a permanent, safe document resource URL
 * (rejects volatile blob:/data:/#idb- and unsafe javascript:/vbscript: schemes).
 */
export function isSafePermanentUrl(value?: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("blob:") ||
    lower.startsWith("data:") ||
    lower.startsWith("#idb-") ||
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:")
  ) {
    return false;
  }
  return true;
}

/**
 * Extracts a clean lowercase file extension (without dot) from a path, filename, or URL.
 * Ignores query strings, hash fragments, and generic /api/courses/pdf/ endpoints.
 */
export function extractExtensionFromString(raw?: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const clean = trimmed.split("?")[0].split("#")[0].trim();
  if (!clean) return "";

  // Ignore generic synthetic API route paths so they never misclassify real media types
  if (clean.startsWith("/api/courses/pdf/") || clean.startsWith("/api/courses/code/")) {
    return "";
  }

  // Handle direct MIME-like strings (e.g. "image/png", "text/x-python; charset=utf-8")
  if (clean.includes("/") && !clean.startsWith("/") && !clean.startsWith("http")) {
    const mimeCore = clean.split(";")[0].trim().toLowerCase();
    for (const [ext, mime] of Object.entries(EXTENSION_TO_MIME)) {
      if (mime.split(";")[0].toLowerCase() === mimeCore) {
        return ext;
      }
    }
  }

  const lastSegment = clean.split("/").pop() || clean;
  const dotIdx = lastSegment.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === lastSegment.length - 1) return "";

  const ext = lastSegment.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, "");
  return ext.length > 0 && ext.length <= 10 ? ext : "";
}

/**
 * Extracts a clean extension from an explicit format/type field (e.g. "PDF", ".py", "image/webp").
 */
export function normalizeFormatToken(raw?: unknown): string {
  if (typeof raw !== "string") return "";
  const clean = raw.trim().toLowerCase().replace(/^\./, "");
  if (!clean) return "";

  if (clean === "video" || clean === "youtube") return "mp4";
  if (clean === "python" || clean === "code") return "py";
  if (clean === "text") return "txt";
  if (clean === "image") return "png";

  if (KNOWN_EXTENSIONS.has(clean)) return clean;

  if (clean.includes("/")) {
    const mimeCore = clean.split(";")[0].trim();
    for (const [ext, mime] of Object.entries(EXTENSION_TO_MIME)) {
      if (mime.split(";")[0].toLowerCase() === mimeCore) {
        return ext;
      }
    }
  }

  const sanitized = clean.replace(/[^a-z0-9]/g, "");
  return sanitized.length > 0 && sanitized.length <= 10 ? sanitized : "";
}

/**
 * Extracts the storage key (physical filename under /uploads/) when present.
 */
export function extractStorageKey(url?: string): string {
  if (!url || typeof url !== "string") return "";
  const clean = url.split("?")[0].split("#")[0].trim();
  if (clean.startsWith("/uploads/")) {
    return clean.slice("/uploads/".length);
  }
  return "";
}

/**
 * Resolves the authoritative permanent file URL for a document without mutating its extension
 * or fabricating a /api/courses/pdf/:id path for non-PDF resources.
 */
export function resolvePermanentDocumentUrl(doc: any): string {
  if (!doc || typeof doc !== "object") return "";

  const candidates = [
    doc.fileUrl,
    doc.file_url,
    doc.filePath,
    doc.supportUrl,
    doc.support_url,
    doc.videoUrl,
    doc.video_url,
    doc.pdfUrl,
    doc.url
  ];

  // 1. Always prefer physical /uploads/ paths over synthetic API endpoints
  for (const c of candidates) {
    if (isSafePermanentUrl(c) && c.trim().startsWith("/uploads/")) {
      return c.trim();
    }
  }

  // 2. Next prefer explicit non-synthetic permanent URLs (http/https or root-relative)
  for (const c of candidates) {
    if (isSafePermanentUrl(c)) {
      const clean = c.trim();
      if (clean.startsWith("/api/courses/pdf/")) continue;
      if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("/")) {
        return clean;
      }
      if (extractYouTubeId(clean)) {
        return clean;
      }
    }
  }

  // 3. Keep explicit /api/courses/pdf/ URL only if present
  for (const c of candidates) {
    if (isSafePermanentUrl(c) && c.trim().startsWith("/api/courses/pdf/")) {
      return c.trim();
    }
  }

  return "";
}

/**
 * Single source of truth for media type, extension, MIME type, and student action label.
 * Never mutates a .py, .png, .jpg, .jpeg, .webp, .mp4, or .txt into a PDF.
 */
export function resolveDocumentMediaInfo(doc: any): DocumentMediaInfo {
  const safeDoc = doc && typeof doc === "object" ? doc : {};
  const fileUrl = resolvePermanentDocumentUrl(safeDoc);
  const fileName = String(
    safeDoc.attachmentName || safeDoc.fileName || safeDoc.filename || ""
  ).trim();

  const urlExt = extractExtensionFromString(fileUrl);
  const nameExt = extractExtensionFromString(fileName);
  const explicitExt =
    normalizeFormatToken(safeDoc.extension) ||
    normalizeFormatToken(safeDoc.fileFormat) ||
    normalizeFormatToken(safeDoc.fileType) ||
    normalizeFormatToken(safeDoc.file_type) ||
    normalizeFormatToken(safeDoc.format) ||
    normalizeFormatToken(safeDoc.mimeType);

  const isYouTube = Boolean(fileUrl && extractYouTubeId(fileUrl));

  // Priority: YouTube -> physical URL extension -> filename extension -> explicit declared format -> fallback
  let extension = "";
  if (isYouTube) {
    extension = "mp4";
  } else if (urlExt) {
    extension = urlExt;
  } else if (nameExt) {
    extension = nameExt;
  } else if (explicitExt) {
    extension = explicitExt;
  } else if (safeDoc.solutionCode && typeof safeDoc.solutionCode === "string" && safeDoc.solutionCode.trim()) {
    extension = "py";
  } else {
    extension = "pdf";
  }

  const isImage = IMAGE_EXTENSIONS.has(extension);
  const isDirectVideo = !isYouTube && VIDEO_EXTENSIONS.has(extension);
  const isVideo = isYouTube || isDirectVideo;
  const isPython = !isImage && !isVideo && extension === "py";
  const isTxt = !isImage && !isVideo && extension === "txt";
  const isPdf = !isImage && !isVideo && !isPython && !isTxt && extension === "pdf";

  const mimeType =
    (typeof safeDoc.mimeType === "string" && safeDoc.mimeType.trim()) ||
    EXTENSION_TO_MIME[extension] ||
    "application/octet-stream";

  const storageKey =
    (typeof safeDoc.storageKey === "string" && safeDoc.storageKey.trim()) ||
    extractStorageKey(fileUrl);

  let actionLabel = "Consulter";
  if (isImage) {
    actionLabel = `Afficher (.${extension})`;
  } else if (isVideo) {
    actionLabel = "Visionner (.mp4)";
  } else if (isPython) {
    actionLabel = "Exécuter (.py)";
  } else if (isTxt) {
    actionLabel = "Lire (.txt)";
  } else if (isPdf) {
    actionLabel = "Consulter";
  } else {
    actionLabel = `Télécharger (.${extension})`;
  }

  return {
    extension,
    fileType: extension,
    fileFormat: extension.toUpperCase(),
    mimeType,
    storageKey,
    fileUrl,
    url: fileUrl,
    fileName,
    isImage,
    isVideo,
    isYouTube,
    isDirectVideo,
    isPdf,
    isPython,
    isTxt,
    isText: isTxt,
    actionLabel
  };
}

/**
 * Lightweight, non-blocking integrity guard (dev & diagnostics).
 * Flags orphan documents (missing fileUrl) or extension mismatches without crashing the UI.
 */
export function verifyDocumentIntegrity(doc: any, context: string = "Document"): {
  valid: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];
  if (!doc || typeof doc !== "object") {
    return { valid: false, warnings: ["Document nul ou invalide"] };
  }

  const docId = String(doc.id || doc._id || "unknown");
  const media = resolveDocumentMediaInfo(doc);

  const hasInlineContent = Boolean(
    (media.isPython && typeof doc.solutionCode === "string" && doc.solutionCode.trim()) ||
    (media.isTxt && typeof doc.textContent === "string" && doc.textContent.trim())
  );

  if (!media.fileUrl && !hasInlineContent) {
    warnings.push("fileUrl manquant (ressource orpheline)");
  }

  const urlExt = extractExtensionFromString(media.fileUrl);
  const declaredExt = normalizeFormatToken(doc.fileFormat || doc.fileType || doc.extension);
  if (
    urlExt &&
    declaredExt &&
    urlExt !== declaredExt &&
    !(urlExt === "jpeg" && declaredExt === "jpg") &&
    !(urlExt === "jpg" && declaredExt === "jpeg")
  ) {
    warnings.push(`Extension incohérente : URL=.${urlExt} vs déclaré=.${declaredExt}`);
  }

  if (warnings.length > 0 && typeof console !== "undefined") {
    const dedupeKey = `${context}|${docId}|${warnings.join(";")}`;
    if (!LOGGED_INTEGRITY_WARNINGS.has(dedupeKey)) {
      LOGGED_INTEGRITY_WARNINGS.add(dedupeKey);
      console.warn(`[DocumentIntegrity:${context}] Doc #${docId} (« ${doc.title || "Sans titre"} ») : ${warnings.join(" | ")}`);
    }
  }

  return { valid: warnings.length === 0, warnings };
}

/**
 * Parasitic rich-card fields stripped at client ingestion so all student cards
 * render with the standardized minimalist template (without mutating DB files or viewer fields).
 */
const STRIPPED_CARD_MEDIA_KEYS = [
  "thumbnail",
  "thumbnailUrl",
  "imageUrl",
  "cover",
  "coverUrl",
  "banner",
  "bannerUrl",
  "subtitle",
  "subTitle",
  "paragraph",
  "cardConfig",
  "courseCard"
] as const;

/**
 * Preserves and hydrates a full DocumentDTO without mutating its extension,
 * mimeType, fileUrl, displayOrder, badges, or academic targeting, while
 * cleaning parasitic rich-card display fields at ingestion.
 */
export function normalizeDocumentDTO<T extends Record<string, any>>(raw: T): T & DocumentDTO {
  if (!raw || typeof raw !== "object") return raw as T & DocumentDTO;

  const cleanRaw: Record<string, any> = { ...raw };
  for (const key of STRIPPED_CARD_MEDIA_KEYS) {
    if (key in cleanRaw) {
      delete cleanRaw[key];
    }
  }

  const docId = String(cleanRaw.id || cleanRaw._id || Date.now());
  const media = resolveDocumentMediaInfo(cleanRaw);

  const rawFileName = String(cleanRaw.attachmentName || cleanRaw.fileName || cleanRaw.filename || "").trim();
  let resolvedFileName = rawFileName;
  if (!resolvedFileName && media.storageKey) {
    resolvedFileName = media.storageKey;
  }
  if (!resolvedFileName) {
    const safeTitle = String(cleanRaw.title || "document")
      .trim()
      .slice(0, 80);
    resolvedFileName = `${safeTitle}.${media.extension}`;
  } else if (!extractExtensionFromString(resolvedFileName) && media.extension) {
    resolvedFileName = `${resolvedFileName}.${media.extension}`;
  }

  const levelsList: string[] =
    Array.isArray(cleanRaw.target?.gradeLevels) && cleanRaw.target.gradeLevels.length > 0
      ? cleanRaw.target.gradeLevels.map((g: any) => String(g).trim()).filter(Boolean)
      : Array.isArray(cleanRaw.levels) && cleanRaw.levels.length > 0
      ? cleanRaw.levels.map((g: any) => String(g).trim()).filter(Boolean)
      : cleanRaw.grade
      ? String(cleanRaw.grade).split(",").map((s: string) => s.trim()).filter(Boolean)
      : ["Tous les niveaux"];

  const streamsList: string[] =
    Array.isArray(cleanRaw.target?.streams) && cleanRaw.target.streams.length > 0
      ? cleanRaw.target.streams.map((s: any) => String(s).trim()).filter(Boolean)
      : Array.isArray(cleanRaw.streams) && cleanRaw.streams.length > 0
      ? cleanRaw.streams.map((s: any) => String(s).trim()).filter(Boolean)
      : Array.isArray(cleanRaw.filieres) && cleanRaw.filieres.length > 0
      ? cleanRaw.filieres.map((s: any) => String(s).trim()).filter(Boolean)
      : cleanRaw.section || cleanRaw.stream || cleanRaw.filiere
      ? String(cleanRaw.section || cleanRaw.stream || cleanRaw.filiere)
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean)
      : ["Toutes les filières"];

  const rawBadgesList: string[] =
    Array.isArray(cleanRaw.allowedBadges) && cleanRaw.allowedBadges.length > 0
      ? cleanRaw.allowedBadges
      : Array.isArray(cleanRaw.allowedTiers) && cleanRaw.allowedTiers.length > 0
      ? cleanRaw.allowedTiers
      : Array.isArray(cleanRaw.target?.userCategories) && cleanRaw.target.userCategories.length > 0
      ? cleanRaw.target.userCategories
      : Array.isArray(cleanRaw.targetTiers) && cleanRaw.targetTiers.length > 0
      ? cleanRaw.targetTiers
      : Array.isArray(cleanRaw.badges) && cleanRaw.badges.length > 0
      ? cleanRaw.badges
      : cleanRaw.isPremium
      ? ["ESSENTIEL"]
      : ["FREEMIUM"];

  const badgesList = Array.from(
    new Set(rawBadgesList.map((b: any) => normalizePackName(String(b))).filter(Boolean))
  );
  if (badgesList.length === 0) badgesList.push("FREEMIUM");

  const resolvedModule = String(cleanRaw.module || cleanRaw.chapterTitle || cleanRaw.chapter || "Général").trim() || "Général";
  const resolvedTrimester = String(cleanRaw.trimester || cleanRaw.trimestre || cleanRaw.submenu || cleanRaw.subMenu || "1er Trimestre").trim();
  const resolvedCategory = String(cleanRaw.category || cleanRaw.contentType || "Fiches & cours").trim();
  const preservedDownloads =
    typeof cleanRaw.metadata?.downloadsCount === "number"
      ? cleanRaw.metadata.downloadsCount
      : typeof cleanRaw.downloadsCount === "number"
      ? cleanRaw.downloadsCount
      : 0;

  const displayOrder =
    typeof cleanRaw.displayOrder === "number" && Number.isFinite(cleanRaw.displayOrder)
      ? cleanRaw.displayOrder
      : typeof cleanRaw.sortOrder === "number" && Number.isFinite(cleanRaw.sortOrder)
      ? cleanRaw.sortOrder
      : undefined;

  const isPremium =
    typeof cleanRaw.isPremium === "boolean"
      ? cleanRaw.isPremium
      : !badgesList.includes("FREEMIUM");

  const normalized: any = {
    ...cleanRaw,
    id: docId,
    _id: String(cleanRaw._id || docId),
    title: String(cleanRaw.title || "Document sans titre").trim(),
    fileUrl: media.fileUrl,
    file_url: media.fileUrl,
    videoUrl: media.fileUrl,
    supportUrl: media.fileUrl,
    support_url: media.fileUrl,
    fileName: resolvedFileName,
    attachmentName: resolvedFileName,
    filename: resolvedFileName,
    fileType: media.fileType,
    fileFormat: media.fileFormat,
    extension: media.extension,
    mimeType: media.mimeType,
    storageKey: media.storageKey,
    category: resolvedCategory,
    contentType: cleanRaw.contentType || resolvedCategory,
    trimester: resolvedTrimester,
    trimestre: cleanRaw.trimestre || resolvedTrimester,
    submenu: cleanRaw.submenu || resolvedTrimester,
    module: resolvedModule,
    chapterTitle: cleanRaw.chapterTitle || resolvedModule,
    chapter: cleanRaw.chapter || resolvedModule,
    levels: levelsList,
    grade: levelsList.join(", "),
    level: levelsList.join(", "),
    streams: streamsList,
    filieres: streamsList,
    section: streamsList.join(", "),
    stream: streamsList.join(", "),
    filiere: streamsList.join(", "),
    badges: badgesList,
    allowedBadges: badgesList,
    allowedTiers: badgesList,
    targetTiers: badgesList,
    accessTiers: badgesList,
    tiers: badgesList,
    targetAudience: badgesList,
    isPremium,
    accessType: cleanRaw.accessType || (isPremium ? "Premium" : "Gratuit"),
    target: {
      ...(cleanRaw.target || {}),
      gradeLevels: levelsList,
      streams: streamsList,
      userCategories: badgesList
    },
    downloadsCount: preservedDownloads,
    metadata: {
      ...(cleanRaw.metadata || {}),
      uploadedAt: cleanRaw.metadata?.uploadedAt || cleanRaw.createdAt || new Date().toISOString(),
      downloadsCount: preservedDownloads
    }
  };

  if (displayOrder !== undefined) {
    normalized.displayOrder = displayOrder;
    normalized.sortOrder = displayOrder;
  }

  return normalized as T & DocumentDTO;
}

