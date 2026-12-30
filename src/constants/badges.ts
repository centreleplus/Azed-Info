import {
  CANONICAL_BADGES,
  CanonicalBadge,
  BADGE_STYLE_MAP,
  isCanonicalBadge,
  normalizeStrictBadge,
  normalizeStrictBadgeDetailed,
  normalizeBadgeList,
  extractCanonicalDocBadges,
  hasBadgeAccess,
  resolveUserCanonicalBadge,
  redactLockedDocument,
} from '../utils/badgePolicy';

// 5 Paliers officiels A-Zed Info EXCLUSIFS (case-sensitive): FREEMIUM, ESSENTIEL, LIVE+, REVISION+, INTEGRAL
export const PLATFORM_BADGES = {
  FREEMIUM: 'FREEMIUM',
  ESSENTIEL: 'ESSENTIEL',
  LIVE_PLUS: 'LIVE+',
  REVISION_PLUS: 'REVISION+',
  INTEGRAL: 'INTEGRAL',
} as const;

export const OFFICIAL_BADGE_LEVELS = CANONICAL_BADGES;
export type OfficialBadge = CanonicalBadge;

// Ordering index used ONLY for display sorting / UI pickers — NEVER for access inheritance.
export const BADGE_HIERARCHY: Record<CanonicalBadge, number> = {
  FREEMIUM: 1,
  ESSENTIEL: 2,
  'LIVE+': 3,
  'REVISION+': 4,
  INTEGRAL: 5,
};

export const MAPPING_OLD_TO_NEW_BADGES: Record<string, CanonicalBadge> = {
  FREEMIUM: 'FREEMIUM',
  ESSENTIEL: 'ESSENTIEL',
  'LIVE+': 'LIVE+',
  'REVISION+': 'REVISION+',
  INTEGRAL: 'INTEGRAL',
};

export const LEGACY_BADGE_MAP = MAPPING_OLD_TO_NEW_BADGES;

export {
  CANONICAL_BADGES,
  BADGE_STYLE_MAP,
  isCanonicalBadge,
  normalizeStrictBadge,
  normalizeStrictBadgeDetailed,
  normalizeBadgeList,
  extractCanonicalDocBadges,
  hasBadgeAccess,
  resolveUserCanonicalBadge,
  redactLockedDocument,
};
export type { CanonicalBadge };

/**
 * Normalizes any badge string strictly into one of the 5 canonical values:
 * 'FREEMIUM' | 'ESSENTIEL' | 'LIVE+' | 'REVISION+' | 'INTEGRAL'
 */
export const normalizeBadge = (badgeRaw?: string | null): OfficialBadge => {
  return normalizeStrictBadge(badgeRaw, 'FREEMIUM');
};

export const normalizeBadgeStrict = normalizeBadge;
export const normalizeBadgeName = normalizeBadge;
export const resolveBadge = normalizeBadge;

/**
 * STRICT EXACT-MATCH access control (NO hierarchy).
 */
export const hasAccessToContent = (userBadge: string, requiredBadgeLevel: string): boolean => {
  return hasBadgeAccess(userBadge, [requiredBadgeLevel]);
};

/**
 * STRICT EXACT-MATCH quiz/content access control.
 */
export const canAccessQuiz = (userBadgeRaw?: string, quizAllowedBadges: string[] = []): boolean => {
  if (!quizAllowedBadges || quizAllowedBadges.length === 0) return false;
  return hasBadgeAccess(userBadgeRaw, quizAllowedBadges);
};

export const checkAccessPermission = (userBadge: any, contentBadges: any): boolean => {
  return hasBadgeAccess(userBadge, contentBadges);
};

export const hasAccess = (userBadge: string = 'FREEMIUM', requiredBadge: string = 'FREEMIUM'): boolean => {
  return hasBadgeAccess(userBadge, [requiredBadge]);
};

export const isUserAuthorized = checkAccessPermission;
