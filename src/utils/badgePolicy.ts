/**
 * Single source of truth for A-Zed Info canonical access badges.
 * STRICT CASE-SENSITIVE REFERENTIAL (5 values ONLY):
 *   FREEMIUM | ESSENTIEL | LIVE+ | REVISION+ | INTEGRAL
 */

export const CANONICAL_BADGES = [
  'FREEMIUM',
  'ESSENTIEL',
  'LIVE+',
  'REVISION+',
  'INTEGRAL',
] as const;

export type CanonicalBadge = (typeof CANONICAL_BADGES)[number];

export const CANONICAL_BADGE_SET: ReadonlySet<string> = new Set<string>(CANONICAL_BADGES);

export interface StrictBadgeResult {
  badge: CanonicalBadge | null;
  valid: boolean;
  quarantined: boolean;
  raw: unknown;
}

export const BADGE_STYLE_MAP: Record<
  CanonicalBadge,
  { bg: string; text: string; border: string; badgeBg: string; className: string }
> = {
  FREEMIUM: {
    bg: 'bg-gray-100',
    text: 'text-gray-700',
    border: 'border-gray-200',
    badgeBg: 'bg-gray-100',
    className: 'bg-gray-100 text-gray-700 border border-gray-200',
  },
  ESSENTIEL: {
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    badgeBg: 'bg-blue-50',
    className: 'bg-blue-50 text-blue-700 border border-blue-200',
  },
  'LIVE+': {
    bg: 'bg-purple-50',
    text: 'text-purple-700',
    border: 'border-purple-200',
    badgeBg: 'bg-purple-50',
    className: 'bg-purple-50 text-purple-700 border border-purple-200',
  },
  'REVISION+': {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    badgeBg: 'bg-amber-50',
    className: 'bg-amber-50 text-amber-700 border border-amber-200',
  },
  INTEGRAL: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    badgeBg: 'bg-emerald-50',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  },
};

const EXACT_LEGACY_MIGRATION_MAP: Record<string, CanonicalBadge> = {
  FREEMIUM: 'FREEMIUM',
  ESSENTIEL: 'ESSENTIEL',
  'LIVE+': 'LIVE+',
  'REVISION+': 'REVISION+',
  INTEGRAL: 'INTEGRAL',
  FREE: 'FREEMIUM',
  GRATUIT: 'FREEMIUM',
  'OPTION GRATUIT': 'FREEMIUM',
  'OPTION FREEMIUM': 'FREEMIUM',
  PREMIUM: 'ESSENTIEL',
  'PASS ESSENTIEL': 'ESSENTIEL',
  'PREMIUM+': 'LIVE+',
  'PREMIUM_PLUS': 'LIVE+',
  'LIVE +': 'LIVE+',
  'PACK LIVE+': 'LIVE+',
  'PACK LIVE +': 'LIVE+',
  'REVISION +': 'REVISION+',
  'RÉVISION+': 'REVISION+',
  'RÉVISION +': 'REVISION+',
  'PACK REVISION+': 'REVISION+',
  'PACK RÉVISION +': 'REVISION+',
  'PREMIUM++': 'INTEGRAL',
  'PREMIUM_PLUS_PLUS': 'INTEGRAL',
  'INTEGRAL+': 'INTEGRAL',
  INTEGRALE: 'INTEGRAL',
  'INTÉGRALE': 'INTEGRAL',
  'PACK INTEGRALE': 'INTEGRAL',
  'PACK INTÉGRALE': 'INTEGRAL',
  'PACK INTEGRAL': 'INTEGRAL',
};

export function isCanonicalBadge(value: unknown): value is CanonicalBadge {
  return typeof value === 'string' && CANONICAL_BADGE_SET.has(value);
}

export function normalizeStrictBadgeDetailed(raw: unknown): StrictBadgeResult {
  if (raw === null || raw === undefined) {
    return { badge: null, valid: false, quarantined: true, raw };
  }
  if (typeof raw !== 'string') {
    return { badge: null, valid: false, quarantined: true, raw };
  }
  if (isCanonicalBadge(raw)) {
    return { badge: raw, valid: true, quarantined: false, raw };
  }

  const cleaned = raw
    .replace(/^PACK\s+/i, '')
    .replace(/^PASS\s+/i, '')
    .replace(/^OPTION\s+/i, '')
    .replace(/^FORMULE\s+/i, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .trim();

  if (!cleaned) {
    return { badge: null, valid: false, quarantined: true, raw };
  }
  if (isCanonicalBadge(cleaned)) {
    return { badge: cleaned, valid: true, quarantined: false, raw };
  }

  const upperRaw = cleaned.toUpperCase().replace(/\s+/g, ' ');
  if (EXACT_LEGACY_MIGRATION_MAP[upperRaw]) {
    return { badge: EXACT_LEGACY_MIGRATION_MAP[upperRaw], valid: true, quarantined: false, raw };
  }

  const folded = upperRaw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s*\+\s*/g, '+')
    .trim();

  if (EXACT_LEGACY_MIGRATION_MAP[folded]) {
    return { badge: EXACT_LEGACY_MIGRATION_MAP[folded], valid: true, quarantined: false, raw };
  }

  if (folded === 'FREEMIUM' || folded === 'GRATUIT' || folded === 'FREE') {
    return { badge: 'FREEMIUM', valid: true, quarantined: false, raw };
  }
  if (folded === 'ESSENTIEL' || folded === 'ESSENTIAL') {
    return { badge: 'ESSENTIEL', valid: true, quarantined: false, raw };
  }
  if (folded === 'LIVE+' || folded === 'LIVE') {
    return { badge: 'LIVE+', valid: true, quarantined: false, raw };
  }
  if (folded === 'REVISION+' || folded === 'REVISION') {
    return { badge: 'REVISION+', valid: true, quarantined: false, raw };
  }
  if (folded === 'INTEGRAL' || folded === 'INTEGRALE' || folded === 'INTEGRAL+') {
    return { badge: 'INTEGRAL', valid: true, quarantined: false, raw };
  }

  return { badge: null, valid: false, quarantined: true, raw };
}

