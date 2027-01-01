import React, { useContext, useState, useEffect } from 'react';
import { UserContext, ZED_BADGE_EVENT, ZED_BADGE_SYNC_EVENT } from './AuthContext';
import { AcademicLevel, AcademicSection } from './BadgeResolver';
import { CategoryKey, parseUserCategory } from './BadgeMapper';
import { UnifiedBadge, SYSTEM_BADGES, UserCategory } from './BadgeConfig';
import { ZED_USER_DATA_SYNCED_EVENT } from '../services/UserService';
import { normalizeSubscriptionTier } from '../constants/packages';
import { normalizeBadge } from '../constants/badges';
import { StudentBadgeView } from './StudentBadgeView';
import { check20PercentDiscountEligibility, SPECIAL_DISCOUNT_20_BADGE } from '../utils/pricingDiscount';

interface StudentProfileHeaderProps {
  fullName: string;
  email: string;
  level: AcademicLevel | string;
  section: AcademicSection | string;
  userCategory?: CategoryKey | string;
  avatarUrl?: string;
}

export const StudentProfileHeader: React.FC<StudentProfileHeaderProps> = ({
  fullName,
  email,
  level,
  section,
  userCategory = "FREEMIUM"
}) => {
  const auth = useContext(UserContext);
  const [badgeState, setBadgeState] = useState<string>(() => {
    return (auth?.user?.activeBadge || auth?.user?.badge || userCategory || "FREEMIUM").toString();
  });
  const [levelState, setLevelState] = useState<string>(() => {
    return (auth?.user?.grade || auth?.user?.level || (auth?.user as any)?.academicLevel || (auth?.user as any)?.niveau || level || "4ème").toString();
  });
  const [sectionState, setSectionState] = useState<string>(() => {
    return (auth?.user?.section || (auth?.user as any)?.stream || (auth?.user as any)?.filiere || section || "").toString();
  });
  const [nameState, setNameState] = useState<string>(() => {
    return (auth?.user?.fullName || (auth?.user as any)?.name || fullName || "").toString();
  });

  useEffect(() => {
    if (auth?.user?.activeBadge || auth?.user?.badge) {
      setBadgeState(auth.user.activeBadge || auth.user.badge);
    }
    const nextLevel = auth?.user?.grade || auth?.user?.level || (auth?.user as any)?.academicLevel || (auth?.user as any)?.niveau || level;
    if (nextLevel) setLevelState(String(nextLevel));
    const nextSection = auth?.user?.section || (auth?.user as any)?.stream || (auth?.user as any)?.filiere || section;
    if (nextSection !== undefined) setSectionState(String(nextSection));
    const nextName = auth?.user?.fullName || (auth?.user as any)?.name || fullName;
    if (nextName) setNameState(String(nextName));
  }, [
    auth?.user?.activeBadge,
    auth?.user?.badge,
    auth?.user?.grade,
    auth?.user?.level,
    (auth?.user as any)?.academicLevel,
    (auth?.user as any)?.niveau,
    auth?.user?.section,
    (auth?.user as any)?.stream,
    (auth?.user as any)?.filiere,
    auth?.user?.fullName,
    level,
    section,
    fullName
  ]);

  useEffect(() => {
    const handleSync = (e: any) => {
      const raw = e?.detail;
      if (!raw) return;
      const detail = raw?.payload || raw?.user || raw?.studentData || raw;
      const targetId = detail?.userId || detail?.id || detail?._id;
      const targetEmail = String(detail?.email || "").toLowerCase().trim();
      const curId = auth?.user?.id || (auth?.user as any)?._id;
      const curEmail = String(auth?.user?.email || email || "").toLowerCase().trim();
      if (targetId || targetEmail) {
        const matchId = targetId && (curId === targetId || curEmail === String(targetId).toLowerCase().trim());
        const matchEmail = targetEmail && curEmail === targetEmail;
        if (!matchId && !matchEmail) return;
      }

      const newBadge = detail.activeBadge || detail.badge || detail.newBadge || detail.subscriptionTier || detail.userCategory;
      if (newBadge) {
        setBadgeState(normalizeSubscriptionTier(newBadge));
      }
      const newLevel = detail.grade || detail.level || detail.academicLevel || detail.niveau;
      if (newLevel) {
        setLevelState(String(newLevel));
      }
      const newSection = detail.section || detail.stream || detail.filiere;
      if (newSection) {
        setSectionState(String(newSection));
      }
      const newName = detail.fullName || detail.name;
      if (newName) {
        setNameState(String(newName));
      }
    };

    const handleRealtime = (e: any) => {
      const msg = e?.detail;
      const t = String(msg?.type || "").toUpperCase();
      if (t === "USER_BADGE_UPDATED" || t === "ENTITLEMENT_SYNC" || t === "ACCOUNT_UPDATED" || t === "USER_UPDATED") {
        handleSync({ detail: msg });
      }
    };

    window.addEventListener(ZED_USER_DATA_SYNCED_EVENT as any, handleSync);
    window.addEventListener(ZED_BADGE_EVENT as any, handleSync);
    window.addEventListener(ZED_BADGE_SYNC_EVENT as any, handleSync);
    window.addEventListener("user-badge-updated" as any, handleSync);
    window.addEventListener("realtime-event" as any, handleRealtime);

    return () => {
      window.removeEventListener(ZED_USER_DATA_SYNCED_EVENT as any, handleSync);
      window.removeEventListener(ZED_BADGE_EVENT as any, handleSync);
      window.removeEventListener(ZED_BADGE_SYNC_EVENT as any, handleSync);
      window.removeEventListener("user-badge-updated" as any, handleSync);
      window.removeEventListener("realtime-event" as any, handleRealtime);
    };
  }, [auth?.user?.id, auth?.user?.email, email]);

  const activeBadge = normalizeBadge(badgeState || auth?.user?.badge || userCategory || "FREEMIUM");
  const activeLevel = levelState || level || "4ème";
  const activeSection = sectionState || section || "";
  const activeName = nameState || fullName || "Élève";
  const isEligibleSpecial20 = check20PercentDiscountEligibility(activeLevel, activeSection);

  return (
    <div className="flex flex-col md:flex-row items-start md:items-center justify-between p-6 bg-white rounded-2xl border border-slate-100 shadow-xs gap-4 text-left">
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xl font-bold text-slate-700 shrink-0">
          {(activeName || "E").charAt(0).toUpperCase()}
        </div>
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-xl font-bold text-slate-900">{activeName}</h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 uppercase">
              STUDENT
            </span>
            {/* BADGE DYNAMIQUE DE L'ÉLÈVE */}
            <StudentBadgeView badge={activeBadge} />
            {isEligibleSpecial20 && (
              <span
                className="text-[10px] font-black px-2.5 py-1 rounded-xl bg-rose-600 text-white border border-rose-700 shadow-xs uppercase tracking-wider inline-flex items-center gap-1"
                title="Badge attribué : REMISE_SPÉCIALE_20"
              >
                🔥 Remise Spéciale -20% ({SPECIAL_DISCOUNT_20_BADGE})
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            E-mail: <span className="text-slate-700">{email}</span> | Promotion: <span className="font-semibold text-slate-800">{activeLevel} {activeSection && activeSection !== "Tronc Commun" ? activeSection : ""}</span>
          </p>
        </div>
      </div>

      {/* BANNIÈRE RÉCAPITULATIVE DE L'ABONNEMENT */}
      <div className="flex flex-wrap items-center gap-2">
        {isEligibleSpecial20 && (
          <div className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 flex items-center gap-1.5 shadow-2xs">
            <span className="text-[11px] font-extrabold uppercase tracking-wide">
              Offre Spéciale Niveau : -20% Actif
            </span>
          </div>
        )}
        <div className="px-4 py-2.5 rounded-xl border flex items-center gap-2 bg-slate-50 border-slate-200 shadow-xs">
          <span className="text-xs font-black text-slate-900 tracking-wide">
            ABONNEMENT ACTIF :
          </span>
          <StudentBadgeView badge={activeBadge} />
        </div>
      </div>
    </div>
  );
};

export const StudentBadge: React.FC<{
  userCategory?: CategoryKey | string;
  size?: 'sm' | 'md' | 'lg';
  showLabelPrefix?: boolean;
  showIcon?: boolean;
}> = ({
  userCategory = "FREEMIUM",
  size = 'sm',
  showIcon = true
}) => {
  return (
    <UnifiedBadge 
      category={userCategory} 
      size={size} 
      showIcon={showIcon} 
    />
  );
};

export default StudentBadge;
