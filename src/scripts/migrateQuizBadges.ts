import fs from 'fs';
import path from 'path';
import {
  CANONICAL_BADGES,
  CanonicalBadge,
  normalizeStrictBadge,
  normalizeBadgeList,
} from '../utils/badgePolicy';

export const MAPPING_BADGES: Record<string, CanonicalBadge> = {
  FREEMIUM: 'FREEMIUM',
  ESSENTIEL: 'ESSENTIEL',
  'LIVE+': 'LIVE+',
  'REVISION+': 'REVISION+',
  INTEGRAL: 'INTEGRAL',
};

export const normalizeQuizBadge = (badge: string): CanonicalBadge => {
  return normalizeStrictBadge(badge, 'FREEMIUM');
};

export const migrateQuizBadges = async (dbInstance?: any): Promise<number> => {
  try {
    let modifiedCount = 0;
    const dbPath = process.env.DATA_PATH || path.join(process.cwd(), 'db_sandbox.json');
    let db = dbInstance;

    if (!db && fs.existsSync(dbPath)) {
      try {
        db = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
      } catch (e) {
        console.error('Impossible de charger db_sandbox.json pour la migration quiz:', e);
      }
    }

    if (!db) {
      return 0;
    }

    const quizCollections = ['interactiveQuizzes', 'quizzes', 'evaluations'];

    for (const collectionKey of quizCollections) {
      if (!Array.isArray(db[collectionKey])) continue;
      for (const quiz of db[collectionKey]) {
        let updated = false;

        const rawList =
          Array.isArray(quiz.allowedBadges) && quiz.allowedBadges.length > 0
            ? quiz.allowedBadges
            : Array.isArray(quiz.allowedTiers) && quiz.allowedTiers.length > 0
            ? quiz.allowedTiers
            : Array.isArray(quiz.targetTiers) && quiz.targetTiers.length > 0
            ? quiz.targetTiers
            : Array.isArray(quiz.target?.userCategories) && quiz.target.userCategories.length > 0
            ? quiz.target.userCategories
            : quiz.requiredBadge
            ? [quiz.requiredBadge]
            : quiz.badge
            ? [quiz.badge]
            : [quiz.isPremium ? 'ESSENTIEL' : 'FREEMIUM'];

        const cleanList = normalizeBadgeList(rawList);
        const finalBadges: CanonicalBadge[] =
          cleanList.length > 0 ? cleanList : [quiz.isPremium ? 'ESSENTIEL' : 'FREEMIUM'];
        const primaryBadge: CanonicalBadge = finalBadges[0];

        if (quiz.requiredBadge !== primaryBadge) {
          quiz.requiredBadge = primaryBadge;
          updated = true;
        }
        if (quiz.badge !== undefined && quiz.badge !== primaryBadge) {
          quiz.badge = primaryBadge;
          updated = true;
        }
        if (quiz.badgeType !== undefined && quiz.badgeType !== primaryBadge) {
          quiz.badgeType = primaryBadge;
          updated = true;
        }

        for (const key of ['allowedBadges', 'allowedTiers', 'targetTiers'] as const) {
          if (JSON.stringify(quiz[key]) !== JSON.stringify(finalBadges)) {
            quiz[key] = [...finalBadges];
            updated = true;
          }
        }

        if (Array.isArray(quiz.categoriesAllowed)) {
          const cleanCats = normalizeBadgeList(quiz.categoriesAllowed);
          if (JSON.stringify(quiz.categoriesAllowed) !== JSON.stringify(cleanCats)) {
            quiz.categoriesAllowed = cleanCats.length > 0 ? cleanCats : [...finalBadges];
            updated = true;
          }
        }

        if (quiz.target && typeof quiz.target === 'object') {
          if (JSON.stringify(quiz.target.userCategories) !== JSON.stringify(finalBadges)) {
            quiz.target.userCategories = [...finalBadges];
            updated = true;
          }
        }

        if (typeof quiz.isPremium !== 'boolean') {
          quiz.isPremium = !finalBadges.includes('FREEMIUM');
          updated = true;
        }

        if (updated) {
          modifiedCount++;
        }
      }
    }

    if (!dbInstance && modifiedCount > 0 && fs.existsSync(dbPath)) {
      fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf-8');
    }

    return modifiedCount;
  } catch (error) {
    console.error('Erreur lors de la migration des Quiz:', error);
    return 0;
  }
};

export { CANONICAL_BADGES };
export default migrateQuizBadges;
