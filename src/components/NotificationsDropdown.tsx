import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
  Bell,
  Trash2,
  CheckCheck,
  X,
  Calendar as CalendarIcon,
  ShoppingBag,
  ShoppingCart,
  BookOpen,
  HelpCircle,
  FileText,
  FileCheck2,
  ClipboardList,
  Video,
  Heart,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  MapPin
} from "lucide-react";
import { StudentNotification, Notification } from "../types";
import { isStrictlyStudentSafeNotification } from "../context/NotificationContext";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import ShimmerSkeleton from "./ui/ShimmerSkeleton";

export type { StudentNotification, Notification };

export type NotificationCenterVariant = "student" | "admin" | "agent";

export interface NotificationsDropdownProps {
  userId?: string;
  userRole?: "student" | "admin" | "agent" | string;
  variant?: NotificationCenterVariant;
  notifications?: (StudentNotification | Notification | any)[];
  loading?: boolean;
  error?: string | null;
  onRefresh?: () => void | Promise<void>;
  onMarkRead?: (id?: string) => void;
  onMarkAsRead?: (id: string) => void;
  onMarkAllAsRead?: () => void;
  onClearAll?: () => void;
  onDeleteOne?: (id: string) => void;
  onNavigate?: (path: string) => void;
  /** Optional controlled open state (used by thin legacy wrappers) */
  isOpen?: boolean;
  onClose?: () => void;
}

interface CategoryVisual {
  label: string;
  icon: React.ReactNode;
  iconContainerClass: string;
  tagClass: string;
  isCalendar?: boolean;
}

function resolveVariant(
  variant?: NotificationCenterVariant,
  userRole?: string
): NotificationCenterVariant {
  if (variant === "admin" || variant === "agent" || variant === "student") {
    return variant;
  }
  const role = String(userRole || "student").toLowerCase().trim();
  if (role === "admin" || role === "super_admin") return "admin";
  if (role === "agent") return "agent";
  return "student";
}

function getHeaderCopy(variant: NotificationCenterVariant) {
  switch (variant) {
    case "admin":
      return {
        title: "Notifications Admin",
        emptyTitle: "Aucune notification admin",
        emptyBody: "Les nouvelles commandes, alertes plateforme et activités apparaîtront ici."
      };
    case "agent":
      return {
        title: "Notifications Agent",
        emptyTitle: "Aucune notification agent",
        emptyBody: "Les demandes de validation et suivis de dossiers apparaîtront ici."
      };
    default:
      return {
        title: "Centre de notifications",
        emptyTitle: "Aucune notification",
        emptyBody: "Vos nouveaux cours, devoirs, corrections et séances apparaîtront ici."
      };
  }
}

