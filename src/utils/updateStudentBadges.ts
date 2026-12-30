import { OfferPack } from '../types/offers';
import { normalizeStrictBadge } from './badgePolicy';

export const updateExistingStudentsBadges = async (
  studentsList: any[],
  activePacks: (OfferPack | any)[]
) => {
  return studentsList.map((student) => {
    const studentBadge = normalizeStrictBadge(
      student.activeBadge || student.badge || student.subscriptionCategory || student.packCategory || student.accountType,
      'FREEMIUM'
    );

    const matchingPack =
      activePacks.find((p) => p.id === (student.packId || student.pack_id)) ||
      activePacks.find(
        (p) => normalizeStrictBadge(p.category || p.badgeLabel || p.badge, null) === studentBadge
      ) ||
      activePacks.find((p) => normalizeStrictBadge(p.category, null) === 'FREEMIUM');

    const resolvedBadge = matchingPack
      ? normalizeStrictBadge(matchingPack.category || matchingPack.badgeLabel || matchingPack.badge, studentBadge)
      : studentBadge;

    return {
      ...student,
      badge: resolvedBadge,
      activeBadge: resolvedBadge,
      badgeLabel: resolvedBadge,
      badge_label: resolvedBadge,
      packCategory: resolvedBadge,
      badgeType: matchingPack ? matchingPack.badgeType || matchingPack.badge_type : student.badgeType,
      updatedAt: new Date().toISOString(),
    };
  });
};

export default updateExistingStudentsBadges;
