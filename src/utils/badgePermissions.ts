import { hasBadgeAccess } from './badgePolicy';
import { BADGE_HIERARCHY } from '../constants/badges';

export const normalizeText = (text: string = ''): string => {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
};

export const BADGE_LEVELS: Record<string, number> = {
  ...BADGE_HIERARCHY,
};

/**
 * STRICT exact-match document access check backed by badgePolicy.hasBadgeAccess.
 */
export const canAccessDocument = (
  userBadge: string = 'FREEMIUM',
  requiredBadge: string | string[] = 'FREEMIUM'
): boolean => {
  return hasBadgeAccess(userBadge, Array.isArray(requiredBadge) ? requiredBadge : [requiredBadge]);
};