export function normalizeStrictBadge(raw: unknown, fallback: CanonicalBadge | null = null): CanonicalBadge | null {
  const result = normalizeStrictBadgeDetailed(raw);
  return result.valid && result.badge ? result.badge : fallback;
}

export function normalizeBadgeList(raw: unknown): CanonicalBadge[] {
  const arr = Array.isArray(raw) ? raw : raw !== undefined && raw !== null ? [raw] : [];
  const seen = new Set<CanonicalBadge>();
  for (const item of arr) {
    if (typeof item === 'string' && item.includes(',')) {
      for (const part of item.split(',')) {
        const res = normalizeStrictBadgeDetailed(part.trim());
        if (res.valid && res.badge) seen.add(res.badge);
      }
      continue;
    }
    const res = normalizeStrictBadgeDetailed(item);
    if (res.valid && res.badge) {
      seen.add(res.badge);
    }
  }
  return Array.from(seen);
}

export function extractCanonicalDocBadges(doc: any): CanonicalBadge[] {
  if (!doc || typeof doc !== 'object') return ['FREEMIUM'];

  const candidateLists = [
    doc.allowedBadges,
    doc.allowedTiers,
    doc.targetTiers,
    doc.accessTiers,
    doc.tiers,
    doc.badges,
    doc.target?.userCategories,
    doc.requiredBadge ? [doc.requiredBadge] : null,
    doc.minBadge ? [doc.minBadge] : null,
    doc.tier ? [doc.tier] : null,
  ];

  for (const list of candidateLists) {
    if (Array.isArray(list) && list.length > 0) {
      const normalized = normalizeBadgeList(list);
      if (normalized.length > 0) return normalized;
    }
  }

  if (typeof doc.isPremium === 'boolean') {
    return doc.isPremium ? ['ESSENTIEL'] : ['FREEMIUM'];
  }

  return ['FREEMIUM'];
}

export function normalizeDocBadges(doc: any): CanonicalBadge[] {
  return extractCanonicalDocBadges(doc);
}

/**
 * SET-MEMBERSHIP Authorization:
 * Returns true if user's canonical badge is present within doc's allowed canonical badges.
 */
export function hasBadgeAccess(
  userBadgeRaw: unknown,
  docBadgesRaw: unknown
): boolean {
  const userRes = normalizeStrictBadgeDetailed(userBadgeRaw);
  if (!userRes.valid || !userRes.badge) {
    return false;
  }

  const allowedBadges = normalizeBadgeList(docBadgesRaw);
  if (allowedBadges.length === 0) {
    return false;
  }

  return allowedBadges.includes(userRes.badge);
}

export function resolveUserCanonicalBadge(user: any): CanonicalBadge | null {
  if (!user || typeof user !== 'object') return 'FREEMIUM';
  const candidates = [
    user.activeBadge,
    user.badge,
    user.statusBadge,
    user.subscriptionBadge,
    user.tierBadge,
    user.badgeLabel,
    user.badge_label,
    user.tier,
    user.tierCategory,
    user.subscriptionTier,
    user.subscriptionType,
    user.subscriptionPlan,
    user.pack,
    user.forfait,
    user.userCategory,
    user.offer,
    user.packCategory,
    Array.isArray(user.activePackages) ? user.activePackages[0] : undefined,
    Array.isArray(user.packs) ? user.packs[0] : undefined,
    user.accountType,
  ];

  for (const c of candidates) {
    if (c === undefined || c === null || c === '') continue;
    const str = String(c).trim();
    if (str === 'active' || str === 'pending' || str === 'disabled') continue;
    const res = normalizeStrictBadgeDetailed(str);
    if (res.valid && res.badge) {
      return res.badge;
    }
  }

  return 'FREEMIUM';
}

export function redactLockedDocument<T extends Record<string, any>>(doc: T): T {
  const allowedBadges = extractCanonicalDocBadges(doc);
  return {
    ...doc,
    isLocked: true,
    locked: true,
    accessDenied: true,
    requiredBadge: allowedBadges[0] || 'ESSENTIEL',
    allowedBadges,
    allowedTiers: allowedBadges,
    targetTiers: allowedBadges,
    fileUrl: '',
    file_url: '',
    videoUrl: '',
    supportUrl: '',
    support_url: '',
    pdfUrl: '',
    url: '',
    storageKey: '',
    solutionCode: '',
    textContent: '',
  };
}
