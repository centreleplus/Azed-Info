import {
  CANONICAL_BADGES,
  CanonicalBadge,
  normalizeStrictBadge,
  hasBadgeAccess,
} from '../utils/badgePolicy';

// 5 Paliers officiels A-Zed Info EXCLUSIFS : FREEMIUM, ESSENTIEL, LIVE+, REVISION+, INTEGRAL
export const PLATFORM_BADGES = {
  FREEMIUM: 'FREEMIUM',
  ESSENTIEL: 'ESSENTIEL',
  LIVE_PLUS: 'LIVE+',
  REVISION_PLUS: 'REVISION+',
  INTEGRAL: 'INTEGRAL'
} as const;

export const OFFICIAL_BADGE_LEVELS = CANONICAL_BADGES;
export type OfficialBadge = CanonicalBadge;

// Hiérarchie officielle d'affichage dans A-Zed Info (1: FREEMIUM, 2: ESSENTIEL, 3: LIVE+, 4: REVISION+, 5: INTEGRAL)
export const BADGE_HIERARCHY: Record<string, number> = {
  'FREEMIUM': 1,
  'Freemium': 1,
  'freemium': 1,
  'ESSENTIEL': 2,
  'Essentiel': 2,
  'essentiel': 2,
  'LIVE+': 3,
  'Live+': 3,
  'live+': 3,
  'LIVE +': 3,
  'Live +': 3,
  'live +': 3,
  'REVISION+': 4,
  'Revision+': 4,
  'revision+': 4,
  'RÉVISION+': 4,
  'REVISION +': 4,
  'Révision +': 4,
  'révision +': 4,
  'revision +': 4,
  'INTEGRAL': 5,
  'Integral': 5,
  'integral': 5,
  'INTÉGRALE': 5,
  'Intégrale': 5,
  'INTEGRALE': 5,
  'intégrale': 5,
  'integrale': 5
};

export const MAPPING_OLD_TO_NEW_BADGES: Record<string, OfficialBadge> = {
  'Premium': 'ESSENTIEL',
  'Premium+': 'LIVE+',
  'Premium++': 'INTEGRAL',
  'PREMIUM': 'ESSENTIEL',
  'PREMIUM+': 'LIVE+',
  'PREMIUM++': 'INTEGRAL',
  'PREMIUM_PLUS': 'LIVE+',
  'PREMIUM_PLUS_PLUS': 'INTEGRAL',
  'STUDENT': 'FREEMIUM',
  'Student': 'FREEMIUM',
  'student': 'FREEMIUM',
  'Free': 'FREEMIUM',
  'free': 'FREEMIUM',
  'GRATUIT': 'FREEMIUM',
  'Gratuit': 'FREEMIUM',
  'Freemium': 'FREEMIUM',
  'freemium': 'FREEMIUM',
  'Essentiel': 'ESSENTIEL',
  'essentiel': 'ESSENTIEL',
  'Live +': 'LIVE+',
  'LIVE +': 'LIVE+',
  'Live+': 'LIVE+',
  'live+': 'LIVE+',
  'live +': 'LIVE+',
  'Révision +': 'REVISION+',
  'RÉVISION +': 'REVISION+',
  'REVISION +': 'REVISION+',
  'REVISION+': 'REVISION+',
  'Révision+': 'REVISION+',
  'révision +': 'REVISION+',
  'revision +': 'REVISION+',
  'Intégrale': 'INTEGRAL',
  'INTÉGRALE': 'INTEGRAL',
  'INTEGRALE': 'INTEGRAL',
  'Integrale': 'INTEGRAL',
  'intégrale': 'INTEGRAL',
  'integrale': 'INTEGRAL',
  'INTEGRAL': 'INTEGRAL',
  'Integral': 'INTEGRAL',
  'integral': 'INTEGRAL'
};

export const LEGACY_BADGE_MAP = MAPPING_OLD_TO_NEW_BADGES;

/**
 * Nettoie le badge utilisateur et le normalise strictement vers l'une des 5 valeurs exclusives:
 * 'FREEMIUM' | 'ESSENTIEL' | 'LIVE+' | 'REVISION+' | 'INTEGRAL'
 */
export const normalizeBadge = (badgeRaw?: string | null): OfficialBadge => {
  if (!badgeRaw) return 'FREEMIUM';
  const strict = normalizeStrictBadge(badgeRaw);
  if (strict) return strict;

  let str = String(badgeRaw).replace(/^PACK\s+/i, '').trim();
  if (MAPPING_OLD_TO_NEW_BADGES[str]) return MAPPING_OLD_TO_NEW_BADGES[str];

  const upper = str.toUpperCase().replace(/\s*\+\s*/g, '+');
  if (MAPPING_OLD_TO_NEW_BADGES[upper]) return MAPPING_OLD_TO_NEW_BADGES[upper];

  if (upper.includes('INTEGR') || upper.includes('INTÉGR') || upper.includes('350') || upper.includes('++') || upper.includes('ANNUEL')) return 'INTEGRAL';
  if (upper.includes('REVIS') || upper.includes('RÉVIS') || upper.includes('140')) return 'REVISION+';
  if (upper.includes('LIVE') || upper.includes('150') || upper.includes('TRIMESTR')) return 'LIVE+';
  if (upper.includes('ESSENT') || upper.includes('120') || upper.includes('PREMIUM') || upper.includes('PASS')) return 'ESSENTIEL';
  return 'FREEMIUM';
};

export const normalizeBadgeStrict = normalizeBadge;
export const normalizeBadgeName = normalizeBadge;
export const resolveBadge = normalizeBadge;

/**
 * Contrôle d'accès par appartenance stricte (set-membership) aux badges autorisés du contenu
 */
export const hasAccessToContent = (userBadge: string, requiredBadgeLevel: string | string[]): boolean => {
  const allowedList = Array.isArray(requiredBadgeLevel) ? requiredBadgeLevel : [requiredBadgeLevel || 'FREEMIUM'];
  return hasBadgeAccess(normalizeBadge(userBadge || 'FREEMIUM'), allowedList);
};

export const canAccessQuiz = (userBadgeRaw?: string, quizAllowedBadges: string[] = []): boolean => {
  if (!quizAllowedBadges || quizAllowedBadges.length === 0) return true;
  return hasBadgeAccess(normalizeBadge(userBadgeRaw || 'FREEMIUM'), quizAllowedBadges);
};

export const checkAccessPermission = (userBadge: any, contentBadges: any): boolean => {
  const rawList = Array.isArray(contentBadges) ? contentBadges : [contentBadges || 'FREEMIUM'];
  return hasBadgeAccess(normalizeBadge(userBadge || 'FREEMIUM'), rawList);
};

export const hasAccess = (userBadge: string = 'FREEMIUM', requiredBadge: string | string[] = 'FREEMIUM'): boolean => {
  return hasAccessToContent(userBadge, requiredBadge);
};

export const isUserAuthorized = checkAccessPermission;
