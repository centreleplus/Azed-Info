import { useEffect, useState } from 'react';
import { useRealtimeSync } from '../lib/useRealtimeSync';
import { extractCanonicalDocBadges, hasBadgeAccess, resolveUserCanonicalBadge } from '../utils/badgePolicy';

export function canAccessContent(user: any, content: any): boolean {
  if (!user) return false;
  if (user.isBlocked || user.status === 'disabled' || user.status === 'Bloqué') return false;

  const role = String(user.role || 'student').toLowerCase();
  if (role === 'admin' || role === 'agent') return true;
  if (content?.isLocked === true) return false;

  // 1. Verify academic level / grade and section / branch
  const userLevel = (user.academicLevel || user.grade || user.level || '').toLowerCase().trim();
  const userSection = (user.section || user.filiere || user.stream || '').toLowerCase().trim();

  const contentLevel = (content.academicLevel || content.grade || content.level || 'Tous').toLowerCase().trim();
  const contentSection = (content.section || content.filiere || content.field || 'Tous').toLowerCase().trim();

  const levelMatch =
    contentLevel.includes('tous') ||
    !userLevel ||
    contentLevel === userLevel ||
    (userLevel.includes('4') && contentLevel.includes('4')) ||
    (userLevel.includes('bac') && contentLevel.includes('4'));

  const sectionMatch =
    contentSection.includes('tous') ||
    contentSection.includes('toutes') ||
    !userSection ||
    contentSection === userSection ||
    contentSection.includes(userSection) ||
    userSection.includes(contentSection);

  if (!levelMatch || !sectionMatch) return false;

  // 2. Verify strict canonical set-membership badge entitlement
  const userBadge = resolveUserCanonicalBadge(user);
  const docBadges = extractCanonicalDocBadges(content);
  return hasBadgeAccess(userBadge, docBadges);
}

export const useUserAccess = (initialUser?: any) => {
  const [user, setUser] = useState<any>(() => {
    if (initialUser) return initialUser;
    try {
      const stored = localStorage.getItem('current_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (initialUser) {
      setUser(initialUser);
    }
  }, [initialUser]);

  useRealtimeSync((msg) => {
    const rawType = String(msg?.type || '').toUpperCase();
    if (
      rawType === 'USER_BADGE_UPDATED' ||
      rawType === 'ENTITLEMENT_SYNC' ||
      rawType === 'PROFILE_UPDATED_BY_ADMIN' ||
      rawType === 'ACCOUNT_UPDATED' ||
      rawType === 'USER_UPDATED' ||
      rawType === 'ADMIN_STUDENT_LIST_UPDATED' ||
      rawType === 'ADMIN_REFRESH_USERS_LIST'
    ) {
      const updated = msg.userProfile || msg.studentData || msg.user || msg.payload;
      if (updated && user && (updated.id === user.id || updated._id === user._id || updated.userId === user.id || updated.email?.toLowerCase() === user.email?.toLowerCase())) {
        const merged = { ...user, ...updated };
        setUser(merged);
        try {
          localStorage.setItem('current_user', JSON.stringify(merged));
        } catch (e) {}
      }
    }
  });

  const checkAccess = (content: any) => canAccessContent(user, content);

  return { user, canAccessContent: checkAccess, checkAccess };
};

export default useUserAccess;
