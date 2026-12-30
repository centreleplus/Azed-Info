import {
  CanonicalBadge,
  isCanonicalBadge,
  normalizeStrictBadge,
  normalizeStrictBadgeDetailed,
  normalizeBadgeList,
} from '../utils/badgePolicy';

let hasRunAutoGlobalMigration = false;

export const autoGlobalMigration = (db?: any, options?: { force?: boolean }): number => {
  if (hasRunAutoGlobalMigration && !options?.force) {
    return 0;
  }
  hasRunAutoGlobalMigration = true;

  try {
    let updatedCount = 0;
    if (!db || typeof db !== 'object') return 0;

    const quarantined: Array<{ collection: string; id: string; raw: unknown }> = [];

    // 1. Users (students, agents, admins) — NEVER alter quizHistory, quizProgress, purchaseHistory, purchases
    if (Array.isArray(db.users)) {
      for (const u of db.users) {
        if (!u || typeof u !== 'object') continue;
        let isUpdated = false;

        if (u.role === 'admin' || u.role === 'agent') {
          if (u.status !== 'disabled' && u.status !== 'pending' && u.status !== 'active') {
            u.status = 'active';
            isUpdated = true;
          }
          // Clean any residual non-canonical badge fields if present on staff accounts
          for (const field of ['badge', 'activeBadge', 'statusBadge', 'badgeLabel', 'tier', 'tierBadge', 'tierCategory', 'subscriptionTier', 'userCategory'] as const) {
            if (u[field] && !isCanonicalBadge(u[field])) {
              const res = normalizeStrictBadgeDetailed(u[field]);
              if (res.valid && res.badge) {
                u[field] = res.badge;
                isUpdated = true;
              }
            }
          }
          if (isUpdated) updatedCount++;
          continue;
        }

        const rawCandidate =
          u.activeBadge ||
          u.badge ||
          u.subscriptionBadge ||
          u.statusBadge ||
          u.userCategory ||
          u.tier ||
          u.subscriptionTier ||
          u.offer ||
          'FREEMIUM';
        const res = normalizeStrictBadgeDetailed(rawCandidate);
        const cleanBadge: CanonicalBadge = res.valid && res.badge ? res.badge : 'FREEMIUM';
        if (res.quarantined) {
          quarantined.push({ collection: 'users', id: String(u.id || u.email), raw: rawCandidate });
        }

        const badgeFields = [
          'badge',
          'activeBadge',
          'statusBadge',
          'userCategory',
          'tier',
          'offer',
          'subscriptionTier',
          'subscriptionBadge',
          'badgeLabel',
          'badge_label',
          'tierBadge',
          'tierCategory',
        ] as const;

        for (const f of badgeFields) {
          if (u[f] !== cleanBadge) {
            u[f] = cleanBadge;
            isUpdated = true;
          }
        }

        if (JSON.stringify(u.activePackages) !== JSON.stringify([cleanBadge])) {
          u.activePackages = [cleanBadge];
          isUpdated = true;
        }
        if (JSON.stringify(u.packs) !== JSON.stringify([cleanBadge])) {
          u.packs = [cleanBadge];
          isUpdated = true;
        }

        const expectedAccountType = cleanBadge === 'FREEMIUM' ? 'freemium' : 'premium';
        if (u.accountType !== expectedAccountType) {
          u.accountType = expectedAccountType;
          isUpdated = true;
        }

        if (u.status !== 'disabled' && u.status !== 'pending' && u.status !== 'active') {
          u.status = 'active';
          isUpdated = true;
        }

        if (isUpdated) updatedCount++;
      }
    }

    // 2. Courses / Documents — NEVER alter fileUrl, downloadsCount, or physical uploads
    if (Array.isArray(db.courses)) {
      for (const d of db.courses) {
        if (!d || typeof d !== 'object') continue;
        let isUpdated = false;

        const rawList: unknown[] =
          Array.isArray(d.allowedBadges) && d.allowedBadges.length > 0
            ? d.allowedBadges
            : Array.isArray(d.allowedTiers) && d.allowedTiers.length > 0
            ? d.allowedTiers
            : Array.isArray(d.targetTiers) && d.targetTiers.length > 0
            ? d.targetTiers
            : Array.isArray(d.target?.userCategories) && d.target.userCategories.length > 0
            ? d.target.userCategories
            : [d.badgeRequired || d.requiredBadge || d.badge || (d.isPremium ? 'ESSENTIEL' : 'FREEMIUM')];

        for (const r of rawList) {
          const check = normalizeStrictBadgeDetailed(r);
          if (check.quarantined) {
            quarantined.push({ collection: 'courses', id: String(d.id), raw: r });
          }
        }

        const cleanArray = normalizeBadgeList(rawList);
        const finalBadges: CanonicalBadge[] =
          cleanArray.length > 0 ? cleanArray : [d.isPremium ? 'ESSENTIEL' : 'FREEMIUM'];
        const primaryBadge: CanonicalBadge = finalBadges[0];

        if (d.badgeRequired !== primaryBadge) {
          d.badgeRequired = primaryBadge;
          isUpdated = true;
        }
        if (d.requiredBadge !== primaryBadge) {
          d.requiredBadge = primaryBadge;
          isUpdated = true;
        }
        if (d.badge !== primaryBadge) {
          d.badge = primaryBadge;
          isUpdated = true;
        }

        for (const key of ['allowedTiers', 'targetTiers', 'allowedBadges', 'accessTiers', 'tiers'] as const) {
          if (JSON.stringify(d[key]) !== JSON.stringify(finalBadges)) {
            d[key] = [...finalBadges];
            isUpdated = true;
          }
        }

        if (d.target && typeof d.target === 'object') {
          if (JSON.stringify(d.target.userCategories) !== JSON.stringify(finalBadges)) {
            d.target.userCategories = [...finalBadges];
            isUpdated = true;
          }
        }

        if (d.isPublished === undefined) {
          d.isPublished = true;
          isUpdated = true;
        }
        if (d.isInternalAdminOnly === undefined) {
          d.isInternalAdminOnly = false;
          isUpdated = true;
        }

        if (isUpdated) updatedCount++;
      }
    }

    // 3. Quizzes / Evaluations
    for (const qKey of ['interactiveQuizzes', 'quizzes', 'evaluations'] as const) {
      if (!Array.isArray(db[qKey])) continue;
      for (const q of db[qKey]) {
        if (!q || typeof q !== 'object') continue;
        let isUpdated = false;

        const rawList: unknown[] =
          Array.isArray(q.allowedBadges) && q.allowedBadges.length > 0
            ? q.allowedBadges
            : Array.isArray(q.allowedTiers) && q.allowedTiers.length > 0
            ? q.allowedTiers
            : Array.isArray(q.targetTiers) && q.targetTiers.length > 0
            ? q.targetTiers
            : Array.isArray(q.target?.userCategories) && q.target.userCategories.length > 0
            ? q.target.userCategories
            : [q.requiredBadge || (q.isPremium ? 'ESSENTIEL' : 'FREEMIUM')];

        const cleanArr = normalizeBadgeList(rawList);
        const finalBadges: CanonicalBadge[] =
          cleanArr.length > 0 ? cleanArr : [q.isPremium ? 'ESSENTIEL' : 'FREEMIUM'];
        const primaryBadge: CanonicalBadge = finalBadges[0];

        if (q.requiredBadge !== primaryBadge) {
          q.requiredBadge = primaryBadge;
          isUpdated = true;
        }

        for (const f of ['allowedBadges', 'allowedTiers', 'targetTiers'] as const) {
          if (JSON.stringify(q[f]) !== JSON.stringify(finalBadges)) {
            q[f] = [...finalBadges];
            isUpdated = true;
          }
        }

        if (q.target && typeof q.target === 'object') {
          if (JSON.stringify(q.target.userCategories) !== JSON.stringify(finalBadges)) {
            q.target.userCategories = [...finalBadges];
            isUpdated = true;
          }
        }

        if (isUpdated) updatedCount++;
      }
    }

    // 4. Offers / Products / Live sessions / TodoEvents (if badge fields exist)
    for (const colKey of ['signUpOffers', 'offers', 'products', 'liveSessions', 'revisions', 'todoEvents'] as const) {
      if (!Array.isArray(db[colKey])) continue;
      for (const item of db[colKey]) {
        if (!item || typeof item !== 'object') continue;
        let isUpdated = false;
        for (const field of ['badgeLabel', 'badge', 'requiredBadge', 'category', 'tier'] as const) {
          if (item[field] && typeof item[field] === 'string' && !isCanonicalBadge(item[field])) {
            const mapped = normalizeStrictBadge(item[field], null);
            if (mapped) {
              item[field] = mapped;
              isUpdated = true;
            }
          }
        }
        if (Array.isArray(item.allowedBadges)) {
          const clean = normalizeBadgeList(item.allowedBadges);
          if (clean.length > 0 && JSON.stringify(item.allowedBadges) !== JSON.stringify(clean)) {
            item.allowedBadges = clean;
            isUpdated = true;
          }
        }
        if (isUpdated) updatedCount++;
      }
    }

    if (quarantined.length > 0) {
      console.warn('[MIGRATION BADGES] Valeurs invalides mises en quarantaine:', quarantined);
    }

    if (updatedCount > 0) {
      console.log(`[MIGRATION SYSTEME] BDD harmonisée (5 badges canoniques stricts) : ${updatedCount} éléments mis à jour.`);
    }
    return updatedCount;
  } catch (err) {
    console.error('[MIGRATION SYSTEME] Erreur lors de la migration BDD:', err);
    return 0;
  }
};

export default autoGlobalMigration;
