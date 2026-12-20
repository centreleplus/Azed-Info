import React, { useState } from "react";
import { 
  Users, 
  Search, 
  Filter, 
  Check, 
  Trash2, 
  Edit, 
  Lock, 
  Unlock, 
  GraduationCap, 
  Sparkles, 
  Crown, 
  KeyRound,
  RotateCcw,
  Eye,
  EyeOff,
  Copy,
  MapPin,
  Building2,
  Clock,
  Mail,
  X
} from "lucide-react";
import { User } from "../../types";
import MetricCard from "../MetricCard";
import { normalizeBadge } from "../../constants/badges";
import { DynamicPagination } from "../DynamicPagination";
import { EditUserModal, normalizeStudyGroup, normalizeAcademicLevel } from "./EditUserModal";
import { MultiSelectCheckboxFilter } from "./MultiSelectCheckboxFilter";
import { DeleteConfirmModal } from "../DeleteConfirmModal";
import { syncAndSaveUser } from "../../services/UserService";
import { handleAdminBadgeChange } from "../AuthContext";

const GRADES_OPTIONS = ["1ère", "2ème", "3ème", "4ème"];
const SECTIONS_OPTIONS = [
  "Sciences de l'Informatique",
  "Mathématiques",
  "Sciences Expérimentales",
  "Sciences Techniques",
  "Économie & Gestion",
  "Lettres",
  "Sport"
];
const BADGE_OPTIONS = ["FREEMIUM", "ESSENTIEL", "LIVE+", "REVISION+", "INTEGRAL"] as const;
const GROUP_OPTIONS = ["Non assigné", ...Array.from({ length: 26 }, (_, i) => `Gr.${String.fromCharCode(65 + i)}`)];

const getBadgeSelectClasses = (badge: string): string => {
  switch (badge) {
    case "INTEGRAL":
      return "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700";
    case "REVISION+":
      return "bg-purple-50 text-purple-800 border-purple-300 dark:bg-purple-950/50 dark:text-purple-200 dark:border-purple-700";
    case "LIVE+":
      return "bg-indigo-50 text-indigo-800 border-indigo-300 dark:bg-indigo-950/50 dark:text-indigo-200 dark:border-indigo-700";
    case "ESSENTIEL":
      return "bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/50 dark:text-blue-200 dark:border-blue-700";
    default:
      return "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
};

const formatConnectionDateTime = (rawDate?: string | null): { datePart: string; timePart: string } => {
  if (!rawDate) {
    return { datePart: "Non connecté", timePart: "—" };
  }
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return { datePart: String(rawDate), timePart: "" };
  }
  const datePart = parsed.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
  const timePart = parsed.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit"
  });
  return { datePart, timePart };
};

export interface AdminUsersProps {
  users: User[];
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  currentUser: User;
  onRefresh?: () => void;
  onShowFeedback?: (msg: string, type?: "success" | "error") => void;
  passwordResets?: any[];
  onRefreshPasswordResets?: () => void;
}

