import {
  CANONICAL_BADGES,
  CanonicalBadge,
  BADGE_STYLE_MAP,
  BADGE_HIERARCHY,
  normalizeBadge,
} from './badges';

export const ALL_PACKS = CANONICAL_BADGES;
export type PackType = CanonicalBadge;

export const SUBSCRIPTION_TIERS = CANONICAL_BADGES;
export type SubscriptionTier = CanonicalBadge;

/**
 * Standardize any tier string into the unified 5 official canonical badges:
 * 'FREEMIUM' | 'ESSENTIEL' | 'LIVE+' | 'REVISION+' | 'INTEGRAL'
 */
export function normalizeSubscriptionTier(val?: string | null): SubscriptionTier {
  return normalizeBadge(val);
}

export const normalizePackName = normalizeBadge;

// Display weight order ONLY (strict access control uses exact-match hasBadgeAccess)
export const PACK_WEIGHTS: Record<CanonicalBadge, number> = {
  ...BADGE_HIERARCHY,
};

// Par défaut pour la création de contenu (Docs, Quiz, Todo)
export const DEFAULT_SELECTED_PACKS: SubscriptionTier[] = ['FREEMIUM'];

export const PACK_COLORS: Record<
  CanonicalBadge,
  { bg: string; text: string; border: string; badgeBg: string }
> = {
  FREEMIUM: {
    bg: BADGE_STYLE_MAP.FREEMIUM.bg,
    text: BADGE_STYLE_MAP.FREEMIUM.text,
    border: BADGE_STYLE_MAP.FREEMIUM.border,
    badgeBg: BADGE_STYLE_MAP.FREEMIUM.badgeBg,
  },
  ESSENTIEL: {
    bg: BADGE_STYLE_MAP.ESSENTIEL.bg,
    text: BADGE_STYLE_MAP.ESSENTIEL.text,
    border: BADGE_STYLE_MAP.ESSENTIEL.border,
    badgeBg: BADGE_STYLE_MAP.ESSENTIEL.badgeBg,
  },
  'LIVE+': {
    bg: BADGE_STYLE_MAP['LIVE+'].bg,
    text: BADGE_STYLE_MAP['LIVE+'].text,
    border: BADGE_STYLE_MAP['LIVE+'].border,
    badgeBg: BADGE_STYLE_MAP['LIVE+'].badgeBg,
  },
  'REVISION+': {
    bg: BADGE_STYLE_MAP['REVISION+'].bg,
    text: BADGE_STYLE_MAP['REVISION+'].text,
    border: BADGE_STYLE_MAP['REVISION+'].border,
    badgeBg: BADGE_STYLE_MAP['REVISION+'].badgeBg,
  },
  INTEGRAL: {
    bg: BADGE_STYLE_MAP.INTEGRAL.bg,
    text: BADGE_STYLE_MAP.INTEGRAL.text,
    border: BADGE_STYLE_MAP.INTEGRAL.border,
    badgeBg: BADGE_STYLE_MAP.INTEGRAL.badgeBg,
  },
};

export const BADGE_COLORS: Record<CanonicalBadge, string> = {
  FREEMIUM: BADGE_STYLE_MAP.FREEMIUM.className,
  ESSENTIEL: BADGE_STYLE_MAP.ESSENTIEL.className,
  'LIVE+': BADGE_STYLE_MAP['LIVE+'].className,
  'REVISION+': BADGE_STYLE_MAP['REVISION+'].className,
  INTEGRAL: BADGE_STYLE_MAP.INTEGRAL.className,
};

/**
 * Resolves the highest canonical badge among a list of canonical/legacy badge strings.
 */
export function getHighestPack(packs?: (string | null | undefined)[]): SubscriptionTier {
  if (!packs || !Array.isArray(packs) || packs.length === 0) {
    return 'FREEMIUM';
  }

  let maxWeight = 0;
  let topPack: SubscriptionTier = 'FREEMIUM';

  for (const p of packs) {
    if (!p) continue;
    const norm = normalizeBadge(p);
    const weight = PACK_WEIGHTS[norm] || 1;
    if (weight > maxWeight) {
      maxWeight = weight;
      topPack = norm;
    }
  }

  return topPack;
}
