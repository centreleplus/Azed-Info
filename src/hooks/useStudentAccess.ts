import { useEffect, useState } from 'react';
import { useRealtimeSync } from '../lib/useRealtimeSync';
import { extractCanonicalDocBadges, hasBadgeAccess, resolveUserCanonicalBadge } from '../utils/badgePolicy';

export const useStudentAccess = (initialUser: any) => {
  const [user, setUser] = useState(initialUser);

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
      rawType === 'ADMIN_STUDENT_LIST_UPDATED'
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

  // Fonction utilitaire de vérification de déblocage de fichier (set-membership strict)
  const canDownloadDocument = (doc: any) => {
    if (!user) return false;
    if (user.isBlocked || user.status === 'disabled' || user.status === 'Bloqué') return false;
    const role = String(user.role || 'student').toLowerCase();
    if (role === 'admin' || role === 'agent') return true;
    if (doc?.isLocked === true) return false;

    const userBadge = resolveUserCanonicalBadge(user);
    const docBadges = extractCanonicalDocBadges(doc);
    return hasBadgeAccess(userBadge, docBadges);
  };

  return { user, canDownloadDocument };
};

export default useStudentAccess;