export const AdminUsers: React.FC<AdminUsersProps> = ({
  users = [],
  setUsers,
  onRefresh,
  onShowFeedback,
  passwordResets = [],
  onRefreshPasswordResets
}) => {
  const [userSubTab, setUserSubTab] = useState<"students" | "resets">("students");
  const [userSearch, setUserSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string[]>([]);
  const [sectionFilter, setSectionFilter] = useState<string[]>([]);
  const [groupFilter, setGroupFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);

  // Per-row password visibility & copy feedback
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Modals state
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<any>(null);
  const [selectedUserForDelete, setSelectedUserForDelete] = useState<any>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const togglePasswordVisibility = (userId: string) => {
    setVisiblePasswords((prev) => ({ ...prev, [userId]: !prev[userId] }));
  };

  const handleCopyText = (text: string, key: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedField(key);
    setTimeout(() => {
      setCopiedField((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  const studentList = users.filter((u) => u.role === "student" || !u.role);
  const totalActive = studentList.filter(
    (u) =>
      ((u.status as any) === "active" || (u.status as any) === "actif" || u.verified === true) &&
      !(u as any).isBlocked &&
      u.status !== "disabled" &&
      (u.status as any) !== "blocked"
  ).length;
  const freemiumCount = studentList.filter((u) => {
    const b = normalizeBadge(
      (u as any).activeBadge ||
        u.badge ||
        (u as any).subscriptionBadge ||
        u.userCategory ||
        u.subscriptionType ||
        (u.packs && u.packs[0]) ||
        u.badgeLabel ||
        "FREEMIUM"
    );
    return b === "FREEMIUM";
  }).length;
  const premiumCount = studentList.length - freemiumCount;

  // Filter students
  const filteredStudents = studentList.filter((u) => {
    if (userSearch) {
      const q = userSearch.toLowerCase();
      const matchName = (u.fullName || (u as any).name || "").toLowerCase().includes(q);
      const matchEmail = (u.email || "").toLowerCase().includes(q);
      const matchPhone = (u.phone || "").toLowerCase().includes(q);
      const matchCity = (u.city || (u as any).governorate || "").toLowerCase().includes(q);
      const matchSchool = (u.highSchool || (u as any).schoolName || "").toLowerCase().includes(q);
      const matchGroup = normalizeStudyGroup(u.groupe_etude || u.studyGroup).toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchPhone && !matchCity && !matchSchool && !matchGroup) return false;
    }
    if (gradeFilter.length > 0) {
      const g = (u.grade || u.level || "").toLowerCase();
      const matchesGrade = gradeFilter.some((sel) => g.includes(sel.toLowerCase()));
      if (!matchesGrade) return false;
    }
    if (sectionFilter.length > 0) {
      const s = (u.section || u.stream || "").toLowerCase();
      const matchesSection = sectionFilter.some((sel) => s.includes(sel.toLowerCase()));
      if (!matchesSection) return false;
    }
    if (groupFilter.length > 0) {
      const grp = normalizeStudyGroup(u.groupe_etude || u.studyGroup);
      const matchesGroup = groupFilter.some((sel) =>
        sel === "Non assigné" ? grp === "Non assigné" : grp === sel
      );
      if (!matchesGroup) return false;
    }
    if (statusFilter.length > 0) {
      const isBlocked =
        (u as any).isBlocked === true ||
        u.status === "disabled" ||
        (u.status as any) === "blocked" ||
        (u as any).accountStatus === "BLOCKED";
      const isActive =
        !isBlocked &&
        ((u.status as any) === "active" || (u.status as any) === "actif" || u.verified === true);
      const isHold =
        !isBlocked && ((u.status as any) === "pending" || (u.status as any) === "hold");
      const matchesStatus = statusFilter.some((sel) => {
        if (sel === "ACTIVE") return isActive;
        if (sel === "HOLD") return isHold;
        if (sel === "BLOCKED") return isBlocked;
        return false;
      });
      if (!matchesStatus) return false;
    }
    return true;
  });

  const itemsPerPage = 12;
  const paginatedStudents = filteredStudents.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleUpdateBadge = async (userId: string, newBadge: string) => {
    try {
      const canonical = normalizeBadge(newBadge);
      const targetUser = users.find((u) => u.id === userId);
      const isFreemium = canonical === "FREEMIUM";

      // 1. Mise à jour immédiate de l'état local Admin (0ms délai — synchronise Col 1, Col 6 et les cartes KPI)
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? ({
                ...u,
                badge: canonical as any,
                activeBadge: canonical,
                statusBadge: canonical,
                subscriptionBadge: canonical,
                userCategory: canonical,
                subscriptionType: canonical,
                subscriptionTier: canonical,
                offer: canonical,
                pack: canonical,
                badgeLabel: canonical,
                tier: canonical,
                tierCategory: canonical,
                tierBadge: canonical,
                accountType: isFreemium ? "freemium" : "premium",
                isPremium: !isFreemium,
                plan: isFreemium ? "FREEMIUM" : "PREMIUM",
                packs: [canonical],
                activePackages: [canonical]
              } as User)
            : u
        )
      );

      // 2. Synchronisation temps réel (0ms délai) avec le profil/session de l'étudiant via UserService & AuthContext
      syncAndSaveUser({
        id: userId,
        email: targetUser?.email,
        badge: canonical,
        activeBadge: canonical,
        subscriptionTier: canonical,
        subscriptionType: canonical,
        userCategory: canonical
      });
      handleAdminBadgeChange(userId, canonical, targetUser?.email);

      // 3. Persistance immédiate en base de données via /api/admin/users/status (préserve status='active' et met à jour tous les champs)
      const res = await fetch("/api/admin/users/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          badge: canonical,
          activeBadge: canonical,
          subscriptionType: canonical,
          subscriptionTier: canonical,
          userCategory: canonical,
          packs: [canonical],
          accountType: isFreemium ? "freemium" : "premium"
        })
      });

      if (!res.ok) {
        const fallbackRes = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/badge`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            badge: canonical,
            activeBadge: canonical,
            newBadge: canonical,
            subscriptionTier: canonical
          })
        });
        if (!fallbackRes.ok) {
          throw new Error("Erreur mise à jour badge");
        }
      }

      if (onShowFeedback) onShowFeedback(`Badge mis à jour : ${canonical}`, "success");
    } catch (err: any) {
      if (onShowFeedback) onShowFeedback(err.message || "Erreur de mise à jour", "error");
    }
  };

  const handleUpdateGroup = async (userId: string, newGroupValue: string) => {
    try {
      const normalizedGrp = normalizeStudyGroup(newGroupValue);
      const storedGrp = normalizedGrp === "Non assigné" ? "" : normalizedGrp;
      const targetUser = users.find((u) => u.id === userId);

      // Mise à jour immédiate de l'état local Admin
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? ({
                ...u,
                groupe_etude: storedGrp,
                studyGroup: storedGrp
              } as User)
            : u
        )
      );

      // Synchronisation immédiate avec le profil/session de l'étudiant connecté
      syncAndSaveUser({
        id: userId,
        email: targetUser?.email,
        groupe_etude: storedGrp,
        studyGroup: storedGrp
      });

      const res = await fetch(`/api/admin/students/${encodeURIComponent(userId)}/group`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupe_etude: storedGrp,
          studyGroup: storedGrp,
          study_group: storedGrp
        })
      });

      if (!res.ok) {
        await fetch("/api/admin/users/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            groupe_etude: storedGrp,
            studyGroup: storedGrp
          })
        });
      }

      if (onShowFeedback) {
        onShowFeedback(`Groupe mis à jour : ${normalizedGrp}`, "success");
      }
      if (onRefresh) onRefresh();
    } catch (err: any) {
      if (onShowFeedback) onShowFeedback(err.message || "Erreur mise à jour du groupe", "error");
    }
  };

  const handleToggleStatus = async (user: User) => {
    const isCurrentlyBlocked =
      (user as any).isBlocked === true ||
      user.status === "disabled" ||
      (user.status as any) === "blocked" ||
      (user as any).accountStatus === "BLOCKED";
    const newStatus = isCurrentlyBlocked ? "active" : "disabled";
    const newAccountStatus = isCurrentlyBlocked ? "ACTIVE" : "BLOCKED";

    try {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === user.id
            ? ({
                ...u,
                status: newStatus as any,
                verified: newStatus === "active",
                isBlocked: newStatus === "disabled",
                accountStatus: newAccountStatus
              } as User)
            : u
        )
      );

      syncAndSaveUser({
        id: user.id,
        email: user.email,
        status: newStatus,
        verified: newStatus === "active",
        isBlocked: newStatus === "disabled",
        accountStatus: newAccountStatus
      });

      const res = await fetch("/api/admin/users/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          status: newStatus,
          verified: newStatus === "active",
          isBlocked: newStatus === "disabled",
          accountStatus: newAccountStatus
        })
      });
      if (res.ok) {
        if (onShowFeedback) {
          onShowFeedback(
            `Compte ${newStatus === "active" ? "débloqué et activé" : "bloqué"} avec succès`,
            "success"
          );
        }
        if (onRefresh) onRefresh();
      } else {
        throw new Error("Erreur mise à jour statut");
      }
    } catch (err: any) {
      if (onShowFeedback) onShowFeedback("Erreur de mise à jour du statut", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedUserForDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(selectedUserForDelete.id)}`, {
        method: "DELETE"
      });
      if (res.ok) {
        setUsers((prev) => prev.filter((u) => u.id !== selectedUserForDelete.id));
        if (onShowFeedback) onShowFeedback("Élève supprimé définitivement.", "success");
        setSelectedUserForDelete(null);
        if (onRefresh) onRefresh();
      } else {
        throw new Error("Erreur suppression");
      }
    } catch (err: any) {
      if (onShowFeedback) onShowFeedback(err.message || "Erreur de suppression", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveEditUser = async (updatedData: any) => {
    try {
      const canonicalBadge = normalizeBadge(
        updatedData.subscriptionPackage || updatedData.badge || updatedData.activeBadge || "FREEMIUM"
      );
      const statusMap: Record<string, "active" | "pending" | "disabled"> = {
        ACTIVE: "active",
        HOLD: "pending",
        BLOCKED: "disabled"
      };
      const resolvedStatus = statusMap[updatedData.accountStatus] || "active";
      const isBlocked = resolvedStatus === "disabled";
      const resolvedGrade = normalizeAcademicLevel(updatedData.academicLevel || updatedData.grade || updatedData.level || "4ème");
      const resolvedSection = updatedData.section || updatedData.stream || updatedData.filiere || "Sciences de l'Informatique";
      const resolvedCity = updatedData.governorate ?? updatedData.city ?? "";
      const resolvedSchool = updatedData.schoolName ?? updatedData.highSchool ?? "";
      const normalizedGroup = normalizeStudyGroup(updatedData.studyGroup ?? updatedData.groupe_etude);
      const resolvedGroup = normalizedGroup === "Non assigné" ? "" : normalizedGroup;

      const payload = {
        userId: updatedData.id,
        fullName: updatedData.name || updatedData.fullName,
        email: updatedData.email,
        password: updatedData.password,
        phone: updatedData.phone,
        grade: resolvedGrade,
        level: resolvedGrade,
        academicLevel: resolvedGrade,
        niveau: resolvedGrade,
        section: resolvedSection,
        stream: resolvedSection,
        filiere: resolvedSection,
        city: resolvedCity,
        governorate: resolvedCity,
        highSchool: resolvedSchool,
        schoolName: resolvedSchool,
        address: updatedData.address || "",
        groupe_etude: resolvedGroup,
        studyGroup: resolvedGroup,
        status: resolvedStatus,
        verified: resolvedStatus === "active",
        isBlocked,
        accountStatus: updatedData.accountStatus || "ACTIVE",
        badge: canonicalBadge,
        activeBadge: canonicalBadge,
        subscriptionType: canonicalBadge,
        userCategory: canonicalBadge,
        packs: [canonicalBadge],
        accountType: canonicalBadge === "FREEMIUM" ? "freemium" : "premium"
      };

      // Synchronisation immédiate avec le profil/session de l'étudiant connecté
      syncAndSaveUser({
        id: updatedData.id,
        ...payload
      });

      const res = await fetch("/api/admin/users/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === updatedData.id
              ? ({
                  ...u,
                  fullName: payload.fullName,
                  email: payload.email,
                  password: payload.password,
                  phone: payload.phone,
                  grade: payload.grade,
                  level: payload.level,
                  academicLevel: payload.academicLevel,
                  niveau: payload.niveau,
                  section: payload.section,
                  stream: payload.stream,
                  filiere: payload.filiere,
                  city: payload.city,
                  highSchool: payload.highSchool,
                  groupe_etude: payload.groupe_etude,
                  studyGroup: payload.studyGroup,
                  status: payload.status,
                  verified: payload.verified,
                  isBlocked: payload.isBlocked,
                  badge: canonicalBadge as any,
                  activeBadge: canonicalBadge,
                  userCategory: canonicalBadge,
                  subscriptionType: canonicalBadge,
                  packs: [canonicalBadge]
                } as User)
              : u
          )
        );
        if (onShowFeedback) onShowFeedback("Profil élève mis à jour avec succès !", "success");
        setSelectedUserForEdit(null);
        if (onRefresh) onRefresh();
      } else {
        throw new Error("Erreur sauvegarde");
      }
    } catch (err: any) {
      if (onShowFeedback) onShowFeedback(err.message || "Erreur lors de la mise à jour", "error");
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Sub-Tabs: Tous les Lycéens VS Demandes de Réinitialisation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl w-fit">
          <button
            type="button"
            onClick={() => setUserSubTab("students")}
            className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer ${
              userSubTab === "students"
                ? "bg-slate-900 text-white shadow-md"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 hover:bg-white/50"
            }`}
          >
            <Users className="w-4 h-4 stroke-[2]" />
            <span>Tous les Lycéens & Comptes</span>
            <span className="px-2 py-0.5 text-xs bg-slate-800 text-slate-200 rounded-full font-mono">
              {studentList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setUserSubTab("resets")}
            className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer relative ${
              userSubTab === "resets"
                ? "bg-slate-900 text-white shadow-md"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 hover:bg-white/50"
            }`}
          >
            <KeyRound className="w-4 h-4 stroke-[2] text-amber-400" />
            <span>Demandes de Réinitialisation</span>
            {passwordResets.length > 0 && (
              <span className="px-2 py-0.5 text-xs bg-amber-500 text-white font-bold rounded-full animate-pulse">
                {passwordResets.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {userSubTab === "students" ? (
        <>
          {/* Dynamic KPI Cards Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <MetricCard
              title="Total Lycéens Actifs"
              value={totalActive}
              badgeText={`${studentList.length} Inscrits`}
              icon={<GraduationCap size={20} />}
              color="blue"
            />
            <MetricCard
              title="Comptes Freemium"
              value={freemiumCount}
              badgeText="Freemium"
              icon={<Sparkles size={20} />}
              color="emerald"
            />
            <MetricCard
              title="Comptes Premium"
              value={premiumCount}
              badgeText="Premium"
              icon={<Crown size={20} />}
              color="amber"
            />
          </div>

          {/* Filter Bar with Search and Multi-Select Checkbox Popovers */}
          <div className="border border-slate-200 dark:border-slate-800 p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 backdrop-blur-xs space-y-3 shadow-2xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div className="space-y-1 sm:col-span-2 lg:col-span-1">
                <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide !leading-tight">
                  <Search size={11} className="shrink-0" />
                  <span>Recherche</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Nom, email, ville, lycée..."
                    value={userSearch}
                    onChange={(e) => {
                      setUserSearch(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full h-9 pl-3 pr-7 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden placeholder:text-slate-400 text-slate-800 dark:text-white !leading-tight"
                  />
                  {userSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserSearch("");
                        setCurrentPage(1);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              <MultiSelectCheckboxFilter
                id="admin-users-filter-grade"
                label="Niveau"
                icon={<GraduationCap size={11} />}
                placeholder="Tous les niveaux"
                options={GRADES_OPTIONS.map((g) => ({
                  value: g,
                  label: g,
                  count: studentList.filter((u) => (u.grade || u.level || "").toLowerCase().includes(g.toLowerCase())).length
                }))}
                selectedValues={gradeFilter}
                onChange={(next) => {
                  setGradeFilter(next);
                  setCurrentPage(1);
                }}
              />

              <MultiSelectCheckboxFilter
                id="admin-users-filter-section"
                label="Filière"
                icon={<Filter size={11} />}
                placeholder="Toutes les sections"
                options={SECTIONS_OPTIONS.map((s) => ({
                  value: s,
                  label: s,
                  count: studentList.filter((u) => (u.section || u.stream || "").toLowerCase().includes(s.toLowerCase())).length
                }))}
                selectedValues={sectionFilter}
                onChange={(next) => {
                  setSectionFilter(next);
                  setCurrentPage(1);
                }}
              />

              <MultiSelectCheckboxFilter
                id="admin-users-filter-group"
                label="Groupe"
                icon={<Users size={11} />}
                placeholder="Tous les groupes"
                options={GROUP_OPTIONS.map((grp) => ({
                  value: grp,
                  label: grp,
                  count: studentList.filter((u) => normalizeStudyGroup(u.groupe_etude || u.studyGroup) === grp).length
                }))}
                selectedValues={groupFilter}
                onChange={(next) => {
                  setGroupFilter(next);
                  setCurrentPage(1);
                }}
              />

              <MultiSelectCheckboxFilter
                id="admin-users-filter-status"
                label="Statut"
                placeholder="Tous les statuts"
                options={[
                  { value: "ACTIVE", label: "Actif (Validé)", accentClassName: "bg-emerald-500" },
                  { value: "HOLD", label: "En attente (Hold)", accentClassName: "bg-amber-500" },
                  { value: "BLOCKED", label: "Bloqué", accentClassName: "bg-rose-500" }
                ]}
                selectedValues={statusFilter}
                onChange={(next) => {
                  setStatusFilter(next);
                  setCurrentPage(1);
                }}
              />
            </div>

            {(userSearch.trim() || gradeFilter.length > 0 || sectionFilter.length > 0 || groupFilter.length > 0 || statusFilter.length > 0) && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mr-1">
                    Filtres actifs ({gradeFilter.length + sectionFilter.length + groupFilter.length + statusFilter.length + (userSearch.trim() ? 1 : 0)}) :
                  </span>
                  {gradeFilter.map((g) => (
                    <button
                      key={`u-g-${g}`}
                      type="button"
                      onClick={() => setGradeFilter((prev) => prev.filter((v) => v !== g))}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10.5px] font-semibold cursor-pointer !leading-tight"
                    >
                      <span>{g}</span>
                      <X size={10} />
                    </button>
                  ))}
                  {sectionFilter.map((s) => (
                    <button
                      key={`u-s-${s}`}
                      type="button"
                      onClick={() => setSectionFilter((prev) => prev.filter((v) => v !== s))}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10.5px] font-semibold cursor-pointer !leading-tight"
                    >
                      <span>{s}</span>
                      <X size={10} />
                    </button>
                  ))}
                  {groupFilter.map((grp) => (
                    <button
                      key={`u-grp-${grp}`}
                      type="button"
                      onClick={() => setGroupFilter((prev) => prev.filter((v) => v !== grp))}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10.5px] font-semibold cursor-pointer !leading-tight"
                    >
                      <span>{grp}</span>
                      <X size={10} />
                    </button>
                  ))}
                  {statusFilter.map((st) => (
                    <button
                      key={`u-st-${st}`}
                      type="button"
                      onClick={() => setStatusFilter((prev) => prev.filter((v) => v !== st))}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10.5px] font-semibold cursor-pointer !leading-tight"
                    >
                      <span>{st}</span>
                      <X size={10} />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserSearch("");
                    setGradeFilter([]);
                    setSectionFilter([]);
                    setGroupFilter([]);
                    setStatusFilter([]);
                    setCurrentPage(1);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:border-rose-300 transition cursor-pointer !leading-tight"
                >
                  <RotateCcw size={11} />
                  <span>Effacer les filtres</span>
                </button>
              </div>
            )}
          </div>

          {/* Students Directory Table - 8 Required Columns */}
          <div className="border border-[#E5E7EB] dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F8FAFC] dark:bg-slate-800 text-[#0F1E36] dark:text-slate-200 font-extrabold uppercase text-[10px] tracking-wider border-b border-[#E5E7EB] dark:border-slate-700">
                  <tr>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">1. Nom & Prénom</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">2. Niveau & Filière</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">3. Adresse email</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">4. Mot de passe / Clé</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">5. Ville & Établissement</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">6. Badge / Formule</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">7. Date & Heure Connexion</th>
                    <th className="px-3.5 py-3.5 text-right whitespace-nowrap">8. Mesures Administratives</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                  {paginatedStudents.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-gray-400 font-mono italic">
                        Aucun élève trouvé pour ces critères de recherche.
                      </td>
                    </tr>
                  ) : (
                    paginatedStudents.map((s) => {
                      const isBlocked =
                        (s as any).isBlocked === true ||
                        s.status === "disabled" ||
                        (s.status as any) === "blocked" ||
                        (s as any).accountStatus === "BLOCKED";
                      const isActive =
                        !isBlocked &&
                        ((s.status as any) === "active" ||
                          (s.status as any) === "actif" ||
                          s.verified === true ||
                          (s as any).accountStatus === "ACTIVE");

                      const activeBadge = normalizeBadge(
                        (s as any).activeBadge ||
                          s.badge ||
                          (s as any).subscriptionBadge ||
                          s.userCategory ||
                          s.subscriptionType ||
                          (s.packs && s.packs[0]) ||
                          s.badgeLabel ||
                          "FREEMIUM"
                      );

                      const rawPassword = s.password || (s as any).plainPassword || "student123";
                      const isPasswordVisible = Boolean(visiblePasswords[s.id]);
                      const studentCity = s.city || (s as any).governorate || "Non renseignée";
                      const studentSchool = s.highSchool || (s as any).schoolName || "Non renseigné";
                      const rawLoginTimestamp =
                        (s as any).lastLoginAt ||
                        (s as any).lastLogin ||
                        (s as any).lastActiveAt ||
                        (s as any).updatedAt ||
                        s.createdAt;
                      const { datePart, timePart } = formatConnectionDateTime(rawLoginTimestamp);
                      const normalizedGroup = normalizeStudyGroup(s.groupe_etude || s.studyGroup);

                      return (
                        <tr
                          key={s.id}
                          className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                            isBlocked ? "bg-rose-50/30 dark:bg-rose-950/10" : ""
                          }`}
                        >
                          {/* 1. Nom & Prénom + Badge Dynamique + Sélecteur de Groupe (Gr.A à Gr.Z) */}
                          <td className="px-3.5 py-3 align-middle">
                            <div className="flex flex-col gap-1.5">
                              {/* Ligne 1 : Nom et prénom de l'élève (+ téléphone) */}
                              <div className="flex flex-col">
                                <span className="font-extrabold text-[#0F1E36] dark:text-white text-xs">
                                  {s.fullName || (s as any).name || "Élève sans nom"}
                                </span>
                                {s.phone && (
                                  <span className="text-[10px] text-slate-500 font-mono">📞 {s.phone}</span>
                                )}
                              </div>

                              {/* Ligne 2 : Badge visuel dynamique (synchronisé instantanément avec la colonne 6) */}
                              <div className="flex items-center">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border w-fit ${getBadgeSelectClasses(
                                    activeBadge
                                  )}`}
                                >
                                  <span>●</span>
                                  <span>{activeBadge}</span>
                                </span>
                              </div>

                              {/* Ligne 3 : Sélecteur direct de Groupe (Gr.A à Gr.Z) */}
                              <div className="flex items-center gap-1">
                                <select
                                  value={normalizedGroup}
                                  onChange={(e) => handleUpdateGroup(s.id, e.target.value)}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border focus:outline-hidden focus:ring-1 focus:ring-indigo-500 cursor-pointer transition-all w-fit ${
                                    normalizedGroup !== "Non assigné"
                                      ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800"
                                      : "bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                                  }`}
                                  title="Assigner ou modifier le Groupe (Gr.A à Gr.Z)"
                                >
                                  {GROUP_OPTIONS.map((grpOpt) => (
                                    <option
                                      key={grpOpt}
                                      value={grpOpt}
                                      className="bg-white text-slate-900 font-bold"
                                    >
                                      {grpOpt}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </td>

                          {/* 2. Niveau & Filière */}
                          <td className="px-3.5 py-3 align-middle">
                            <div className="flex flex-col gap-0.5">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-extrabold text-[11px] w-fit">
                                {normalizeAcademicLevel(s.grade || s.level || (s as any).academicLevel || (s as any).niveau || "4ème")}
                              </span>
                              <span className="text-[11px] text-slate-600 dark:text-slate-400 font-semibold">
                                {s.section || s.stream || (s as any).filiere || "Sciences de l'Informatique"}
                              </span>
                            </div>
                          </td>

                          {/* 3. Adresse email */}
                          <td className="px-3.5 py-3 align-middle">
                            <div className="flex items-center gap-1.5">
                              <Mail size={12} className="text-slate-400 shrink-0" />
                              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 select-all">
                                {s.email}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyText(s.email, `email-${s.id}`)}
                                className="p-1 text-slate-400 hover:text-blue-600 rounded transition cursor-pointer"
                                title="Copier l'email"
                              >
                                {copiedField === `email-${s.id}` ? (
                                  <Check size={12} className="text-emerald-600" />
                                ) : (
                                  <Copy size={12} />
                                )}
                              </button>
                            </div>
                          </td>

                          {/* 4. Mot de passe / Clé d'accès */}
                          <td className="px-3.5 py-3 align-middle">
                            <div className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-lg">
                              <span className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-200 tracking-wider">
                                {isPasswordVisible ? rawPassword : "••••••••"}
                              </span>
                              <button
                                type="button"
                                onClick={() => togglePasswordVisibility(s.id)}
                                className="p-0.5 text-slate-500 hover:text-blue-600 transition cursor-pointer"
                                title={isPasswordVisible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                              >
                                {isPasswordVisible ? <EyeOff size={13} /> : <Eye size={13} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyText(rawPassword, `pwd-${s.id}`)}
                                className="p-0.5 text-slate-500 hover:text-blue-600 transition cursor-pointer"
                                title="Copier le mot de passe"
                              >
                                {copiedField === `pwd-${s.id}` ? (
                                  <Check size={12} className="text-emerald-600" />
                                ) : (
                                  <Copy size={12} />
                                )}
                              </button>
                            </div>
                          </td>

                          {/* 5. Ville & Établissement scolaire */}
                          <td className="px-3.5 py-3 align-middle">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1">
                                <MapPin size={11} className="text-blue-500 shrink-0" />
                                <span>{studentCity}</span>
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                <Building2 size={11} className="text-slate-400 shrink-0" />
                                <span className="truncate max-w-[170px]" title={studentSchool}>
                                  {studentSchool}
                                </span>
                              </span>
                            </div>
                          </td>

                          {/* 6. Badge / Formule (Changement Direct via Select) */}
                          <td className="px-3.5 py-3 align-middle">
                            <select
                              value={activeBadge}
                              onChange={(e) => handleUpdateBadge(s.id, e.target.value)}
                              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold uppercase tracking-wide border shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer transition-all ${getBadgeSelectClasses(
                                activeBadge
                              )}`}
                              title="Changer directement le badge / la formule de l'élève"
                            >
                              {BADGE_OPTIONS.map((bOpt) => (
                                <option
                                  key={bOpt}
                                  value={bOpt}
                                  className="bg-white text-slate-900 font-bold"
                                >
                                  {bOpt}
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* 7. Date & Heure de Connexion */}
                          <td className="px-3.5 py-3 align-middle">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                <Clock size={11} className="text-slate-400 shrink-0" />
                                <span>{datePart}</span>
                                {timePart && timePart !== "—" && (
                                  <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded">
                                    {timePart}
                                  </span>
                                )}
                              </div>
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider w-fit ${
                                  isBlocked
                                    ? "text-rose-600"
                                    : isActive
                                    ? "text-emerald-600"
                                    : "text-amber-600"
                                }`}
                              >
                                ● {isBlocked ? "Compte Bloqué" : isActive ? "Compte Actif" : "En attente"}
                              </span>
                            </div>
                          </td>

                          {/* 8. Mesures Administratives (Actions : Bloquer/Débloquer, Modifier, Supprimer) */}
                          <td className="px-3.5 py-3 align-middle text-right">
                            <div className="flex items-center justify-end gap-2">
                              {/* Action 1: Bloquer / Débloquer */}
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(s)}
                                className={`p-2 rounded-lg inline-flex items-center justify-center border transition-all cursor-pointer ${
                                  isBlocked
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                                    : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
                                }`}
                                title={isBlocked ? "Débloquer l'accès" : "Bloquer l'accès"}
                                aria-label={isBlocked ? "Débloquer l'accès" : "Bloquer l'accès"}
                              >
                                {isBlocked ? <Unlock size={15} /> : <Lock size={15} />}
                              </button>

                              {/* Action 2: Modifier */}
                              <button
                                type="button"
                                onClick={() => setSelectedUserForEdit(s)}
                                className="p-2 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer"
                                title="Modifier le compte"
                                aria-label="Modifier le compte"
                              >
                                <Edit size={15} />
                              </button>

                              {/* Action 3: Supprimer */}
                              <button
                                type="button"
                                onClick={() => setSelectedUserForDelete(s)}
                                className="p-2 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer"
                                title="Supprimer définitivement ce compte"
                                aria-label="Supprimer définitivement ce compte"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {filteredStudents.length > itemsPerPage && (
              <DynamicPagination
                totalItems={filteredStudents.length}
                itemsPerPage={itemsPerPage}
                currentPage={currentPage}
                onPageChange={setCurrentPage}
              />
            )}
          </div>
        </>
      ) : (
        /* Password Resets Table */
        <div className="border border-[#E5E7EB] dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-extrabold text-[#0F1E36] dark:text-white text-sm">
                Centre de Gestion des Mots de Passe Oubliés
              </h3>
              <p className="text-[11px] text-gray-500 mt-0.5">
                {passwordResets.length} demande(s) enregistrée(s).
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshPasswordResets}
              className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl hover:bg-slate-200 transition flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Actualiser</span>
            </button>
          </div>

          <div className="divide-y divide-gray-100 dark:divide-slate-800">
            {passwordResets.length === 0 ? (
              <p className="text-center py-8 text-gray-400 font-mono text-xs">
                Aucune demande de réinitialisation en attente.
              </p>
            ) : (
              passwordResets.map((r: any) => (
                <div key={r.id || r._id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <h5 className="font-bold text-xs text-slate-800 dark:text-white">{r.userName || r.email}</h5>
                    <p className="text-[11px] text-gray-500">{r.email}</p>
                    <span className="text-[10px] text-gray-400">
                      Demandé le {new Date(r.createdAt || Date.now()).toLocaleDateString("fr-FR")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                        r.status === "resolved" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                      }`}
                    >
                      {r.status === "resolved" ? "Résolu" : "En attente"}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {selectedUserForEdit && (
        <EditUserModal
          user={selectedUserForEdit}
          isOpen={!!selectedUserForEdit}
          onClose={() => setSelectedUserForEdit(null)}
          onSave={handleSaveEditUser}
        />
      )}

      {/* Delete User Modal */}
      {selectedUserForDelete && (
        <DeleteConfirmModal
          isOpen={!!selectedUserForDelete}
          studentName={selectedUserForDelete.fullName || selectedUserForDelete.email}
          isDeleting={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setSelectedUserForDelete(null)}
        />
      )}
    </div>
  );
};

export default AdminUsers;