function formatRelativeTime(dateString?: string, fallbackTimestamp?: string): string {
  if (!dateString && fallbackTimestamp) return fallbackTimestamp;
  if (!dateString) return "À l'instant";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return fallbackTimestamp || dateString;
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSec < 45) return "À l'instant";
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    if (diffHours < 24) return `Il y a ${diffHours} h`;
    if (diffDays === 1) {
      return `Hier, ${date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
    }
    return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  } catch {
    return fallbackTimestamp || "";
  }
}

function isNotificationRead(notif: any, userId: string): boolean {
  if (!notif) return true;
  if (userId && Array.isArray(notif.readBy) && notif.readBy.includes(userId)) {
    return true;
  }
  return Boolean(notif.isRead || notif.read);
}

function getNotificationCategoryVisual(
  notif: any,
  variant: NotificationCenterVariant
): CategoryVisual {
  const typeUpper = String(notif?.type || "").toUpperCase();
  const badgeUpper = String(notif?.categoryBadge || notif?.badge || "").toUpperCase();
  const textSample = `${notif?.title || ""} ${notif?.message || ""} ${notif?.content || ""} ${notif?.locationOrTime || ""} ${notif?.targetUrl || notif?.link || ""}`.toLowerCase();

  // Correction
  if (
    typeUpper.includes("CORRECTION") ||
    badgeUpper.includes("CORRECTION") ||
    textSample.includes("correction") ||
    textSample.includes("corrigé") ||
    textSample.includes("#/corrections")
  ) {
    return {
      label: "Correction",
      icon: <FileCheck2 size={15} className="text-emerald-600 dark:text-emerald-400" />,
      iconContainerClass:
        "bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60",
      tagClass: "text-emerald-700 dark:text-emerald-300"
    };
  }

  // Devoir
  if (
    typeUpper.includes("DEVOIR") ||
    typeUpper.includes("HOMEWORK") ||
    badgeUpper.includes("DEVOIR") ||
    textSample.includes("devoir") ||
    textSample.includes("#/devoirs")
  ) {
    return {
      label: "Devoir",
      icon: <ClipboardList size={15} className="text-amber-600 dark:text-amber-400" />,
      iconContainerClass:
        "bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/60",
      tagClass: "text-amber-700 dark:text-amber-300"
    };
  }

  // Live / Révision / Calendrier
  if (
    typeUpper === "CALENDAR" ||
    typeUpper.includes("LIVE") ||
    typeUpper.includes("REVISION") ||
    typeUpper.includes("EVENT") ||
    typeUpper.includes("TODO") ||
    badgeUpper.includes("CALENDRIER") ||
    badgeUpper.includes("LIVE") ||
    badgeUpper.includes("RÉVISION") ||
    badgeUpper.includes("REVISION") ||
    textSample.includes("révision") ||
    textSample.includes("séance") ||
    textSample.includes("live") ||
    textSample.includes("#/revision")
  ) {
    const isRevision =
      typeUpper.includes("REVISION") ||
      badgeUpper.includes("RÉVISION") ||
      badgeUpper.includes("REVISION") ||
      textSample.includes("révision") ||
      textSample.includes("live");
    return {
      label: isRevision ? "Live / Révision" : "Calendrier",
      icon: isRevision ? (
        <Video size={15} className="text-sky-600 dark:text-sky-400" />
      ) : (
        <CalendarIcon size={15} className="text-sky-600 dark:text-sky-400" />
      ),
      iconContainerClass:
        "bg-sky-50 dark:bg-sky-950/50 border border-sky-200/70 dark:border-sky-800/60",
      tagClass: "text-sky-700 dark:text-sky-300",
      isCalendar: true
    };
  }

  // Quiz / QCM
  if (
    typeUpper === "QUIZ" ||
    typeUpper.includes("EXAM") ||
    typeUpper.includes("QCM") ||
    badgeUpper === "QUIZ" ||
    badgeUpper === "QCM"
  ) {
    return {
      label: "Quiz",
      icon: <HelpCircle size={15} className="text-violet-600 dark:text-violet-400" />,
      iconContainerClass:
        "bg-violet-50 dark:bg-violet-950/50 border border-violet-200/70 dark:border-violet-800/60",
      tagClass: "text-violet-700 dark:text-violet-300"
    };
  }

  // Cours / Fichiers
  if (
    typeUpper === "FILE" ||
    typeUpper.includes("DOC") ||
    typeUpper.includes("FICHE") ||
    typeUpper.includes("COURSE") ||
    badgeUpper === "COURS"
  ) {
    return {
      label: "Cours",
      icon: <BookOpen size={15} className="text-blue-600 dark:text-blue-400" />,
      iconContainerClass:
        "bg-blue-50 dark:bg-blue-950/50 border border-blue-200/70 dark:border-blue-800/60",
      tagClass: "text-blue-700 dark:text-blue-300"
    };
  }

  // Boutique / Panier / Favoris / Commande
  if (typeUpper === "ORDER" || typeUpper.includes("COMMANDE") || typeUpper.includes("PAYMENT") || badgeUpper === "COMMANDE") {
    return {
      label: "Commande",
      icon: <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400" />,
      iconContainerClass:
        "bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60",
      tagClass: "text-emerald-700 dark:text-emerald-300"
    };
  }
  if (typeUpper === "SHOP_NEW" || typeUpper.includes("PRODUCT") || badgeUpper === "BOUTIQUE") {
    return {
      label: "Boutique",
      icon: <ShoppingBag size={15} className="text-amber-600 dark:text-amber-400" />,
      iconContainerClass:
        "bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/60",
      tagClass: "text-amber-700 dark:text-amber-300"
    };
  }
  if (typeUpper === "CART" || typeUpper.includes("PANIER") || badgeUpper === "PANIER") {
    return {
      label: "Panier",
      icon: <ShoppingCart size={15} className="text-indigo-600 dark:text-indigo-400" />,
      iconContainerClass:
        "bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800/60",
      tagClass: "text-indigo-700 dark:text-indigo-300"
    };
  }
  if (typeUpper === "WISHLIST" || typeUpper.includes("FAVORIS") || badgeUpper === "FAVORIS") {
    return {
      label: "Favoris",
      icon: <Heart size={15} className="text-rose-600 dark:text-rose-400" />,
      iconContainerClass:
        "bg-rose-50 dark:bg-rose-950/50 border border-rose-200/70 dark:border-rose-800/60",
      tagClass: "text-rose-700 dark:text-rose-300"
    };
  }

  // Admin / Agent / System
  if (
    variant === "admin" ||
    variant === "agent" ||
    typeUpper.includes("ADMIN") ||
    typeUpper.includes("SYSTEM") ||
    typeUpper.includes("SECURITY") ||
    typeUpper.includes("COMMISSION") ||
    typeUpper.includes("PASSWORD")
  ) {
    return {
      label: variant === "agent" ? "Agent" : "Système",
      icon: <ShieldCheck size={15} className="text-slate-600 dark:text-slate-300" />,
      iconContainerClass:
        "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700",
      tagClass: "text-slate-600 dark:text-slate-300"
    };
  }

  return {
    label: notif?.categoryBadge ? String(notif.categoryBadge) : "Info",
    icon: <FileText size={15} className="text-emerald-600 dark:text-emerald-400" />,
    iconContainerClass:
      "bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60",
    tagClass: "text-emerald-700 dark:text-emerald-300"
  };
}

function resolveNotificationLink(notif: any, variant: NotificationCenterVariant): string {
  const direct = notif?.targetUrl || notif?.link || notif?.eventData?.link || notif?.eventData?.zoom_link;
  if (direct) return String(direct);

  const sample = `${notif?.title || ""} ${notif?.message || ""} ${notif?.locationOrTime || ""}`.toLowerCase();
  if (variant === "admin") return "#/admin/gestion-docs";
  if (variant === "agent") return "#/agent";
  if (sample.includes("correction") || sample.includes("corrigé")) return "#/corrections";
  if (sample.includes("devoir")) return "#/devoirs";
  if (sample.includes("révision") || sample.includes("live")) return "#/revision";
  if (sample.includes("quiz") || sample.includes("qcm")) return "#/qcm";
  return "#/student/courses";
}

export function NotificationCenter({
  userId = "",
  userRole = "student",
  variant,
  notifications = [],
  loading = false,
  error = null,
  onRefresh,
  onMarkRead,
  onMarkAsRead,
  onMarkAllAsRead,
  onClearAll,
  onDeleteOne,
  onNavigate,
  isOpen: controlledIsOpen,
  onClose: controlledOnClose
}: NotificationsDropdownProps) {
  const isControlled = typeof controlledIsOpen === "boolean";
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isControlled ? controlledIsOpen : internalOpen;

  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const resolvedVariant = resolveVariant(variant, userRole);
  const headerCopy = getHeaderCopy(resolvedVariant);

  const closePopover = useCallback(
    (restoreFocus = false) => {
      if (isControlled) {
        controlledOnClose?.();
      } else {
        setInternalOpen(false);
      }
      if (restoreFocus) {
        requestAnimationFrame(() => {
          triggerRef.current?.focus();
        });
      }
    },
    [isControlled, controlledOnClose]
  );

  // Strictly isolated notifications list (zero admin/system leaks in student space)
  const isolatedNotifications = useMemo(() => {
    const seenIds = new Set<string>();
    return (Array.isArray(notifications) ? notifications : []).filter((n) => {
      if (!n || !n.id) return false;
      const idStr = String(n.id);
      if (seenIds.has(idStr)) return false;
      if (resolvedVariant === "student" && !isStrictlyStudentSafeNotification(n)) {
        return false;
      }
      seenIds.add(idStr);
      return true;
    });
  }, [notifications, resolvedVariant]);

  const prevCountRef = useRef(isolatedNotifications.length);

  const playChimeSound = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.26);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.26);
    } catch {
      // Audio playback blocked by autoplay policy
    }
  }, []);

  useEffect(() => {
    if (isolatedNotifications.length > prevCountRef.current && prevCountRef.current >= 0) {
      playChimeSound();
    }
    prevCountRef.current = isolatedNotifications.length;
  }, [isolatedNotifications.length, playChimeSound]);

  const unreadCount = useMemo(() => {
    return isolatedNotifications.filter((n) => !isNotificationRead(n, userId)).length;
  }, [isolatedNotifications, userId]);

  const filteredNotifs = useMemo(() => {
    if (activeTab === "unread") {
      return isolatedNotifications.filter((n) => !isNotificationRead(n, userId));
    }
    return isolatedNotifications;
  }, [isolatedNotifications, activeTab, userId]);

  // Outside click & Escape keyboard handling
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        closePopover(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePopover(true);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, closePopover]);

  const handleMarkSingleRead = useCallback(
    (id: string) => {
      if (onMarkAsRead) {
        onMarkAsRead(id);
      } else if (onMarkRead) {
        onMarkRead(id);
      }
    },
    [onMarkAsRead, onMarkRead]
  );

  const handleMarkAllAsRead = useCallback(() => {
    if (onMarkAllAsRead) {
      onMarkAllAsRead();
    } else if (onMarkRead) {
      onMarkRead();
    }
  }, [onMarkAllAsRead, onMarkRead]);

  const handleRefresh = useCallback(async () => {
    if (!onRefresh || isRefreshing) return;
    setLocalError(null);
    setIsRefreshing(true);
    try {
      await onRefresh();
    } catch {
      setLocalError("Impossible d'actualiser les notifications pour le moment.");
    } finally {
      setIsRefreshing(false);
    }
  }, [onRefresh, isRefreshing]);

  const handleActionClick = useCallback(
    (notif: any) => {
      if (!isNotificationRead(notif, userId)) {
        handleMarkSingleRead(notif.id);
      }

      const link = resolveNotificationLink(notif, resolvedVariant);
      if (link) {
        const lowerLink = link.toLowerCase();
        if (
          resolvedVariant === "student" &&
          (lowerLink.includes("/admin") || lowerLink.includes("/agent"))
        ) {
          closePopover(false);
          return;
        }

        if (link.startsWith("http://") || link.startsWith("https://")) {
          window.open(link, "_blank", "noopener,noreferrer");
        } else if (onNavigate) {
          onNavigate(link);
        } else {
          const cleanHash = link.startsWith("#") ? link : `#${link.replace(/^\/?/, "/")}`;
          window.location.hash = cleanHash;
        }
      }
      closePopover(false);
    },
    [userId, handleMarkSingleRead, resolvedVariant, onNavigate, closePopover]
  );

  const effectiveError = error || localError;
  const showLoadingState = (loading || isRefreshing) && filteredNotifs.length === 0 && !effectiveError;
  const unreadLabel =
    unreadCount > 99 ? "99+" : unreadCount > 0 ? String(unreadCount) : null;

  const statusSubtitle = loading || isRefreshing
    ? "Actualisation…"
    : unreadCount === 0
    ? "Tout est à jour"
    : unreadCount === 1
    ? "1 non lue"
    : `${unreadCount} non lues`;

  const popoverPanel = (
    <motion.div
      id="azed-notif-center-panel"
      role="region"
      aria-label={headerCopy.title}
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.985 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: "easeOut" }}
      className="fixed inset-x-3 top-[4.5rem] sm:inset-x-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 w-auto sm:w-[396px] sm:max-w-[calc(100vw-24px)] max-h-[min(520px,75vh)] bg-white dark:bg-slate-900 rounded-2xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)] dark:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.6)] border border-slate-200/90 dark:border-slate-700/80 z-50 flex flex-col overflow-hidden text-left"
    >
      {/* Compact Header */}
      <div className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-900/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <Bell size={15} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate">{headerCopy.title}</h3>
              {unreadCount > 0 && (
                <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-[10px] font-semibold tabular-nums shrink-0">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </div>
            <p className="notif-subtext tabular-nums truncate mt-0.5">{statusSubtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onRefresh && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              title="Actualiser"
              aria-label="Actualiser les notifications"
            >
              <RefreshCw
                size={14}
                className={isRefreshing && !shouldReduceMotion ? "animate-spin" : ""}
              />
            </button>
          )}
          <button
            type="button"
            onClick={() => closePopover(true)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            title="Fermer"
            aria-label="Fermer les notifications"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Tabs & Bulk Actions Bar */}
      <div className="px-4 py-2 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div
          role="tablist"
          aria-label="Filtrer les notifications"
          className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/60 dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            onClick={() => setActiveTab("all")}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              activeTab === "all"
                ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <span>Toutes</span>
            <span className="tabular-nums text-[10px] text-slate-500 dark:text-slate-300 font-semibold">
              {isolatedNotifications.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "unread"}
            onClick={() => setActiveTab("unread")}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              activeTab === "unread"
                ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <span>Non lues</span>
            <span
              className={`tabular-nums text-[10px] font-semibold ${
                unreadCount > 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {unreadCount}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              className="px-2 py-1 rounded-md text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 font-medium transition-colors cursor-pointer inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              title="Tout marquer comme lu"
            >
              <CheckCheck size={13} className="shrink-0" />
              <span className="hidden xs:inline sm:inline">Tout marquer lu</span>
            </button>
          )}
          {isolatedNotifications.length > 0 && onClearAll && (
            <button
              type="button"
              onClick={onClearAll}
              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              title="Tout effacer"
              aria-label="Tout effacer"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar">
        {/* Error Banner */}
        {effectiveError && (
          <div className="m-3 p-3 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60 flex items-start gap-2.5">
            <AlertCircle size={16} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-rose-800 dark:text-rose-200">{effectiveError}</p>
              {onRefresh && (
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-slate-700 font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <RefreshCw size={12} />
                  <span>Réessayer</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Loading State (ShimmerSkeleton) */}
        {showLoadingState ? (
          <div className="p-3 space-y-2">
            <ShimmerSkeleton count={4} variant="compact" className="border-slate-100 dark:border-slate-800" />
          </div>
        ) : filteredNotifs.length === 0 ? (
          /* Refined Empty State */
          <div className="px-6 py-9 text-center flex flex-col items-center justify-center">
            <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-400 dark:text-slate-500 mb-3">
              <Bell size={19} />
            </div>
            <h4 className="notif-title-unread">
              {activeTab === "unread" ? "Aucune notification non lue" : headerCopy.emptyTitle}
            </h4>
            <p className="notif-subtext mt-1 max-w-[260px]">
              {activeTab === "unread"
                ? "Vous avez consulté toutes vos notifications récentes."
                : headerCopy.emptyBody}
            </p>
            <div className="mt-3.5 flex items-center gap-2">
              {activeTab === "unread" && isolatedNotifications.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setActiveTab("all")}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  Voir toutes ({isolatedNotifications.length})
                </button>
              ) : (
                onRefresh && (
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    <RefreshCw size={12} />
                    <span>Actualiser</span>
                  </button>
                )
              )}
            </div>
          </div>
        ) : (
          /* Dense, Scannable Notification Rows */
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80" role="list">
            {filteredNotifs.map((notif) => {
              const isRead = isNotificationRead(notif, userId);
              const isUnread = !isRead;
              const visual = getNotificationCategoryVisual(notif, resolvedVariant);
              const titleText = String(notif.title || "Notification");
              const rawPreview = String(notif.message || notif.content || "").trim();
              const showPreview =
                rawPreview.length > 0 &&
                rawPreview.toLowerCase() !== titleText.trim().toLowerCase();

              const rawLocation = String(
                notif.locationOrTime ||
                  notif.location ||
                  (notif.time ? `Prévu à ${notif.time}` : "") ||
                  notif.event_date ||
                  notif.eventData?.date ||
                  ""
              )
                .replace(/^Emplacement\s*:\s*/i, "")
                .trim();

              const relTime = formatRelativeTime(
                notif.createdAt || notif.created_at,
                notif.timestamp
              );

              return (
                <li key={notif.id} className="relative group">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleActionClick(notif)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleActionClick(notif);
                      }
                    }}
                    className={`w-full px-3.5 py-2.5 pr-9 flex items-start gap-2.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 ${
                      isUnread
                        ? "notif-unread-tint"
                        : "bg-white dark:bg-slate-900 hover:bg-slate-50/90 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    {/* Categorized Icon */}
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${visual.iconContainerClass}`}
                    >
                      {visual.icon}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isUnread && (
                          <span
                            className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                            aria-label="Non lue"
                          />
                        )}
                        <h4
                          className={`truncate ${
                            isUnread ? "notif-title-unread" : "notif-title-read"
                          }`}
                        >
                          {titleText}
                        </h4>
                      </div>

                      {showPreview && (
                        <p className="mt-0.5 line-clamp-2 break-words">{rawPreview}</p>
                      )}

                      {/* Compact Meta Row: Category + Location/Time + Relative Timestamp */}
                      <div className="mt-1.5 flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          <span
                            className={`text-[10.5px] font-semibold shrink-0 ${visual.tagClass}`}
                          >
                            {visual.label}
                          </span>
                          {rawLocation && (
                            <>
                              <span
                                className="text-slate-300 dark:text-slate-600 shrink-0"
                                aria-hidden="true"
                              >
                                •
                              </span>
                              <span className="notif-subtext inline-flex items-center gap-0.5 truncate">
                                {visual.isCalendar ? (
                                  <Clock size={10} className="shrink-0 opacity-75" />
                                ) : (
                                  <MapPin size={10} className="shrink-0 opacity-75" />
                                )}
                                <span className="truncate">{rawLocation}</span>
                              </span>
                            </>
                          )}
                        </div>
                        <span className="notif-subtext tabular-nums shrink-0 whitespace-nowrap">
                          {relTime}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Subtle Per-Item Delete Button */}
                  {onDeleteOne && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteOne(notif.id);
                      }}
                      className="absolute top-2.5 right-2 p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                      title="Supprimer cette notification"
                      aria-label="Supprimer cette notification"
                    >
                      <X size={13} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </motion.div>
  );

  // If controlled externally by a legacy wrapper, render the panel inside a scoped container
  if (isControlled) {
    return (
      <div className="azed-notif-center relative select-none" ref={dropdownRef}>
        <AnimatePresence>{open && popoverPanel}</AnimatePresence>
      </div>
    );
  }

  return (
    <div
      id="notifications-wrapper"
      className="azed-notif-center relative select-none"
      ref={dropdownRef}
    >
      {/* Clean Header Bell Trigger */}
      <button
        ref={triggerRef}
        id="notif-dropdown-trigger"
        type="button"
        onClick={() => setInternalOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="azed-notif-center-panel"
        aria-label={
          unreadCount > 0
            ? `${headerCopy.title} (${unreadCount} non ${unreadCount > 1 ? "lues" : "lue"})`
            : headerCopy.title
        }
        title={headerCopy.title}
        className={`relative h-10 w-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1 ${
          open
            ? "border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
            : "border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
        }`}
      >
        <Bell size={18} className="text-emerald-600 dark:text-emerald-400" />
        {unreadLabel && (
          <span
            aria-hidden="true"
            className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums inline-flex items-center justify-center ring-2 ring-white dark:ring-slate-900 shadow-xs pointer-events-none"
          >
            {unreadLabel}
          </span>
        )}
      </button>

      {/* Responsive Popover */}
      <AnimatePresence>{open && popoverPanel}</AnimatePresence>
    </div>
  );
}

export const NotificationsDropdown = NotificationCenter;
export default NotificationCenter;
