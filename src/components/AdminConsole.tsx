import React, { useState, useEffect, useRef } from "react";
import { ImagePickerInput } from "./ImagePickerInput";
import { normalizeBadge } from "../constants/badges";
import { normalizeUploadedDocumentMetadata, sanitizeDocumentFileName, clearStudentSessionCache, saveDocument, getStoredDocuments, deleteStoredDocument, mergeAndPersistDocuments, getGlobalCustomChapters, saveGlobalCustomChapter, saveGlobalDocument, deleteGlobalDocument } from "../utils/documentAccess";
import { Language, translations } from "../lib/translations";
import { extractYouTubeId, getYouTubeEmbedUrl } from "../lib/youtube";
import { motion, AnimatePresence } from "motion/react";
import { 
  UserPlus, 
  Check, 
  X, 
  Trash2, 
  Ban, 
  Plus, 
  Calendar, 
  ArrowRight, 
  BookOpen, 
  Video, 
  FileText, 
  HelpCircle, 
  PlusCircle, 
  Search, 
  DollarSign, 
  Users, 
  Package, 
  BookMarked,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  Clock,
  ExternalLink,
  Edit,
  Eye,
  EyeOff,
  Key,
  History,
  Lock,
  Unlock,
  Code,
  Sparkles,
  Layers,
  Award,
  Gift,
  Zap,
  Shield,
  Terminal,
  Activity,
  Paperclip,
  Download,
  Upload,
  ListTodo,
  Palette,
  Image,
  RefreshCw,
  Sliders,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Save,
  Coins,
  Bell,
  Repeat,
  GraduationCap,
  KeyRound,
  CalendarDays,
  Clock3,
  Filter,
  MapPin,
  Crown,
  Edit3,
  Copy,
  CheckCheck,
  CheckSquare,
  RotateCcw,
  Store,
  ShoppingBag
} from "lucide-react";
import { User, PaymentReceipt, Product, CourseItem, LiveEvent, AuditLogItem, Commission, CommissionWithdrawal, getPromoBadgeLabel, AuthHeroImageConfig, DEFAULT_AUTH_HERO_CONFIG, TargetAudience, isContentAccessibleToStudent } from "../types";
import AuthHeroBanner from "./AuthHeroBanner";
import { publishAdminEvent, useRealtimeSync, broadcastLocalEvent } from "../lib/useRealtimeSync";
import CalendrierView from "./CalendrierView";
import UpdatesDashboard from "./UpdatesDashboard";
import { QuizBadgeTag, LEGACY_MAPPING } from "./QuizBadgeTag";
import CmsManager from "./CmsManager";
import AdminSignUpOffers from "./AdminSignUpOffers";
import { AdminCampaignsView } from "./AdminCampaignsView";
import AdminDemoManager from "./AdminDemoManager";
import { AdminDemoVideosManager } from "./AdminDemoVideosManager";
import { AdminBoutiqueCatalog } from "./AdminBoutiqueCatalog";
import AdminFraisInscription from "./AdminFraisInscription";
import MetricCard from "./MetricCard";
import usePagination from "../hooks/usePagination";
import { safeLocalStorageSetItem } from "../utils/safeStorage";
import { compressImageFileToDataUrl } from "../utils/imageOptimizer";
import PaginationControls from "./PaginationControls";
import DeleteConfirmModal from "./DeleteConfirmModal";
import { deleteStudentFromDB } from "../services/studentService";
import { AccessTierSelector } from "./AccessTierSelector";
import { StudentTier, STUDENT_TIERS } from "../types/access";
import { StudentBadgeTag } from "./StudentBadgeTag";
import { SubscriptionSelect, AdminUserRowBadge, parseUserCategory } from "./BadgeMapper";
import { UnifiedBadge } from "./BadgeConfig";
import { UniversalBadge } from "./UniversalBadge";
import { ALL_PACKS, PackType, normalizePackName, getHighestPack, normalizeSubscriptionTier, SubscriptionTier } from "../constants/packages";
import { DesignBrandingAdmin } from "./DesignBrandingAdmin";
import { AdminReportingView } from "./AdminReportingView";
import { AdminStats } from "./admin/AdminStats";
import { AdminUsers } from "./admin/AdminUsers";
import { AdminDocs } from "./admin/AdminDocs";
import { MultiSelectCheckboxFilter } from "./admin/MultiSelectCheckboxFilter";
import { BrandingForm } from "./admin/AdminBrandingForm";
import { MediaIconsManager } from "./MediaIconsManager";
import AdminProfileSecurityView from "./AdminProfileSecurityView";
import { isEligibleForRE, calculatePriceWithRE } from "../utils/pricingDiscount";
import { BranchSelector, FiliereCheckboxGrid, BranchCheckboxGroup, LevelCheckboxGroup, GradeCheckboxGroup } from "./BranchSelector";
import { AppLogo } from "./Logo";
import AutoCompleteInput from "./AutoCompleteInput";
import { syncAndSaveUser } from "../services/UserService";
import { handleAdminBadgeChange } from "./AuthContext";
import { DocumentManagementCard } from "./DocumentManagementCard";
import { EditDocumentModal } from "./EditDocumentModal";
import { DynamicPagination } from "./DynamicPagination";
import { formatAcademicLevel } from "../constants/academicLevels";

const GRADES_OPTIONS = [
  "1ère",
  "2ème",
  "3ème",
  "4ème"
];

const SECTIONS_OPTIONS = [
  "Sciences de l'Informatique",
  "Mathématiques",
  "Sciences Expérimentales",
  "Sciences Techniques",
  "Économie & Gestion",
  "Lettres",
  "Sport",
  "Tronc Commun"
];

const STUDY_GROUPS = Array.from({length: 26}, (_, i) => String.fromCharCode(65 + i));

export function BadgeGroup({ group }: { group?: string | null }) {
  const g = group && group !== "Sans groupe" && group !== "Non assigné" ? group : null;
  if (!g) {
    return (
      <span className="text-[9px] font-semibold text-gray-500 bg-gray-100 border border-gray-200 rounded px-1.5 py-0.5 shrink-0 inline-flex items-center">
        Sans groupe
      </span>
    );
  }
  return (
    <span className="text-[9px] font-bold uppercase text-indigo-700 bg-indigo-50/90 border border-indigo-200/90 rounded px-1.5 py-0.5 shrink-0 inline-flex items-center gap-0.5 shadow-2xs">
      📚 Groupe {g}
    </span>
  );
}

export function filterStudents(studentsList: any[], selectedGroup: string) {
  if (!selectedGroup || selectedGroup === "Tous" || selectedGroup === "Tous les groupes" || selectedGroup === "ALL") {
    return studentsList;
  }
  if (selectedGroup === "Non assigné" || selectedGroup === "Sans groupe") {
    return studentsList.filter(s => !s.study_group && !s.groupe_etude && !s.studyGroup);
  }
  return studentsList.filter(s => {
    const studentGroup = s.study_group || s.groupe_etude || s.studyGroup;
    return studentGroup === selectedGroup;
  });
}

const UNIFIED_BRANCHES_LIST = [
  "Sciences de l'Informatique",
  "Mathématiques",
  "Sciences Expérimentales",
  "Sciences Techniques",
  "Économie & Gestion",
  "Lettres",
  "Sport"
];

const SECTIONS_BY_GRADE: Record<string, string[]> = {
  "1er": ["Tronc Commun"],
  "1ère": ["Tronc Commun"],
  "1ère Année": ["Tronc Commun"],
  "1er Année": ["Tronc Commun"],
  "2ème": UNIFIED_BRANCHES_LIST,
  "2ème Année": UNIFIED_BRANCHES_LIST,
  "3ème": UNIFIED_BRANCHES_LIST,
  "3ème Année": UNIFIED_BRANCHES_LIST,
  "4ème": UNIFIED_BRANCHES_LIST,
  "4éme": UNIFIED_BRANCHES_LIST,
  "4ème Année": UNIFIED_BRANCHES_LIST
};

interface AdminConsoleProps {
  currentUser: User;
  setCurrentUser?: React.Dispatch<React.SetStateAction<User | null>>;
  onAdminActionRefetch: () => void;
  allUsersList: User[];
  initialActiveSubTab?: "users" | "receipts" | "reporting" | "shop" | "courses-upload" | "quizzes-upload" | "quizzes-history" | "courses-history" | "events" | "planning" | "calendar" | "agents" | "audits" | "packs" | "signup-offers" | "todo-events" | "branding" | "media-icons" | "updates" | "acceptances" | "demos" | "profil-securite" | "profile" | string;
  onSubTabChange?: (tab: any) => void;
  logoUrl?: string;
  logoText?: string;
  primaryColor?: string;
  secondaryColor?: string;
  heroImageUrl?: string;
  studentImageUrl?: string;
  loginImageUrl?: string;
  registerImageUrl?: string;
  platformIcon?: string;
  landingHeroTitle?: string;
  landingHeroHighlight?: string;
  landingHeroSubtext?: string;
  overlayAlAdmisText?: string;
  overlayAlAdmisBg?: string;
  overlayAlAdmisTextColor?: string;
  overlayKhaliaAlaynaText?: string;
  overlayKhaliaAlaynaBg?: string;
  overlayKhaliaAlaynaTextColor?: string;
  overlayPlatformActiveHeader?: string;
  overlayPlatformActiveSubtext?: string;
  overlayPlatformActiveIcon?: string;
  overlayPlatformActiveBg?: string;
  overlayPlatformActiveTextColor?: string;
  headingFont?: string;
  bodyFont?: string;
  teacherAvatar?: string;
  authHeroImageConfig?: AuthHeroImageConfig | null;
  currentLanguage?: Language;
  onSaveBranding?: (config: {
    logoUrl?: string;
    logoText?: string;
    primaryColor?: string;
    secondaryColor?: string;
    heroImageUrl?: string;
    studentImageUrl?: string;
    loginImageUrl?: string;
    registerImageUrl?: string;
    platformIcon?: string;
    teacherAvatar?: string;
    landingHeroTitle?: string;
    landingHeroHighlight?: string;
    landingHeroSubtext?: string;
    overlayAlAdmisText?: string;
    overlayAlAdmisBg?: string;
    overlayAlAdmisTextColor?: string;
    overlayKhaliaAlaynaText?: string;
    overlayKhaliaAlaynaBg?: string;
    overlayKhaliaAlaynaTextColor?: string;
    overlayPlatformActiveHeader?: string;
    overlayPlatformActiveSubtext?: string;
    overlayPlatformActiveIcon?: string;
    overlayPlatformActiveBg?: string;
    overlayPlatformActiveTextColor?: string;
    headingFont?: string;
    bodyFont?: string;
    authHeroImageConfig?: AuthHeroImageConfig | null;
  }) => Promise<boolean>;
}

export default function AdminConsole({ 
  currentUser, 
  setCurrentUser,
  onAdminActionRefetch, 
  allUsersList,
  initialActiveSubTab,
  onSubTabChange,
  logoUrl = "",
  logoText = "A-Zed Info",
  primaryColor = "#0F1E36",
  secondaryColor = "#10B981",
  heroImageUrl = "",
  studentImageUrl = "",
  loginImageUrl = "",
  registerImageUrl = "",
  platformIcon = "",
  landingHeroTitle = "",
  landingHeroHighlight = "",
  landingHeroSubtext = "",
  overlayAlAdmisText = "",
  overlayAlAdmisBg = "",
  overlayAlAdmisTextColor = "",
  overlayKhaliaAlaynaText = "",
  overlayKhaliaAlaynaBg = "",
  overlayKhaliaAlaynaTextColor = "",
  overlayPlatformActiveHeader = "",
  overlayPlatformActiveSubtext = "",
  overlayPlatformActiveIcon = "",
  overlayPlatformActiveBg = "",
  overlayPlatformActiveTextColor = "",
  headingFont = "Inter",
  bodyFont = "Inter",
  teacherAvatar = "",
  authHeroImageConfig = null,
  currentLanguage = "fr",
  onSaveBranding
}: AdminConsoleProps) {
  const t = translations[currentLanguage];
  const [activeSubTab, setActiveSubTab] = useState<"users" | "receipts" | "reporting" | "shop" | "courses-upload" | "quizzes-upload" | "quizzes-history" | "courses-history" | "events" | "calendar" | "agents" | "audits" | "packs" | "signup-offers" | "todo-events" | "branding" | "media-icons" | "updates" | "acceptances" | "demos" | "profil-securite" | "profile">(
    (initialActiveSubTab === "planning" ? "events" : initialActiveSubTab) || "users"
  );
  const [cmsMode, setCmsMode] = useState<"standard" | "manager">("manager");
  const [editingDocModalItem, setEditingDocModalItem] = useState<any>(null);

  useEffect(() => {
    if (initialActiveSubTab) {
      setActiveSubTab(initialActiveSubTab === "planning" ? "events" : initialActiveSubTab);
    }
  }, [initialActiveSubTab]);

  const handleSubTabClick = (tab: any) => {
    setActiveSubTab(tab);
    if (onSubTabChange) {
      onSubTabChange(tab);
    }
  };
  const [users, setUsers] = useState<User[]>(() => (allUsersList && allUsersList.length > 0 ? allUsersList : []));
  const students = users;
  const setStudents = setUsers;

  useEffect(() => {
    if (allUsersList && allUsersList.length > 0) {
      setUsers(allUsersList);
    }
  }, [allUsersList]);

  useRealtimeSync((msg) => {
    if (msg.type === "DOCUMENT_DELETED" || msg.type === "COURSE_DELETED" || (msg as any).deleted === true) {
      const deletedId = String((msg as any).payload?.id || msg.id || "").trim();
      if (deletedId) {
        setCourses((prev) => prev.filter((c) => String(c.id) !== deletedId && String((c as any)._id) !== deletedId));
      }
      return;
    }

    if (
      msg.type === "SYNC_NEW_DOCUMENT" ||
      msg.type === "NEW_DOCUMENT_PUBLISHED" ||
      msg.type === "DOCUMENT_CREATED" ||
      msg.type === "DOCUMENT_UPDATED_GLOBAL" ||
      msg.type === "DOCUMENT_UPDATED" ||
      msg.type === "COURSES_UPDATED"
    ) {
      const incomingDoc = (msg as any).payload || (msg as any).document || (msg as any).course;
      if (incomingDoc && incomingDoc.id) {
        const normalizedIncoming = normalizeUploadedDocumentMetadata(incomingDoc);
        saveDocument(normalizedIncoming, true);
        saveGlobalDocument(normalizedIncoming);
        setCourses((prev) => {
          const exists = prev.some((c) => String(c.id) === String(normalizedIncoming.id));
          if (exists) {
            return prev.map((c) => (String(c.id) === String(normalizedIncoming.id) ? { ...c, ...normalizedIncoming } : c));
          }
          return [normalizedIncoming as any, ...prev];
        });
      } else if (Array.isArray((msg as any).courses)) {
        setCourses((msg as any).courses);
      } else {
        refreshData();
      }
      return;
    }

    if (
      msg.type === "USER_PASSWORD_UPDATED" ||
      msg.type === "USER_BADGE_UPDATED" ||
      msg.type === "ENTITLEMENT_SYNC" ||
      msg.type === "USER_UPDATED" ||
      msg.type === "ACCOUNT_UPDATED" ||
      msg.type === "ADMIN_STUDENT_LIST_UPDATED" ||
      msg.type === "REFRESH_USERS"
    ) {
      if (msg.payload?.userId || msg.payload?.id || msg.payload?.email) {
        const userId = msg.payload.userId || msg.payload.id;
        const email = msg.payload.email;
        const newPassword = msg.payload.newPassword;
        const rawBadge =
          msg.payload.newBadge ||
          msg.payload.badge ||
          msg.payload.activeBadge ||
          msg.payload.subscriptionTier ||
          msg.payload.userCategory;

        setUsers((prev) =>
          prev.map((u) => {
            const matchId = userId && (u.id === userId || (u as any)._id === userId);
            const matchEmail = email && u.email && u.email.toLowerCase() === email.toLowerCase();
            if (!matchId && !matchEmail) return u;
            const nextUser: any = { ...u };
            if (newPassword) {
              nextUser.password = newPassword;
            }
            if (rawBadge) {
              const canonical = normalizeBadge(rawBadge);
              const isFreemium = canonical === "FREEMIUM";
              nextUser.badge = canonical;
              nextUser.activeBadge = canonical;
              nextUser.statusBadge = canonical;
              nextUser.subscriptionBadge = canonical;
              nextUser.userCategory = canonical;
              nextUser.subscriptionType = canonical;
              nextUser.subscriptionTier = canonical;
              nextUser.offer = canonical;
              nextUser.pack = canonical;
              nextUser.badgeLabel = canonical;
              nextUser.tier = canonical;
              nextUser.tierCategory = canonical;
              nextUser.tierBadge = canonical;
              nextUser.accountType = isFreemium ? "freemium" : "premium";
              nextUser.packs = [canonical];
              nextUser.activePackages = [canonical];
            }
            return nextUser;
          })
        );
      } else {
        refreshData();
      }
    }
  });

  useEffect(() => {
    const handleUserPasswordSync = (e: any) => {
      const detail = e.detail;
      if (detail && (detail.userId || detail.email) && detail.newPassword) {
        setUsers((prev) =>
          prev.map((u) =>
            (detail.userId && u.id === detail.userId) ||
            (detail.email && u.email && u.email.toLowerCase() === detail.email.toLowerCase())
              ? { ...u, password: detail.newPassword }
              : u
          )
        );
      }
      refreshData();
    };

    const handleRefreshUsers = () => {
      refreshData();
    };

    window.addEventListener("user-password-changed" as any, handleUserPasswordSync);
    window.addEventListener("refresh-users" as any, handleRefreshUsers);
    return () => {
      window.removeEventListener("user-password-changed" as any, handleUserPasswordSync);
      window.removeEventListener("refresh-users" as any, handleRefreshUsers);
    };
  }, []);
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isConfirmDeleteAllShopOpen, setIsConfirmDeleteAllShopOpen] = useState(false);
  const [isDeletingAllShop, setIsDeletingAllShop] = useState(false);
  const [confirmDeleteAllShopInput, setConfirmDeleteAllShopInput] = useState("");
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [todoEvents, setTodoEvents] = useState<any[]>([]);
  const [newTodo, setNewTodo] = useState({
    name: "",
    date: "",
    hour: "",
    dueDate: "",
    notes: "",
    pdfContent: "",
    pdfName: "",
    reminder: "",
    isPremium: false,
    allowedTiers: ['FREEMIUM', 'ESSENTIEL'] as StudentTier[],
    targetClass: "4ème",
    grade: "4ème",
    sections: ["Tous"] as string[],
    section: "Tous"
  });
  const [todoSearch, setTodoSearch] = useState("");
  const [isSubmittingTodo, setIsSubmittingTodo] = useState(false);
  const [eventsSearchQuery, setEventsSearchQuery] = useState("");
  const [eventsFilterSection, setEventsFilterSection] = useState<string[]>([]);
  const [eventsFilterType, setEventsFilterType] = useState<string[]>([]);
  const [copiedEventId, setCopiedEventId] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditSearch, setAuditSearch] = useState("");
  const [auditAgentFilter, setAuditAgentFilter] = useState<string[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [withdrawals, setWithdrawals] = useState<CommissionWithdrawal[]>([]);
  const [withdrawalToConfirm, setWithdrawalToConfirm] = useState<CommissionWithdrawal | null>(null);
  const [visibleAgentPasswords, setVisibleAgentPasswords] = useState<Record<string, boolean>>({});
  const [selectedAgentForWithdrawals, setSelectedAgentForWithdrawals] = useState<User | null>(null);

  // Password reset requests state
  const [passwordResets, setPasswordResets] = useState<any[]>([]);
  const [userSubTab, setUserSubTab] = useState<"students" | "resets">("students");
  const [resetFilterStatus, setResetFilterStatus] = useState<"all" | "pending" | "resolved">("pending");

  // Agent management states
  const [newAgent, setNewAgent] = useState({
    fullName: "",
    email: "",
    password: "",
    city: "",
    highSchool: "",
    address: "",
    agentType: "assistant" as "assistant" | "professeur",
    commissionRate: 0.10,
    rate: 0.10
  });
  const [editingAgent, setEditingAgent] = useState<User | null>(null);

  // General User Profile editing states
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editUserForm, setEditUserForm] = useState<Partial<User>>({});
  const [studentToDelete, setStudentToDelete] = useState<User | null>(null);
  const [isDeletingStudent, setIsDeletingStudent] = useState<boolean>(false);

  const renderPackIcon = (iconName: string | undefined, size = 16, className = "") => {
    switch (iconName) {
      case "Award": return <Award size={size} className={className} />;
      case "Gift": return <Gift size={size} className={className} />;
      case "Zap": return <Zap size={size} className={className} />;
      case "Shield": return <Shield size={size} className={className} />;
      case "Sparkles": return <Sparkles size={size} className={className} />;
      case "Layers": return <Layers size={size} className={className} />;
      case "BookOpen": return <BookOpen size={size} className={className} />;
      case "Video": return <Video size={size} className={className} />;
      case "Terminal": return <Terminal size={size} className={className} />;
      case "Activity": return <Activity size={size} className={className} />;
      default: return <Award size={size} className={className} />;
    }
  };

  // Custom confirmation modal to avoid iframe Confirm blocks
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Search & Filter state for Users
  const [userSearch, setUserSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState("Tous");
  const [statusFilter, setStatusFilter] = useState("Tous");
  const [sectionFilter, setSectionFilter] = useState("Tous");
  const [groupFilter, setGroupFilter] = useState("Tous");
  const [cityFilter, setCityFilter] = useState("");
  const [dateRegFilter, setDateRegFilter] = useState("");
  const [hourRegFilter, setHourRegFilter] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(15);

  useEffect(() => {
    setUserPage(1);
  }, [userSearch, gradeFilter, statusFilter, sectionFilter, groupFilter, cityFilter, dateRegFilter, hourRegFilter]);

  // Search & Filter state for Upload History
  const [courseFileTypeFilter, setCourseFileTypeFilter] = useState("Tous");
  const [courseGradeFilter, setCourseGradeFilter] = useState("Tous");
  const [coursePremiumFilter, setCoursePremiumFilter] = useState("Tous");
  const [courseSearchText, setCourseSearchText] = useState("");
  const [courseHistoryPage, setCourseHistoryPage] = useState(1);

  useEffect(() => {
    setCourseHistoryPage(1);
  }, [courseFileTypeFilter, courseGradeFilter, coursePremiumFilter, courseSearchText]);

  // Edit / Event Planners
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [isSubmittingLive, setIsSubmittingLive] = useState(false);
  const liveFormRef = useRef<HTMLDivElement>(null);

  // Success/Error notifications
  const [feedback, setFeedback] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const getSubMenuOptionsForType = (type: string) => {
    switch (type) {
      case "exercise":
        return [
          { value: "1ere trimestre", label: "1er Trimestre" },
          { value: "2eme trimestre", label: "2ème Trimestre" },
          { value: "3eme trimestre", label: "3ème Trimestre" },
          { value: "revision", label: "Énoncé Live" },
        ];
      case "exercise_corrected":
        return [
          { value: "1ere trimestre", label: "1er Trimestre" },
          { value: "2eme trimestre", label: "2ème Trimestre" },
          { value: "3eme trimestre", label: "3ème Trimestre" },
          { value: "revision", label: "Live Enregistré" },
        ];
      case "revision":
        return [
          { value: "enonce", label: "Énoncé" },
          { value: "correction", label: "Correction" },
        ];
      case "course":
      case "quiz":
      default:
        return [
          { value: "1ere trimestre", label: "1er Trimestre" },
          { value: "2eme trimestre", label: "2ème Trimestre" },
          { value: "3eme trimestre", label: "3ème Trimestre" },
        ];
    }
  };

  const getContentTypeLabel = (type: string) => {
    switch (type) {
      case "course": return "Fiches & cours";
      case "exercise": return "Devoirs & Exercices";
      case "exercise_corrected": return "Zone Correction";
      case "revision": return "Révision";
      case "quiz": return "Quiz Interactifs";
      case "devoirs_exercices_fiches_cours": return "Fiche & Exercice";
      default: return type;
    }
  };

  // Form states for new Material (Course, Exercise, Quiz)
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [isExistingFileRemoved, setIsExistingFileRemoved] = useState(false);
  const [newMaterial, setNewMaterial] = useState({
    title: "",
    duration: "45 min",
    grade: "4ème",
    grades: ["4ème"] as string[],
    section: "Sciences de l'Informatique",
    sections: ["Sciences de l'Informatique"] as string[],
    module: "Algorithmes Avancés",
    isPremium: true,
    targetTiers: ['FREEMIUM', 'ESSENTIEL'] as StudentTier[],
    targetAudience: ['FREEMIUM', 'ESSENTIEL'] as string[],
    fileType: "pdf" as "mp4" | "pdf" | "txt" | "py" | "png" | "jpg" | "jpeg" | "webp" | string,
    contentType: "course" as "course" | "exercise" | "quiz" | "exercise_corrected" | "devoirs_exercices_fiches_cours" | "revision",
    videoUrl: "",
    fileUrl: "",
    attachmentName: "",
    textContent: "",
    solutionCode: "",
    trimestre: "1ere trimestre",
    fileData: ""
  });

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // States for dynamic academic material title history suggestions
  const [showMaterialTitleHistory, setShowMaterialTitleHistory] = useState(false);
  const [materialTitleHistory, setMaterialTitleHistory] = useState<string[]>([]);

  // Form states for new Quiz
  const [newQuizTitle, setNewQuizTitle] = useState("");
  const [newQuizChapter, setNewQuizChapter] = useState("");
  const [showTitleHistory, setShowTitleHistory] = useState(false);
  const [newQuizGrade, setNewQuizGrade] = useState("4ème");
  const [newQuizSection, setNewQuizSection] = useState("Sciences de l'Informatique");
  const [newQuizDifficulty, setNewQuizDifficulty] = useState<"Debutant" | "Intermediaire" | "Avance">("Intermediaire");
  const [newQuizIsPremium, setNewQuizIsPremium] = useState(true);
  const [newQuizAllowedTiers, setNewQuizAllowedTiers] = useState<StudentTier[]>(['FREEMIUM', 'ESSENTIEL']);
  const [newQuizScore, setNewQuizScore] = useState(20);
  const [newQuizTrimester, setNewQuizTrimester] = useState("1er trimestre");

  // Editing quiz states
  const [editingQuiz, setEditingQuiz] = useState<any | null>(null);
  const [editingQuizTitle, setEditingQuizTitle] = useState("");
  const [editingQuizGrade, setEditingQuizGrade] = useState("4ème");
  const [editingQuizSection, setEditingQuizSection] = useState("Sciences de l'Informatique");
  const [editingQuizDifficulty, setEditingQuizDifficulty] = useState<"Debutant" | "Intermediaire" | "Avance">("Intermediaire");
  const [editingQuizIsPremium, setEditingQuizIsPremium] = useState(true);
  const [editingQuizAllowedTiers, setEditingQuizAllowedTiers] = useState<StudentTier[]>(['FREEMIUM', 'ESSENTIEL']);
  const [editingQuizScore, setEditingQuizScore] = useState(20);
  const [editingQuizTrimester, setEditingQuizTrimester] = useState("1er trimestre");
  const [editingQuizQuestions, setEditingQuizQuestions] = useState<any[]>([]);

  // Quiz preview state
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<{ [qIdx: number]: number }>({});
  const [previewChecked, setPreviewChecked] = useState<{ [qIdx: number]: boolean }>({});
  const [quizSearchQuery, setQuizSearchQuery] = useState("");
  const [quizGradeFilter, setQuizGradeFilter] = useState<string[]>([]);
  const [quizChapterFilter, setQuizChapterFilter] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(5);

  useEffect(() => {
    setCurrentPage(1);
  }, [quizSearchQuery, quizGradeFilter, quizChapterFilter, itemsPerPage]);

  // Quiz History Pagination & Search States
  const [quizHistoryCurrentPage, setQuizHistoryCurrentPage] = useState<number>(1);
  const [quizHistoryItemsPerPage, setQuizHistoryItemsPerPage] = useState<number>(5);
  const [quizHistorySearchQuery, setQuizHistorySearchQuery] = useState<string>("");

  // Quiz History Dynamic Calculations
  const filteredHistoryQuizzes = quizzes.filter((quiz) => {
    if (!quizHistorySearchQuery.trim()) return true;
    const q = quizHistorySearchQuery.toLowerCase().trim();
    const titleMatch = (quiz.title || "").toLowerCase().includes(q);
    const subjectMatch = ((quiz as any).subject || (quiz as any).matter || "").toLowerCase().includes(q);
    const chapterMatch = (quiz.chapterTitle || quiz.chapter || "").toLowerCase().includes(q);
    const gradeMatch = (quiz.grade || "").toLowerCase().includes(q);
    const sectionMatch = (quiz.section || "").toLowerCase().includes(q);
    const difficultyMatch = (quiz.difficulty || "").toLowerCase().includes(q);
    const creatorMatch = (quiz.creatorName || "").toLowerCase().includes(q);
    return titleMatch || subjectMatch || chapterMatch || gradeMatch || sectionMatch || difficultyMatch || creatorMatch;
  });

  const totalQuizHistoryPages = Math.ceil(filteredHistoryQuizzes.length / quizHistoryItemsPerPage) || 1;
  const startQuizHistoryIndex = (quizHistoryCurrentPage - 1) * quizHistoryItemsPerPage;
  const endQuizHistoryIndex = startQuizHistoryIndex + quizHistoryItemsPerPage;
  const currentHistoryQuizzes = filteredHistoryQuizzes.slice(startQuizHistoryIndex, endQuizHistoryIndex);

  // Auto-reset or adjust page bounds on filter, items per page, or quizzes array changes
  useEffect(() => {
    setQuizHistoryCurrentPage(1);
  }, [quizHistorySearchQuery, quizHistoryItemsPerPage]);

  useEffect(() => {
    if (quizHistoryCurrentPage > totalQuizHistoryPages) {
      setQuizHistoryCurrentPage(Math.max(1, totalQuizHistoryPages));
    }
  }, [filteredHistoryQuizzes.length, totalQuizHistoryPages]);

  // Quiz tips list and edit states
  const [quizTipsList, setQuizTipsList] = useState<any[]>([]);
  const [editingTipId, setEditingTipId] = useState<string | null>(null);
  const [editingTipText, setEditingTipText] = useState("");
  const [newTipText, setNewTipText] = useState("");
  const [newQuizQuestions, setNewQuizQuestions] = useState<Array<{
    id: string;
    questionType?: "qcm" | "true_false" | "fill_blank" | "matching" | "short_answer";
    questionText: string;
    options: string[];
    correctAnswerIndex: number;
    explanation?: string;
    pairs?: Array<{ left: string; right: string }>;
    correctAnswers?: string[];
    sampleAnswer?: string;
  }>>([
    {
      id: "q_1",
      questionType: "qcm",
      questionText: "",
      options: ["", ""],
      correctAnswerIndex: 0,
      explanation: ""
    }
  ]);

  const SECTIONS_FOR_QUIZ = [
    { value: "Sciences de l'Informatique", label: "Sciences de l'Informatique" },
    { value: "Mathématiques", label: "Mathématiques" },
    { value: "Sciences Expérimentales", label: "Sciences Expérimentales" },
    { value: "Sciences Techniques", label: "Sciences Techniques" },
    { value: "Économie & Gestion", label: "Économie & Gestion" },
    { value: "Lettres", label: "Lettres" },
    { value: "Sport", label: "Sport" }
  ];

  const handleSectionToggle = (val: string) => {
    setIsQuizValidated(false);
    let current = newQuizSection ? newQuizSection.split(",").map(s => s.trim()) : [];
    if (val === "Tous") {
      if (current.includes("Tous")) {
        setNewQuizSection("");
      } else {
        setNewQuizSection("Tous");
      }
      return;
    }
    
    // If "Tous" is active, remove it
    current = current.filter(s => s !== "Tous" && s !== "");
    
    if (current.includes(val)) {
      const updated = current.filter(s => s !== val);
      setNewQuizSection(updated.join(", "));
    } else {
      const updated = [...current, val];
      setNewQuizSection(updated.join(", "));
    }
  };

  // AI Extraction States
  const [aiPasteText, setAiPasteText] = useState("");
  const [aiSelectedFile, setAiSelectedFile] = useState<File | null>(null);
  const [aiFileBase64, setAiFileBase64] = useState<string | null>(null);
  const [aiFileType, setAiFileType] = useState<"pdf" | "txt" | null>(null);
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiSuccessMsg, setAiSuccessMsg] = useState<string | null>(null);
  const [aiErrorMsg, setAiErrorMsg] = useState<string | null>(null);

  const handleAiFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAiSelectedFile(file);
      const isPdf = file.name.toLowerCase().endsWith(".pdf");
      const isTxt = file.name.toLowerCase().endsWith(".txt");
      if (isPdf) {
        setAiFileType("pdf");
      } else if (isTxt) {
        setAiFileType("txt");
      } else {
        setAiErrorMsg("Seuls les fichiers PDF ou TXT sont supportés.");
        return;
      }
      setAiErrorMsg(null);

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        const base64Data = base64String.split(",")[1];
        setAiFileBase64(base64Data);
      };
      reader.readAsDataURL(file);
    }
  };

  // Preview states
  const [isPreviewQuizActive, setIsPreviewQuizActive] = useState(false);
  const [previewSelectedAnswers, setPreviewSelectedAnswers] = useState<{ [questionId: string]: number }>({});
  const [previewSubmitted, setPreviewSubmitted] = useState(false);
  const [previewScore, setPreviewScore] = useState(0);

  // Synchronisation du mode aperçu Quiz via l'URL / hash
  useEffect(() => {
    const handleHashSync = () => {
      const hash = window.location.hash || "";
      if (hash.includes("admin/quiz/preview") || hash.includes("quizzes-preview")) {
        setIsPreviewQuizActive(true);
      } else if (hash.includes("admin/quiz") && !hash.includes("preview")) {
        setIsPreviewQuizActive(false);
      }
    };
    handleHashSync();
    window.addEventListener("hashchange", handleHashSync);
    return () => window.removeEventListener("hashchange", handleHashSync);
  }, []);

  // Validation state for custom Quiz generator
  const [isQuizValidated, setIsQuizValidated] = useState(false);

  // Form states for new Product
  const [newProduct, setNewProduct] = useState({
    title: "",
    description: "",
    price: "",
    oldPrice: "",
    promoBadge: "",
    promoBadgeType: "auto" as "auto" | "custom",
    showPromoBadge: true,
    image: "",
    category: "Pack PDF" as "Cours Video" | "Pack PDF" | "Full Access" | "Hardware"
  });

  // Form states for new Premium Pack
  const [newPack, setNewPack] = useState({
    title: "",
    description: "",
    price: "",
    oldPrice: "",
    promoBadge: "",
    promoBadgeType: "auto" as "auto" | "custom",
    showPromoBadge: true,
    image: "",
    category: "Full Access" as "Cours Video" | "Pack PDF" | "Full Access" | "Hardware",
    icon: "Award"
  });

  // Form states for new Live Event
  const [newEvent, setNewEvent] = useState({
    title: "",
    instructor: "Professeur Nabil Chaouch",
    date: "",
    time: "",
    durationMinutes: "90",
    zoomLink: "",
    grade: "Tous",
    section: "Tous",
    targetGroups: ["ALL"] as string[],
    type: "live" as "live" | "exam" | "event" | "homework",
    event_type: "live_session" as "live_session" | "homework" | "exam" | "event",
    description: "",
    notify_students: true,
    notification_timing: "30min" as "now" | "15min" | "30min" | "1hour" | "2hours" | "1day" | "custom",
    custom_notification_time: "",
    frequency_type: "single" as "single" | "recurring",
    date_debut: "",
    date_fin: "",
    recurrence_pattern: "weekly" as "daily" | "weekly" | "every_2_days" | "mon_wed_fri"
  });

  // Shared active dynamic sections list (to allow administrative creation of sections/chapters)
  const [dynamicModules, setDynamicModules] = useState<string[]>(() => {
    const defaults = [
      "Bases Logiques",
      "Logique Conditionnelle",
      "Algorithmes Avancés",
      "Bases de Données",
      "Traitement Graphique",
      "Dossier de Révision"
    ];
    const custom = getGlobalCustomChapters();
    return Array.from(new Set([...defaults, ...custom]));
  });
  const [newSectionInput, setNewSectionInput] = useState("");

  const showFeedback = (msg: string, type: "success" | "error" = "success") => {
    setFeedback({ msg, type });
    setTimeout(() => {
      setFeedback(null);
    }, 4000);
  };

  // Synchronize all dataset lists
  const refreshData = () => {
    // 1. Fetch Users (With safety role header checking for credentials)
    fetch("/api/users", {
      headers: { "x-user-role": currentUser.role }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setUsers(data);
          try {
            localStorage.setItem("zed_users", JSON.stringify(data));
          } catch (e) {}
        }
      })
      .catch((err) => console.error("Error loading users:", err));

    // 2. Fetch Receipts
    fetch("/api/admin/receipts")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setReceipts(data);
      })
      .catch((err) => console.error(err));

    // 3. Fetch Products
    fetch("/api/products")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setProducts(data);
      })
      .catch((err) => console.error(err));

    // 4. Fetch Courses & unify with localStorage zed_admin_documents
    fetch("/api/courses", {
      headers: {
        "x-user-grade": "Tous",
        "x-user-role": "admin"
      }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const mergedCourses = mergeAndPersistDocuments(data);
          setCourses(mergedCourses);
          // Auto collect unique chapter/modules names dynamically to preserve admin settings
          const modules = Array.from(new Set(mergedCourses.map((c: any) => c.module as string).filter(Boolean)));
          if (modules.length > 0) {
            setDynamicModules((prev) => Array.from(new Set([...prev, ...modules])));
          }
        }
      })
      .catch((err) => console.error(err));

    // 5. Fetch Events
    fetch("/api/events", {
      headers: {
        "x-user-role": "admin",
        "x-user-grade": "Tous"
      }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setEvents(data);
      })
      .catch((err) => console.error(err));

    // 6. Fetch Complete Audit Logs
    fetch("/api/admin/audit-logs")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setAuditLogs(data);
      })
      .catch((err) => console.error("Error loading audit logs:", err));

    // 7. Fetch Todo Events
    fetch("/api/todo-events")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setTodoEvents(data);
      })
      .catch((err) => console.error("Error loading todo events:", err));

    // 8. Fetch Quizzes
    fetch("/api/quizzes", {
      headers: {
        "x-user-role": "admin"
      }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setQuizzes(data);
      })
      .catch((err) => console.error("Error loading quizzes:", err));

    // 9. Fetch Quiz Tips
    fetch("/api/quizzes/tips")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setQuizTipsList(data);
      })
      .catch((err) => console.error("Error loading quiz tips:", err));

    // 10. Fetch Commissions
    fetch("/api/commissions")
      .then(async (res) => {
        const ct = res.headers.get("content-type");
        if (!ct || !ct.includes("application/json")) return null;
        return res.json();
      })
      .then((data) => {
        if (Array.isArray(data)) setCommissions(data);
      })
      .catch((err) => {
        if (err.message?.includes("Failed to fetch") || err.message?.includes("Unexpected token") || err.message?.includes("is not valid JSON")) return;
        console.error("Error loading commissions:", err);
      });

    // 11. Fetch Withdrawal Requests
    fetch("/api/commissions/withdrawals")
      .then(async (res) => {
        const ct = res.headers.get("content-type");
        if (!ct || !ct.includes("application/json")) return null;
        return res.json();
      })
      .then((data) => {
        if (Array.isArray(data)) setWithdrawals(data);
      })
      .catch((err) => {
        if (err.message?.includes("Failed to fetch") || err.message?.includes("Unexpected token") || err.message?.includes("is not valid JSON")) return;
        console.error("Error loading withdrawals:", err);
      });
      
    // 12. Fetch Password Reset Requests
    fetch("/api/admin/password-resets")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setPasswordResets(data);
      })
      .catch((err) => console.error("Error loading password resets:", err));

    onAdminActionRefetch();
  };

  const handleSendResetMail = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/password-resets/${id}/send-mail`, {
        method: "POST"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur lors de l'envoi de l'e-mail");
      showFeedback(data.message || "E-mail de réinitialisation envoyé avec succès !");
      refreshData();
    } catch (err: any) {
      showFeedback(err.message || "Erreur de traitement", "error");
    }
  };

  const handleRegenerateTempPassword = async (id: string) => {
    const customPass = prompt("Saisissez un mot de passe temporaire pour l'élève (Laissez vide pour générer un mot de passe automatique) :");
    if (customPass === null) return; // User cancelled prompt

    try {
      const res = await fetch(`/api/admin/password-resets/${id}/temp-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tempPassword: customPass })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur lors de la régénération");
      showFeedback(data.message || `Mot de passe temporaire (${data.tempPassword}) attribué !`);
      refreshData();
    } catch (err: any) {
      showFeedback(err.message || "Erreur de traitement", "error");
    }
  };

  const handleMarkResolved = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/password-resets/${id}/resolve`, {
        method: "POST"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur lors de l'action");
      showFeedback("Demande marquée comme traitée.");
      refreshData();
    } catch (err: any) {
      showFeedback(err.message || "Erreur de traitement", "error");
    }
  };

  const handleWithdrawalAction = (id: string, action: "approved" | "rejected") => {
    fetch("/api/commissions/withdrawals/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        withdrawalId: id,
        action
      })
    })
      .then((res) => {
        if (!res.ok) {
          return res.json().then(data => { throw new Error(data.msg || "Erreur de traitement."); });
        }
        return res.json();
      })
      .then(() => {
        showFeedback(`La demande a été ${action === "approved" ? "approuvée" : "rejetée"} avec succès !`, "success");
        refreshData();
      })
      .catch((err) => {
        showFeedback(err.message || "Erreur de connexion lors du traitement.", "error");
      });
  };

  useEffect(() => {
    try {
      const storedDocs = JSON.parse(localStorage.getItem("zed_admin_documents") || "[]");
      if (Array.isArray(storedDocs) && storedDocs.length > 0) {
        setCourses((prev) => (prev.length === 0 ? storedDocs : prev));
      }
    } catch (e) {}

    refreshData();
    try {
      const saved = localStorage.getItem("admin_material_title_history");
      if (saved) {
        setMaterialTitleHistory(JSON.parse(saved));
      }
    } catch (e) {
      console.error("Failed to load material title history", e);
    }

    const handleAdminDocCreated = (e: any) => {
      const createdDoc = e?.detail;
      if (createdDoc) {
        setCourses((prev) => [
          createdDoc,
          ...prev.filter((c) => String(c.id) !== String(createdDoc.id))
        ]);
      } else {
        try {
          const stored = JSON.parse(localStorage.getItem("zed_admin_documents") || "[]");
          if (Array.isArray(stored) && stored.length > 0) {
            setCourses((prev) => {
              const map = new Map<string, any>();
              for (const d of [...stored, ...prev]) {
                if (d && d.id && !map.has(String(d.id))) {
                  map.set(String(d.id), d);
                }
              }
              return Array.from(map.values());
            });
          }
        } catch (err) {}
      }
    };

    window.addEventListener("admin-document-created", handleAdminDocCreated as any);
    return () => {
      window.removeEventListener("admin-document-created", handleAdminDocCreated as any);
    };
  }, []);

  // --- ACTIONS FOR USERS ---

  const handleUpdateStatus = (userId: string, status: "pending" | "active" | "disabled", verified?: boolean) => {
    fetch("/api/admin/users/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, status, verified })
    })
      .then((res) => {
        if (!res.ok) throw new Error("Could not update");
        return res.json();
      })
      .then((data) => {
        showFeedback("Statut du profil mis à jour !");
        refreshData();
      })
      .catch((err) => showFeedback(err.message, "error"));
  };

  const handleUpdateSubscriptionType = (userId: string, subscriptionType: string) => {
    fetch("/api/admin/users/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, subscriptionType, userCategory: subscriptionType })
    })
      .then((res) => {
        if (!res.ok) throw new Error("Could not update subscription");
        return res.json();
      })
      .then((data) => {
        showFeedback("Forfait d'abonnement mis à jour avec succès !");
        refreshData();
      })
      .catch((err) => showFeedback(err.message, "error"));
  };

  const handleGroupChange = (userId: string, group: string) => {
    const newGroupValue = (group === "Non assigné" || !group) ? "" : group;

    // 1. Immediate local state update for instant UI response (immutable update)
    setStudents((prevStudents) =>
      prevStudents.map((student) =>
        student.id === userId
          ? {
              ...student,
              study_group: newGroupValue === "" ? null : newGroupValue,
              groupe_etude: newGroupValue,
              studyGroup: newGroupValue
            }
          : student
      )
    );

    // Update current_user in localStorage if modifying current session user
    try {
      const storedUser = localStorage.getItem("current_user");
      if (storedUser) {
        const currentUser = JSON.parse(storedUser);
        if (currentUser.id === userId) {
          currentUser.groupe_etude = newGroupValue;
          currentUser.studyGroup = newGroupValue;
          currentUser.study_group = newGroupValue;
          localStorage.setItem("current_user", JSON.stringify(currentUser));
        }
      }
    } catch (e) {}

    // 2. Save in Database / API
    fetch(`/api/admin/students/${userId}/group`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        study_group: newGroupValue,
        groupe_etude: newGroupValue,
        studyGroup: newGroupValue,
        group: newGroupValue
      })
    })
      .then((res) => {
        if (!res.ok) throw new Error("Erreur de mise à jour du groupe");
        return res.json();
      })
      .then(() => {
        showFeedback(`Groupe d'étude mis à jour : ${newGroupValue ? "Groupe " + newGroupValue : "Non assigné"}`);
      })
      .catch((err) => showFeedback(err.message, "error"));
  };

  const handleUpdateStudyGroup = handleGroupChange;

  const getExpirationStatus = (user: any) => {
    if (user.accountType !== "premium" || !user.subscriptionExpiresAt) return null;
    const expiresAt = new Date(user.subscriptionExpiresAt).getTime();
    const timeLeft = expiresAt - Date.now();
    
    if (timeLeft <= 0) {
      return { status: "expired", label: "Expiré", className: "bg-red-100 text-red-800 border-red-350" };
    }
    if (timeLeft <= 24 * 60 * 60 * 1000) {
      return { status: "soon", label: "⏳ Expiré < 24h", className: "bg-rose-100 text-rose-800 border-rose-300 animate-pulse font-extrabold" };
    }
    return { status: "active", label: "Actif", className: "bg-emerald-100 text-emerald-800 border-emerald-300" };
  };

  const askConfirmation = (title: string, message: string, onConfirm: () => void) => {
    setConfirmModal({ title, message, onConfirm });
  };

  const handleDisableUser = (userId: string) => {
    askConfirmation(
      "Bloquer un Lycéen",
      "Voulez-vous vraiment désactiver ce compte élève ? Son accès au Sandbox sera immédiatement banni.",
      () => {
        fetch("/api/admin/users/disable", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId })
        })
          .then((res) => res.json())
          .then(() => {
            showFeedback("Accès élève bloqué 🔒");
            refreshData();
          })
          .catch((err) => showFeedback("Erreur", "error"));
      }
    );
  };

  const handleRefuseUser = (userId: string) => {
    askConfirmation(
      "Refuser l'admission",
      "Voulez-vous refuser cette demande d'inscription d'élève ?",
      () => {
        fetch("/api/admin/users/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, status: "pending", verified: false })
        })
          .then((res) => {
            if (!res.ok) throw new Error("Could not reject");
            return res.json();
          })
          .then(() => {
            showFeedback("Demande d'inscription refusée.");
            refreshData();
          })
          .catch((err) => showFeedback(err.message, "error"));
      }
    );
  };

  const handleRequestDelete = (student: User) => {
    setStudentToDelete(student);
  };

  const handleConfirmDelete = async () => {
    if (!studentToDelete) return;
    const targetId = studentToDelete.id;
    const targetName = studentToDelete.fullName;

    try {
      setIsDeletingStudent(true);
      await deleteStudentFromDB(targetId);
      setUsers((prev) => prev.filter((s) => s.id !== targetId));
      showFeedback(`✅ Le compte élève ${targetName} a été supprimé avec succès.`);
      setStudentToDelete(null);
      refreshData();
    } catch (err: any) {
      showFeedback(err.message || "Erreur de suppression du compte", "error");
    } finally {
      setIsDeletingStudent(false);
    }
  };

  const handleDeleteUser = (userId: string) => {
    const student = users.find(u => u.id === userId);
    if (student) {
      handleRequestDelete(student);
    } else {
      askConfirmation(
        "Supprimer définitivement",
        "⚠️ Action irréversible. Êtes-vous sûr d'effacer COMPLÈTEMENT le compte de cet élève ainsi que tous ses justificatifs financiers ?",
        () => {
          fetch(`/api/admin/users/${userId}`, {
            method: "DELETE"
          })
            .then((res) => res.json())
            .then(() => {
              showFeedback("Compte effacé de la base de données.");
              refreshData();
            })
            .catch((err) => showFeedback("Erreur de suppression", "error"));
        }
      );
    }
  };

  const formatDateTime = (isoString?: string) => {
    if (!isoString) return "Non spécifiée";
    try {
      const date = new Date(isoString);
      const pad = (n: number) => n.toString().padStart(2, "0");
      return `Le ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} à ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    } catch (e) {
      return isoString;
    }
  };

  const formatDateOnly = (isoString?: string) => {
    if (!isoString) return "Non spécifiée";
    try {
      const date = new Date(isoString);
      const pad = (n: number) => n.toString().padStart(2, "0");
      return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
    } catch (e) {
      return "Non spécifiée";
    }
  };

  const formatTimeOnly = (isoString?: string) => {
    if (!isoString) return "Non spécifiée";
    try {
      const date = new Date(isoString);
      const pad = (n: number) => n.toString().padStart(2, "0");
      return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    } catch (e) {
      return "Non spécifiée";
    }
  };

  const handleUpdateCity = (userId: string, newCity: string) => {
    fetch("/api/admin/users/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, city: newCity })
    })
      .then((res) => {
        if (!res.ok) throw new Error("Could not update city");
        return res.json();
      })
      .then(() => {
        showFeedback("Ville de l'élève mise à jour ! ✅");
        refreshData();
      })
      .catch(() => showFeedback("Erreur de mise à jour de la ville", "error"));
  };

  const handleUpdateHighSchool = (userId: string, newHighSchool: string) => {
    fetch("/api/admin/users/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, highSchool: newHighSchool })
    })
      .then((res) => {
        if (!res.ok) throw new Error("Could not update high school");
        return res.json();
      })
      .then(() => {
        showFeedback("Lycée de l'élève mis à jour ! ✅");
        refreshData();
      })
      .catch(() => showFeedback("Erreur de mise à jour du lycée", "error"));
  };

  const handleUpdatePassword = (userId: string, newPass: string) => {
    fetch("/api/admin/users/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, password: newPass })
    })
      .then((res) => {
        if (!res.ok) throw new Error("Could not update password");
        return res.json();
      })
      .then(() => {
        showFeedback("Mot de passe mis à jour ! ✅");
        refreshData();
      })
      .catch(() => showFeedback("Erreur de mise à jour du mot de passe", "error"));
  };

  const handleRevokePack = (userId: string, packName: string) => {
    fetch("/api/admin/users/cancel-pack", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, packName })
    })
      .then((res) => res.json())
      .then(() => {
        showFeedback("Pack annulé chez le lycéen.");
        refreshData();
      })
      .catch((err) => showFeedback("Erreur", "error"));
  };

  const handleBadgeChange = async (userId: string, newBadge: string) => {
    try {
      const canonical = normalizeBadge(newBadge);
      const isFreemium = canonical === "FREEMIUM";
      const targetUser = users.find((u) => u.id === userId || (u as any)._id === userId);

      // 1. Mise à jour immédiate de l'état local (0ms délai)
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId || (u as any)._id === userId
            ? ({
                ...u,
                activeBadge: canonical,
                badge: canonical as any,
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
                packs: [canonical],
                activePackages: [canonical]
              } as User)
            : u
        )
      );

      // 2. Synchronisation temps réel avec le profil/session de l'étudiant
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

      // 3. Persistance en BDD via /api/admin/users/status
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
        await fetch(`/api/admin/users/${encodeURIComponent(userId)}/badge`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activeBadge: canonical, newBadge: canonical, badge: canonical })
        });
      }

      showFeedback(`Formule & Badge Actif mis à jour : ${canonical}`);
    } catch (e) {
      console.error("Erreur lors de la mise à jour du badge", e);
      showFeedback("Erreur lors de la mise à jour du badge", "error");
    }
  };

  const handleUpdateUserBadge = handleBadgeChange;

  const handleUpdateUserPacks = async (userId: string, newPacks: string[]) => {
    const highest = getHighestPack(newPacks);
    return handleUpdateUserBadge(userId, highest);
  };

  const handleAddPackToUser = (userId: string) => {
    const pack = prompt("Saisissez le nom du Pack à accorder manuellement (ex: Pack Trimestriel Tunisien, Full Access, etc.) :");
    if (!pack) return;
    const user = users.find(u => u.id === userId);
    if (!user) return;
    const packs = Array.from(new Set([...(user.packs || []), pack]));
    
    fetch("/api/admin/users/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, packs })
    })
      .then((res) => res.json())
      .then(() => {
        showFeedback("Nouveau Pack ajouté à l'étudiant !");
        refreshData();
      });
  };

  // --- ACTIONS FOR RECEIPTS ---

  const handleApproveReceipt = (receiptId: string) => {
    setReceipts((prev) =>
      prev.map((r) => (r.id === receiptId ? { ...r, status: "APPROVED" as any } : r))
    );
    fetch("/api/admin/receipts/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receiptId })
    })
      .then((res) => res.json())
      .then(() => {
        showFeedback("Compte réintégré / Reçu validé avec succès !");
        refreshData();
      })
      .catch((err) => {
        showFeedback("Erreur lors de la validation", "error");
        refreshData();
      });
  };

  const handleRejectReceipt = (receiptId: string) => {
    askConfirmation(
      "Rejeter / Annuler la commande",
      "Voulez-vous rejeter cette commande ? Si elle avait été validée par un agent, la commission correspondante sera automatiquement retranchée de son solde et l'agent sera notifié.",
      () => {
        setReceipts((prev) =>
          prev.map((r) => (r.id === receiptId ? { ...r, status: "REJECTED" as any } : r))
        );
        fetch("/api/admin/receipts/reject", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ receiptId })
        })
          .then((res) => res.json())
          .then(() => {
            showFeedback("Commande rejetée. Statut mis à jour et commissions déduites si applicable.");
            refreshData();
          })
          .catch((err) => {
            showFeedback("Erreur lors du rejet", "error");
            refreshData();
          });
      }
    );
  };

  // --- ACTIONS FOR PRODUCTS ---

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProduct.title || !newProduct.price) {
      showFeedback("Veuillez remplir les informations obligatoires.", "error");
      return;
    }
    fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newProduct)
    })
      .then((res) => res.json())
      .then(() => {
        showFeedback("Produit ajouté avec succès !");
        setNewProduct({ title: "", description: "", price: "", oldPrice: "", promoBadge: "", promoBadgeType: "auto", showPromoBadge: true, image: "", category: "Pack PDF" });
        refreshData();
      })
      .catch((err) => showFeedback("Erreur de création", "error"));
  };

  const handleDeleteProduct = (productId: string) => {
    askConfirmation(
      "Retirer le produit",
      "Voulez-vous retirer ce produit du catalogue boutique ?",
      () => {
        fetch(`/api/admin/products/${productId}`, {
          method: "DELETE"
        })
          .then((res) => res.json())
          .then(() => {
            showFeedback("Produit retiré du catalogue.");
            refreshData();
          });
      }
    );
  };

  const handleClearAllProducts = async () => {
    setIsDeletingAllShop(true);
    try {
      const adminToken = localStorage.getItem("adminToken") || localStorage.getItem("token") || "";
      const response = await fetch("/api/shop/products/all", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${adminToken}`
        }
      });

      if (response.ok) {
        setProducts([]);
        setIsConfirmDeleteAllShopOpen(false);
        setConfirmDeleteAllShopInput("");
        showFeedback("Tous les articles de la boutique ont été effacés avec succès ! 🗑️");
        refreshData();
      } else {
        const errData = await response.json().catch(() => ({}));
        showFeedback(errData.error || "Une erreur est survenue lors de la suppression.", "error");
      }
    } catch (err) {
      console.error("Erreur suppression catalogue :", err);
      showFeedback("Impossible de contacter le serveur.", "error");
    } finally {
      setIsDeletingAllShop(false);
    }
  };

  const handleCreatePack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPack.title || !newPack.price) {
      showFeedback("Veuillez remplir les informations obligatoires.", "error");
      return;
    }
    fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newPack)
    })
      .then((res) => res.json())
      .then(() => {
        showFeedback("Offre Premium / Pack créé avec succès !");
        setNewPack({ title: "", description: "", price: "", oldPrice: "", promoBadge: "", promoBadgeType: "auto", showPromoBadge: true, image: "", category: "Full Access", icon: "Award" });
        refreshData();
      })
      .catch((err) => showFeedback("Erreur de création du pack", "error"));
  };

  const handleDeletePack = (packId: string) => {
    askConfirmation(
      "Retirer l'offre Premium",
      "Voulez-vous retirer cette offre Premium du catalogue boutique ?",
      () => {
        fetch(`/api/admin/products/${packId}`, {
          method: "DELETE"
        })
          .then((res) => res.json())
          .then(() => {
            showFeedback("Offre Premium retirée.");
            refreshData();
          });
      }
    );
  };

  // --- ACTIONS FOR QUIZ CREATION & AI EXTRACTION ---

  const handleAddQuestionManual = () => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) => [
      ...prev,
      {
        id: `q_${Math.random().toString(36).substring(2, 9)}`,
        questionType: "qcm",
        questionText: "",
        options: ["", ""],
        correctAnswerIndex: 0,
        explanation: ""
      }
    ]);
  };

  const handleQuestionTypeChange = (questionId: string, newType: "qcm" | "true_false" | "fill_blank" | "matching" | "short_answer") => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) =>
      prev.map((q) => {
        if (q.id === questionId) {
          const updated = {
            ...q,
            questionType: newType
          };

          if (newType === "qcm") {
            if (!updated.options || updated.options.length < 2) {
              updated.options = ["", ""];
            }
            if (updated.correctAnswerIndex >= updated.options.length) {
              updated.correctAnswerIndex = 0;
            }
          } else if (newType === "true_false") {
            updated.options = ["Vrai", "Faux"];
            updated.correctAnswerIndex = updated.correctAnswerIndex === 1 ? 1 : 0;
          } else if (newType === "fill_blank") {
            if (!updated.correctAnswers || updated.correctAnswers.length === 0) {
              updated.correctAnswers = [""];
            }
            if (!updated.options || updated.options.length === 0) {
              updated.options = ["Texte à trous"];
            }
          } else if (newType === "matching") {
            if (!updated.pairs || updated.pairs.length < 2) {
              updated.pairs = [
                { left: "", right: "" },
                { left: "", right: "" }
              ];
            }
          } else if (newType === "short_answer") {
            if (updated.sampleAnswer === undefined) {
              updated.sampleAnswer = "";
            }
            updated.options = ["Réponse rédigée / Corrigé type fourni"];
            updated.correctAnswerIndex = 0;
          }

          return updated;
        }
        return q;
      })
    );
  };

  const handleAddMatchingPair = (questionId: string) => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) =>
      prev.map((q) => {
        if (q.id === questionId) {
          const currentPairs = q.pairs || [];
          return {
            ...q,
            pairs: [...currentPairs, { left: "", right: "" }]
          };
        }
        return q;
      })
    );
  };

  const handleRemoveMatchingPair = (questionId: string, pairIndex: number) => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) =>
      prev.map((q) => {
        if (q.id === questionId) {
          const currentPairs = q.pairs || [];
          if (currentPairs.length <= 2) {
            showFeedback("Une question d'association doit comporter au moins 2 paires.", "error");
            return q;
          }
          return {
            ...q,
            pairs: currentPairs.filter((_, idx) => idx !== pairIndex)
          };
        }
        return q;
      })
    );
  };

  const handleUpdateMatchingPair = (questionId: string, pairIndex: number, side: "left" | "right", value: string) => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) =>
      prev.map((q) => {
        if (q.id === questionId) {
          const currentPairs = [...(q.pairs || [])];
          if (currentPairs[pairIndex]) {
            currentPairs[pairIndex] = {
              ...currentPairs[pairIndex],
              [side]: value
            };
          }
          return {
            ...q,
            pairs: currentPairs
          };
        }
        return q;
      })
    );
  };

  const handleAddGapAnswer = (questionId: string) => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) =>
      prev.map((q) => {
        if (q.id === questionId) {
          const currentGaps = q.correctAnswers || [""];
          return {
            ...q,
            correctAnswers: [...currentGaps, ""]
          };
        }
        return q;
      })
    );
  };

  const handleRemoveGapAnswer = (questionId: string, gapIdx: number) => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) =>
      prev.map((q) => {
        if (q.id === questionId) {
          const currentGaps = q.correctAnswers || [];
          if (currentGaps.length <= 1) return q;
          return {
            ...q,
            correctAnswers: currentGaps.filter((_, idx) => idx !== gapIdx)
          };
        }
        return q;
      })
    );
  };

  const handleUpdateGapAnswer = (questionId: string, gapIdx: number, value: string) => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) =>
      prev.map((q) => {
        if (q.id === questionId) {
          const currentGaps = [...(q.correctAnswers || [""])];
          currentGaps[gapIdx] = value;
          return {
            ...q,
            correctAnswers: currentGaps
          };
        }
        return q;
      })
    );
  };

  const handleDeleteQuestionManual = (id: string) => {
    if (newQuizQuestions.length <= 1) {
      showFeedback("Le quiz doit contenir au moins une question.", "error");
      return;
    }
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const handleAddOptionManual = (questionId: string) => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) =>
      prev.map((q) => {
        if (q.id === questionId) {
          return {
            ...q,
            options: [...q.options, ""]
          };
        }
        return q;
      })
    );
  };

  const handleRemoveOptionManual = (questionId: string, optIndex: number) => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) =>
      prev.map((q) => {
        if (q.id === questionId) {
          if (q.options.length <= 2) {
            showFeedback("Une question doit comporter au moins 2 options de réponse.", "error");
            return q;
          }
          const updatedOptions = q.options.filter((_, idx) => idx !== optIndex);
          let newCorrect = q.correctAnswerIndex;
          if (q.correctAnswerIndex === optIndex) {
            newCorrect = Math.max(0, optIndex - 1);
          } else if (q.correctAnswerIndex > optIndex) {
            newCorrect = q.correctAnswerIndex - 1;
          }
          if (newCorrect >= updatedOptions.length) {
            newCorrect = Math.max(0, updatedOptions.length - 1);
          }
          return {
            ...q,
            options: updatedOptions,
            correctAnswerIndex: newCorrect
          };
        }
        return q;
      })
    );
  };

  const handleUpdateQuestionManual = (id: string, field: string, value: any) => {
    setIsQuizValidated(false);
    setNewQuizQuestions((prev) =>
      prev.map((q) => {
        if (q.id === id) {
          if (field === "options") {
            return { ...q, options: value };
          } else {
            return { ...q, [field]: value };
          }
        }
        return q;
      })
    );
  };

  const handleExtractQuestions = async () => {
    if (!aiPasteText.trim() && !aiFileBase64) {
      setAiErrorMsg("Veuillez coller du texte ou sélectionner un fichier PDF/TXT à extraire.");
      return;
    }

    setIsAiGenerating(true);
    setAiErrorMsg(null);
    setAiSuccessMsg(null);

    try {
      const res = await fetch("/api/quizzes/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: aiPasteText || undefined,
          fileBase64: aiFileBase64 || undefined,
          fileType: aiFileType || undefined
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Une erreur s'est produite lors de l'extraction.");
      }

      const data = await res.json();
      if (data.questions && data.questions.length > 0) {
        const mapped = data.questions.map((q: any, idx: number) => ({
          id: `q_ai_${idx}_${Math.random().toString(36).substring(2, 5)}`,
          questionText: q.questionText || "Question sans titre",
          options: q.options && q.options.length === 4 ? q.options : ["Option A", "Option B", "Option C", "Option D"],
          correctAnswerIndex: typeof q.correctAnswerIndex === "number" ? q.correctAnswerIndex : 0,
          explanation: q.explanation || ""
        }));
        setIsQuizValidated(false);
        setNewQuizQuestions(mapped);
        setAiSuccessMsg(`L'intelligence artificielle a extrait ${mapped.length} questions avec succès ! Vous pouvez les réviser, les modifier ou en ajouter ci-dessous.`);
        setAiPasteText("");
        setAiSelectedFile(null);
        setAiFileBase64(null);
        setAiFileType(null);
      } else {
        setAiErrorMsg("Aucune question n'a pu être extraite. Veuillez vérifier le contenu fourni.");
      }
    } catch (err: any) {
      console.error(err);
      setAiErrorMsg(err.message || "Erreur de connexion avec le service d'IA.");
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleValidateQuiz = () => {
    // 1. Check title
    if (!newQuizTitle.trim()) {
      showFeedback("Le titre du quiz est requis.", "error");
      setIsQuizValidated(false);
      return false;
    }

    // 2. Check target audience
    if (!newQuizGrade || !newQuizGrade.trim()) {
      showFeedback("Le niveau scolaire cible (Audience) est requis.", "error");
      setIsQuizValidated(false);
      return false;
    }
    if (!newQuizSection || !newQuizSection.trim()) {
      showFeedback("La filière cible (Audience) est requise.", "error");
      setIsQuizValidated(false);
      return false;
    }

    // 3. Check score
    if (!newQuizScore || isNaN(newQuizScore) || newQuizScore <= 0) {
      showFeedback("Le barème / score maximum doit être un nombre supérieur à 0.", "error");
      setIsQuizValidated(false);
      return false;
    }

    // 4. Check questions and answers
    if (!newQuizQuestions || newQuizQuestions.length === 0) {
      showFeedback("Le quiz doit contenir au moins une question.", "error");
      setIsQuizValidated(false);
      return false;
    }

    for (let i = 0; i < newQuizQuestions.length; i++) {
      const q = newQuizQuestions[i];
      const qNum = i + 1;
      const qType = q.questionType || "qcm";

      // Check question text
      if (!q.questionText || !q.questionText.trim()) {
        showFeedback(`L'énoncé de la Question ${qNum} est vide.`, "error");
        setIsQuizValidated(false);
        return false;
      }

      if (qType === "qcm") {
        if (!q.options || q.options.length < 2) {
          showFeedback(`La Question ${qNum} (QCM) doit comporter au moins 2 options de réponse.`, "error");
          setIsQuizValidated(false);
          return false;
        }

        for (let j = 0; j < q.options.length; j++) {
          if (!q.options[j] || !q.options[j].trim()) {
            const letter = String.fromCharCode(65 + j);
            showFeedback(`L'option ${letter} de la Question ${qNum} est vide.`, "error");
            setIsQuizValidated(false);
            return false;
          }
        }

        if (q.correctAnswerIndex === undefined || q.correctAnswerIndex < 0 || q.correctAnswerIndex >= q.options.length || isNaN(q.correctAnswerIndex)) {
          showFeedback(`Veuillez sélectionner une option de bonne réponse valide pour la Question ${qNum}.`, "error");
          setIsQuizValidated(false);
          return false;
        }
      } else if (qType === "true_false") {
        if (q.correctAnswerIndex !== 0 && q.correctAnswerIndex !== 1) {
          showFeedback(`Veuillez indiquer si la réponse à la Question ${qNum} est Vrai ou Faux.`, "error");
          setIsQuizValidated(false);
          return false;
        }
      } else if (qType === "fill_blank") {
        const gaps = q.correctAnswers || [];
        if (gaps.length === 0 || gaps.every(g => !g || !g.trim())) {
          showFeedback(`Veuillez indiquer au moins une réponse attendue pour la Question ${qNum} (Texte à trous).`, "error");
          setIsQuizValidated(false);
          return false;
        }
      } else if (qType === "matching") {
        const pairs = q.pairs || [];
        if (pairs.length < 2) {
          showFeedback(`La Question ${qNum} (Association) doit comporter au moins 2 paires.`, "error");
          setIsQuizValidated(false);
          return false;
        }
        for (let pIdx = 0; pIdx < pairs.length; pIdx++) {
          if (!pairs[pIdx].left.trim() || !pairs[pIdx].right.trim()) {
            showFeedback(`La Paire ${pIdx + 1} de la Question ${qNum} contient un champ vide.`, "error");
            setIsQuizValidated(false);
            return false;
          }
        }
      }
    }

    // If successful
    setIsQuizValidated(true);
    showFeedback("Validation réussie ! Toutes les questions, réponses, barème et publics cibles sont valides. Vous pouvez maintenant publier le quiz.", "success");
    return true;
  };

  const handlePublishCustomQuiz = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newQuizTitle.trim()) {
      showFeedback("Le titre du quiz est requis.", "error");
      return;
    }

    if (!newQuizGrade || !newQuizGrade.trim()) {
      showFeedback("Le niveau scolaire cible (Audience) est requis.", "error");
      return;
    }
    if (!newQuizSection || !newQuizSection.trim()) {
      showFeedback("La filière cible (Audience) est requise.", "error");
      return;
    }

    if (!newQuizScore || isNaN(newQuizScore) || newQuizScore <= 0) {
      showFeedback("Le barème / score maximum doit être un nombre supérieur à 0.", "error");
      return;
    }

    if (!newQuizQuestions || newQuizQuestions.length === 0) {
      showFeedback("Le quiz doit contenir au moins une question.", "error");
      return;
    }

    for (let i = 0; i < newQuizQuestions.length; i++) {
      const q = newQuizQuestions[i];
      const qNum = i + 1;
      const qType = q.questionType || "qcm";

      if (!q.questionText || !q.questionText.trim()) {
        showFeedback(`L'énoncé de la Question ${qNum} est vide.`, "error");
        return;
      }

      if (qType === "qcm") {
        if (!q.options || q.options.length < 2) {
          showFeedback(`La Question ${qNum} (QCM) doit comporter au moins 2 options de réponse.`, "error");
          return;
        }

        for (let j = 0; j < q.options.length; j++) {
          if (!q.options[j] || !q.options[j].trim()) {
            const letter = String.fromCharCode(65 + j);
            showFeedback(`L'option ${letter} de la Question ${qNum} est vide.`, "error");
            return;
          }
        }

        if (q.correctAnswerIndex === undefined || q.correctAnswerIndex < 0 || q.correctAnswerIndex >= q.options.length || isNaN(q.correctAnswerIndex)) {
          showFeedback(`Veuillez sélectionner une option de bonne réponse valide pour la Question ${qNum}.`, "error");
          return;
        }
      } else if (qType === "true_false") {
        if (q.correctAnswerIndex !== 0 && q.correctAnswerIndex !== 1) {
          showFeedback(`Veuillez indiquer si la réponse à la Question ${qNum} est Vrai ou Faux.`, "error");
          return;
        }
      } else if (qType === "fill_blank") {
        const gaps = q.correctAnswers || [];
        if (gaps.length === 0 || gaps.every(g => !g || !g.trim())) {
          showFeedback(`Veuillez indiquer au moins une réponse attendue pour la Question ${qNum} (Texte à trous).`, "error");
          return;
        }
      } else if (qType === "matching") {
        const pairs = q.pairs || [];
        if (pairs.length < 2) {
          showFeedback(`La Question ${qNum} (Association) doit comporter au moins 2 paires.`, "error");
          return;
        }
        for (let pIdx = 0; pIdx < pairs.length; pIdx++) {
          if (!pairs[pIdx].left.trim() || !pairs[pIdx].right.trim()) {
            showFeedback(`La Paire ${pIdx + 1} de la Question ${qNum} contient un champ vide.`, "error");
            return;
          }
        }
      }
    }

    try {
      const isPrem = !newQuizAllowedTiers.some(t => String(t).toLowerCase() === 'freemium');

      const targetAudienceGradeLevels = (newQuizGrade === "Tous" || newQuizGrade === "Tous les niveaux" || newQuizGrade === "ALL")
        ? ["Tous les niveaux"]
        : newQuizGrade.split(",").map(s => s.trim()).filter(Boolean);

      const targetAudienceStreams = (newQuizSection === "Tous" || newQuizSection === "Toutes les filières" || newQuizSection === "Toutes les sections" || newQuizSection === "ALL")
        ? ["Toutes les sections"]
        : newQuizSection.split(",").map(s => s.trim()).filter(Boolean);

      const targetAudienceObj: TargetAudience = {
        gradeLevels: targetAudienceGradeLevels.length > 0 ? targetAudienceGradeLevels as any : ["Tous les niveaux"],
        streams: targetAudienceStreams.length > 0 ? targetAudienceStreams as any : ["Toutes les sections"],
        userCategories: newQuizAllowedTiers.length > 0 ? newQuizAllowedTiers as any : ["FREEMIUM", "ESSENTIEL", "LIVE+", "REVISION+", "INTEGRAL"]
      };

      const payload = {
        title: newQuizTitle,
        chapterTitle: newQuizChapter,
        chapter: newQuizChapter,
        target: targetAudienceObj,
        type: "qcm" as const,
        grade: newQuizGrade,
        section: newQuizSection,
        difficulty: newQuizDifficulty,
        creatorName: currentUser.fullName,
        isPremium: isPrem,
        allowedBadges: newQuizAllowedTiers,
        allowedTiers: newQuizAllowedTiers,
        targetTiers: newQuizAllowedTiers,
        score: newQuizScore,
        trimestre: newQuizTrimester,
        questions: newQuizQuestions.map(q => {
          const qType = q.questionType || "qcm";
          let finalOpts = q.options || ["", ""];
          let finalCorrectIndex = q.correctAnswerIndex ?? 0;

          if (qType === "true_false") {
            finalOpts = ["Vrai", "Faux"];
          } else if (qType === "fill_blank") {
            finalOpts = q.correctAnswers && q.correctAnswers.length > 0 ? q.correctAnswers : ["Texte à trous"];
            finalCorrectIndex = 0;
          } else if (qType === "matching") {
            finalOpts = (q.pairs || []).map(p => `${p.left} -> ${p.right}`);
            finalCorrectIndex = 0;
          } else if (qType === "short_answer") {
            finalOpts = [q.sampleAnswer || "Corrigé type non précisé"];
            finalCorrectIndex = 0;
          }

          return {
            questionText: q.questionText,
            questionType: qType,
            options: finalOpts,
            correctAnswerIndex: finalCorrectIndex,
            explanation: q.explanation || "",
            pairs: q.pairs || [],
            correctAnswers: q.correctAnswers || [],
            sampleAnswer: q.sampleAnswer || ""
          };
        })
      };

      let res;
      if (editingQuiz && editingQuiz.id) {
        res = await fetch(`/api/quizzes/${editingQuiz.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetch("/api/quizzes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      }

      if (!res.ok) {
        throw new Error("Échec de l'enregistrement du quiz.");
      }

      showFeedback(editingQuiz ? "Quiz mis à jour avec succès !" : "Quiz publié avec succès !", "success");
      
      setEditingQuiz(null);
      setNewQuizTitle("");
      setNewQuizChapter("");
      setNewQuizScore(20);
      setIsQuizValidated(false);
      setNewQuizQuestions([
        {
          id: "q_1",
          questionType: "qcm",
          questionText: "",
          options: ["", ""],
          correctAnswerIndex: 0,
          explanation: ""
        }
      ]);
      
      refreshData();
    } catch (err) {
      console.error(err);
      showFeedback("Erreur de publication du quiz.", "error");
    }
  };

  // --- ACTIONS FOR QUIZZES HISTORY & EDITING ---

  const handleDeleteQuizFromHistory = (quizId: string) => {
    askConfirmation(
      "Supprimer un quiz",
      "Voulez-vous supprimer définitivement ce quiz interactif de la plateforme ?",
      () => {
        fetch(`/api/quizzes/${quizId}`, {
          method: "DELETE"
        })
          .then((res) => res.json())
          .then(() => {
            showFeedback("Le quiz a été supprimé avec succès.");
            refreshData();
          })
          .catch((err) => console.error(err));
      }
    );
  };

  const handleStartEditQuiz = (quiz: any) => {
    setEditingQuiz(quiz);
    setNewQuizTitle(quiz.title || "");
    setNewQuizChapter(quiz.chapterTitle || quiz.chapter || "");
    setNewQuizGrade(quiz.grade || "4ème");
    setNewQuizSection(quiz.section || "Sciences de l'Informatique");
    setNewQuizDifficulty(quiz.difficulty || "Intermediaire");
    const incomingBadges = (Array.isArray(quiz.allowedBadges) && quiz.allowedBadges.length > 0
      ? quiz.allowedBadges
      : Array.isArray(quiz.allowedTiers) && quiz.allowedTiers.length > 0
      ? quiz.allowedTiers
      : [quiz.requiredBadge || (quiz.isPremium ? 'ESSENTIEL' : 'FREEMIUM')])
      .map((b: any) => {
        const str = String(b || '').trim();
        return LEGACY_MAPPING[str] || LEGACY_MAPPING[str.toUpperCase()] || str.toUpperCase() || 'FREEMIUM';
      });

    const cleanTiers = Array.from(new Set(incomingBadges)) as StudentTier[];
    setNewQuizAllowedTiers(cleanTiers);
    setEditingQuizAllowedTiers(cleanTiers);
    setEditingQuizScore(quiz.score ?? 20);
    setEditingQuizTrimester(quiz.trimestre || "1er trimestre");
    setEditingQuizQuestions(quiz.questions ? [...quiz.questions] : []);

    if (Array.isArray(quiz.questions) && quiz.questions.length > 0) {
      setNewQuizQuestions(quiz.questions.map((q: any, idx: number) => ({
        id: q.id || `q_${idx + 1}`,
        questionType: q.questionType || (q.options?.length === 2 && q.options[0] === "Vrai" && q.options[1] === "Faux" ? "true_false" : "qcm"),
        questionText: q.questionText || "",
        options: q.options ? [...q.options] : ["", ""],
        correctAnswerIndex: q.correctAnswerIndex ?? 0,
        explanation: q.explanation || "",
        pairs: q.pairs || [],
        correctAnswers: q.correctAnswers || [],
        sampleAnswer: q.sampleAnswer || ""
      })));
    } else {
      setNewQuizQuestions([]);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
    showFeedback(`Quiz "${quiz.title}" chargé pour modification.`);
  };

  const handleOpenQuizPreview = (quiz: any) => {
    setNewQuizTitle(quiz.title || "Quiz interactif sans titre");
    setNewQuizGrade(quiz.grade || "4ème");
    setNewQuizSection(quiz.section || "Sciences de l'Informatique");
    setNewQuizDifficulty(quiz.difficulty || "Intermediaire");
    setNewQuizScore(quiz.score ?? 20);
    if (Array.isArray(quiz.questions) && quiz.questions.length > 0) {
      setNewQuizQuestions(quiz.questions.map((q: any, idx: number) => ({
        id: q.id || `q_${idx + 1}`,
        questionType: q.questionType || (q.options?.length === 2 && q.options[0] === "Vrai" && q.options[1] === "Faux" ? "true_false" : "qcm"),
        questionText: q.questionText || "",
        options: q.options ? [...q.options] : ["", ""],
        correctAnswerIndex: q.correctAnswerIndex ?? 0,
        explanation: q.explanation || "",
        pairs: q.pairs || [],
        correctAnswers: q.correctAnswers || [],
        sampleAnswer: q.sampleAnswer || ""
      })));
    } else {
      setNewQuizQuestions([]);
    }
    setPreviewSelectedAnswers({});
    setPreviewSubmitted(false);
    setPreviewScore(0);
    setIsPreviewQuizActive(true);
    window.location.hash = "#/admin/quiz/preview";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveEditedQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuiz) return;

    if (!editingQuizTitle.trim()) {
      showFeedback("Veuillez entrer un titre pour le quiz.", "error");
      return;
    }

    const invalidQuestion = editingQuizQuestions.find(q => !q.questionText?.trim() || !q.options || q.options.length < 2 || q.options.some((opt: any) => !opt.trim()));
    if (invalidQuestion) {
      showFeedback("Chaque question doit avoir un énoncé et au moins 2 options valides renseignées.", "error");
      return;
    }

    const isPrem = !editingQuizAllowedTiers.includes('FREEMIUM');

    fetch(`/api/quizzes/${editingQuiz.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editingQuizTitle,
        grade: editingQuizGrade,
        section: editingQuizSection,
        difficulty: editingQuizDifficulty,
        isPremium: isPrem,
        allowedBadges: editingQuizAllowedTiers,
        allowedTiers: editingQuizAllowedTiers,
        targetTiers: editingQuizAllowedTiers,
        score: editingQuizScore,
        trimestre: editingQuizTrimester,
        questions: editingQuizQuestions
      })
    })
      .then(res => {
        if (!res.ok) throw new Error("Erreur");
        return res.json();
      })
      .then(() => {
        showFeedback("Le quiz a été mis à jour avec succès !");
        setEditingQuiz(null);
        refreshData();
      })
      .catch(() => {
        showFeedback("Erreur lors de la mise à jour du quiz.", "error");
      });
  };

  // --- ACTIONS FOR QUIZ TIPS ---

  const handleAddTipSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTipText.trim()) return;

    fetch("/api/quizzes/tips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: newTipText })
    })
      .then(res => res.json())
      .then(() => {
        showFeedback("L'astuce de révision a été ajoutée !");
        setNewTipText("");
        refreshData();
      })
      .catch(err => console.error(err));
  };

  const handleSaveTipEdit = (id: string) => {
    if (!editingTipText.trim()) return;

    fetch(`/api/quizzes/tips/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: editingTipText })
    })
      .then(res => res.json())
      .then(() => {
        showFeedback("L'astuce a été mise à jour !");
        setEditingTipId(null);
        setEditingTipText("");
        refreshData();
      })
      .catch(err => console.error(err));
  };

  const handleDeleteTip = (id: string) => {
    askConfirmation(
      "Supprimer l'astuce",
      "Voulez-vous supprimer cette astuce de révision ?",
      () => {
        fetch(`/api/quizzes/tips/${id}`, {
          method: "DELETE"
        })
          .then(res => res.json())
          .then(() => {
            showFeedback("Astuce supprimée.");
            refreshData();
          })
          .catch(err => console.error(err));
      }
    );
  };

  // --- ACTIONS FOR COURSES & MATERIALS ---

  const handleEditCourse = (courseItem: CourseItem) => {
    try {
      localStorage.setItem("zed_editing_doc", JSON.stringify(courseItem));
      localStorage.setItem("zed_editing_doc_id", String(courseItem.id));
    } catch (e) {}
    setEditingCourse(courseItem);
    setIsExistingFileRemoved(false);

    // Resolve target tiers
    const rawTiers =
      (Array.isArray(courseItem.targetTiers) && courseItem.targetTiers.length > 0 && courseItem.targetTiers) ||
      (Array.isArray(courseItem.allowedTiers) && courseItem.allowedTiers.length > 0 && courseItem.allowedTiers) ||
      (Array.isArray((courseItem as any).accessTiers) && (courseItem as any).accessTiers.length > 0 && (courseItem as any).accessTiers) ||
      (Array.isArray((courseItem as any).tiers) && (courseItem as any).tiers.length > 0 && (courseItem as any).tiers) ||
      (Array.isArray(courseItem.target?.userCategories) && courseItem.target!.userCategories.length > 0 && courseItem.target!.userCategories) ||
      (Array.isArray(courseItem.targetAudience) && courseItem.targetAudience.length > 0 && courseItem.targetAudience) ||
      (courseItem.isPremium === false ? ["FREEMIUM"] : ["FREEMIUM", "ESSENTIEL"]);

    const resolvedTiers = Array.from(
      new Set(rawTiers.map((t: string) => normalizePackName(t) as StudentTier))
    ) as StudentTier[];

    const resolvedAudience = resolvedTiers.map((t) => STUDENT_TIERS[t]?.label || t);

    // Resolve grades (niveaux)
    const resolvedGrades: string[] =
      Array.isArray(courseItem.target?.gradeLevels) && courseItem.target!.gradeLevels.length > 0
        ? courseItem.target!.gradeLevels
        : Array.isArray((courseItem as any).grades) && (courseItem as any).grades.length > 0
        ? (courseItem as any).grades
        : Array.isArray((courseItem as any).levels) && (courseItem as any).levels.length > 0
        ? (courseItem as any).levels
        : courseItem.grade
        ? String(courseItem.grade)
            .split(",")
            .map((g) => g.trim())
            .filter(Boolean)
        : ["Tous les niveaux"];

    // Resolve sections (filières)
    const resolvedSections: string[] =
      Array.isArray(courseItem.target?.streams) && courseItem.target!.streams.length > 0
        ? courseItem.target!.streams
        : Array.isArray((courseItem as any).sections) && (courseItem as any).sections.length > 0
        ? (courseItem as any).sections
        : courseItem.section
        ? String(courseItem.section)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : ["Toutes les filières"];

    // Resolve chapter / module
    const resolvedModule =
      courseItem.module ||
      (courseItem as any).chapterTitle ||
      (courseItem as any).chapter ||
      "Algorithmes Avancés";
    if (resolvedModule) {
      setDynamicModules((prev) => Array.from(new Set([resolvedModule, ...prev])));
    }

    // Resolve category / contentType
    const rawCat = String(courseItem.contentType || (courseItem as any).category || "course").toLowerCase();
    let resolvedContentType: "course" | "exercise" | "exercise_corrected" | "revision" | "quiz" = "course";
    if (rawCat === "exercise_corrected" || rawCat.includes("correction")) {
      resolvedContentType = "exercise_corrected";
    } else if (rawCat === "exercise" || rawCat.includes("devoir") || rawCat.includes("exercice")) {
      resolvedContentType = "exercise";
    } else if (rawCat === "revision" || rawCat.includes("révision") || rawCat.includes("revision")) {
      resolvedContentType = "revision";
    } else if (rawCat === "quiz" || rawCat.includes("quiz")) {
      resolvedContentType = "quiz";
    } else {
      resolvedContentType = "course";
    }

    // Resolve trimestre / submenu
    const rawTrim = String(
      courseItem.trimestre || (courseItem as any).trimester || (courseItem as any).submenu || "1ere trimestre"
    ).toLowerCase();
    const validSubMenus = getSubMenuOptionsForType(resolvedContentType);
    let resolvedTrimestre = validSubMenus[0]?.value || "1ere trimestre";
    if (resolvedContentType === "revision") {
      resolvedTrimestre = rawTrim.includes("correc") ? "correction" : "enonce";
    } else if (rawTrim.includes("2")) {
      resolvedTrimestre = "2eme trimestre";
    } else if (rawTrim.includes("3")) {
      resolvedTrimestre = "3eme trimestre";
    } else if (rawTrim.includes("rev") || rawTrim.includes("live")) {
      resolvedTrimestre = validSubMenus.some((o) => o.value === "revision") ? "revision" : "1ere trimestre";
    } else {
      resolvedTrimestre = "1ere trimestre";
    }

    // Resolve file format & attached file metadata
    const rawFormat = String(
      courseItem.fileType ||
        (courseItem as any).fileFormat ||
        (courseItem.videoUrl &&
        (courseItem.videoUrl.includes("youtube.com") || courseItem.videoUrl.includes("youtu.be"))
          ? "mp4"
          : "pdf")
    ).toLowerCase();
    const detectedFileType = rawFormat === "jpeg" ? "jpg" : rawFormat;

    const rawExistingUrl =
      (courseItem as any).fileUrl ||
      courseItem.videoUrl ||
      (courseItem as any).supportUrl ||
      "";
    const existingUrl = rawExistingUrl.startsWith("blob:") ? "" : rawExistingUrl;
    const existingData = (courseItem as any).fileData || (courseItem as any).imageUrl || "";
    const existingAttachmentName =
      courseItem.attachmentName ||
      (courseItem as any).fileName ||
      (existingUrl && !existingUrl.startsWith("data:") && !existingUrl.startsWith("blob:")
        ? existingUrl.split("/").pop()
        : "") ||
      (existingUrl || existingData ? `${courseItem.title || "document"}.${detectedFileType}` : "");

    setNewMaterial({
      title: courseItem.title || "",
      duration: courseItem.duration || "45 min",
      grade: resolvedGrades.join(", ") || "Tous les niveaux",
      grades: resolvedGrades,
      section: resolvedSections.join(", ") || "Toutes les filières",
      sections: resolvedSections,
      module: resolvedModule,
      isPremium: !resolvedTiers.includes("FREEMIUM"),
      targetTiers: resolvedTiers,
      targetAudience: resolvedAudience,
      fileType: detectedFileType,
      contentType: resolvedContentType,
      videoUrl: courseItem.videoUrl || existingUrl || "",
      fileUrl: existingUrl,
      attachmentName: existingAttachmentName || "",
      textContent: courseItem.textContent || "",
      solutionCode: courseItem.solutionCode || "",
      trimestre: resolvedTrimestre,
      fileData: existingData
    });
    setSelectedFile(null);
    handleSubTabClick("courses-upload");
    window.location.hash = "#/admin/nouveau-doc";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveEditedDocModal = (updatedDoc: any) => {
    const updatedTiers = (Array.isArray(updatedDoc.allowedTiers) && updatedDoc.allowedTiers.length > 0)
      ? updatedDoc.allowedTiers
      : ['FREEMIUM'];

    const normalizedEdit = normalizeUploadedDocumentMetadata({
      ...updatedDoc,
      allowedTiers: updatedTiers,
      accessTiers: updatedTiers,
      tiers: updatedTiers,
      targetTiers: updatedTiers,
      badges: updatedTiers
    });

    saveDocument(normalizedEdit, true);

    setCourses((prevCourses) =>
      prevCourses.map((d) =>
        (String(d.id) === String(updatedDoc.id) || String((d as any)._id) === String(updatedDoc.id))
          ? {
              ...d,
              ...normalizedEdit,
              title: updatedDoc.title || d.title,
              category: updatedDoc.category || d.category,
              allowedTiers: updatedTiers,
              accessTiers: updatedTiers,
              tiers: updatedTiers,
              targetTiers: updatedTiers,
              target: {
                ...(d.target || {}),
                userCategories: updatedTiers
              }
            }
          : d
      )
    );

    showFeedback("Document modifié avec succès !", "success");
    setEditingDocModalItem(null);
  };

  // Sync with sessionStorage / localStorage edit_course_data if triggered from GestionDocs (#/admin/gestion-docs)
  useEffect(() => {
    try {
      const editRaw = sessionStorage.getItem("edit_course_data") || localStorage.getItem("zed_editing_doc");
      const editId = localStorage.getItem("zed_editing_doc_id");
      if ((editRaw || editId) && (activeSubTab === "courses-upload" || window.location.hash.includes("nouveau-doc"))) {
        let courseObj = editRaw ? JSON.parse(editRaw) : null;
        if (editId) {
          const allKnown = [...courses, ...(getStoredDocuments() as any[])];
          const foundInStore = allKnown.find((d: any) => d && String(d.id) === String(editId));
          if (foundInStore) {
            courseObj = { ...foundInStore, ...(courseObj || {}) };
          }
        }
        sessionStorage.removeItem("edit_course_data");
        if (courseObj) {
          handleEditCourse(courseObj);
        }
      } else if (!editRaw && !editId && (activeSubTab === "courses-upload" || window.location.hash.includes("nouveau-doc"))) {
        setEditingCourse(null);
        setIsExistingFileRemoved(false);
        localStorage.removeItem("zed_editing_doc");
        localStorage.removeItem("zed_editing_doc_id");
        setNewMaterial({
          title: "",
          duration: "45 min",
          grade: "Tous",
          grades: ["Tous les niveaux"],
          section: "Tous",
          sections: ["Toutes les filières"],
          module: "Algorithmes Avancés",
          isPremium: false,
          targetTiers: ["FREEMIUM"],
          targetAudience: [],
          fileType: "pdf",
          contentType: "course",
          videoUrl: "",
          fileUrl: "",
          attachmentName: "",
          textContent: "",
          solutionCode: "",
          trimestre: "1ere trimestre",
          fileData: ""
        });
        setSelectedFile(null);
      }
    } catch (err) {
      console.error("Error reading edit_course_data:", err);
    }
  }, [activeSubTab]);

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMaterial.title) {
      showFeedback("Titre manquant", "error");
      return;
    }
    const uploadedTitle = newMaterial.title.trim();
    const isPrem = !newMaterial.targetTiers.includes('FREEMIUM');
    const checkedAudience = (newMaterial.targetAudience && newMaterial.targetAudience.length > 0)
      ? newMaterial.targetAudience
      : newMaterial.targetTiers.map(t => STUDENT_TIERS[t]?.label || t);

    const docGrades = (newMaterial as any).grades && (newMaterial as any).grades.length > 0
      ? ((newMaterial as any).grades.includes("Tous") || (newMaterial as any).grades.includes("Tous les niveaux") ? ["Tous les niveaux"] : (newMaterial as any).grades)
      : [newMaterial.grade || "Tous les niveaux"];

    const docSections = (newMaterial as any).sections && (newMaterial as any).sections.length > 0
      ? ((newMaterial as any).sections.includes("Tous") || (newMaterial as any).sections.includes("Toutes les sections") || (newMaterial as any).sections.includes("Toutes les filières") ? ["Toutes les filières"] : (newMaterial as any).sections)
      : [newMaterial.section || "Toutes les filières"];

    const targetAudienceObj: TargetAudience = {
      gradeLevels: docGrades as any,
      streams: docSections as any,
      userCategories: newMaterial.targetTiers.length > 0 ? newMaterial.targetTiers as any : ["FREEMIUM", "ESSENTIEL", "LIVE+", "REVISION+", "INTEGRAL"]
    };

    const nowIso = new Date().toISOString();
    const docUniqueId = editingCourse?.id || String(Date.now());
    const hasClearedFile = isExistingFileRemoved && !selectedFile && !newMaterial.videoUrl && !newMaterial.fileData;

    if (!hasClearedFile && selectedFile && selectedFile.size === 0) {
      const emptyMsg = "Erreur : Le fichier sélectionné est vide ou illisible (problème de lecture du disque externe). Veuillez réessayer.";
      try { alert(emptyMsg); } catch (_) {}
      showFeedback(emptyMsg, "error");
      setSelectedFile(null);
      return;
    }

    // Ensure binary file is completely read as base64 DataURL before sending to backend (never send transient blob: URLs)
    let resolvedFileData = hasClearedFile ? "" : (newMaterial.fileData || "");
    if (!hasClearedFile && selectedFile && (!resolvedFileData || !resolvedFileData.startsWith("data:"))) {
      const ext = selectedFile.name.split(".").pop()?.toLowerCase() || "";
      if (ext !== "py" && ext !== "txt") {
        try {
          resolvedFileData = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (ev) => resolve((ev.target?.result as string) || "");
            reader.onerror = () => reject(new Error("Erreur : Le fichier sélectionné est vide ou illisible (problème de lecture du disque externe). Veuillez réessayer."));
            reader.readAsDataURL(selectedFile);
          });
          const base64Part = resolvedFileData.includes(";base64,") ? resolvedFileData.split(";base64,").pop() || "" : resolvedFileData;
          if (!resolvedFileData || !base64Part.trim()) {
            throw new Error("Erreur : Le fichier sélectionné est vide ou illisible (problème de lecture du disque externe). Veuillez réessayer.");
          }
        } catch (readErr: any) {
          showFeedback(readErr?.message || "Erreur lors de la lecture du fichier.", "error");
          return;
        }
      }
    }

    const rawCandidateUrl = (hasClearedFile || selectedFile)
      ? ""
      : (newMaterial.videoUrl || newMaterial.fileUrl || (editingCourse as any)?.fileUrl || (editingCourse as any)?.videoUrl || "");
    const resolvedInputFileUrl = rawCandidateUrl.startsWith("blob:") ? "" : rawCandidateUrl;

    const resolvedChapter = newSectionInput.trim() || newMaterial.module || "Fichiers";
    if (resolvedChapter) {
      saveGlobalCustomChapter(resolvedChapter);
      setDynamicModules((prev) => Array.from(new Set([...prev, resolvedChapter])));
      if (newSectionInput.trim()) {
        setNewSectionInput("");
      }
    }

    const baseNormalizedPayload = normalizeUploadedDocumentMetadata({
      ...newMaterial,
      id: docUniqueId,
      createdAt: editingCourse?.createdAt || nowIso,
      title: uploadedTitle,
      chapter: resolvedChapter,
      chapterTitle: resolvedChapter,
      module: resolvedChapter,
      category: newMaterial.contentType,
      submenu: newMaterial.trimestre,
      levels: docGrades,
      filiere: docSections.join(", "),
      badges: newMaterial.targetTiers,
      fileFormat: newMaterial.fileType,
      fileUrl: resolvedInputFileUrl,
      videoUrl: resolvedInputFileUrl,
      blobUrl: "",
      fileData: resolvedFileData,
      attachmentName: hasClearedFile
        ? ""
        : sanitizeDocumentFileName(newMaterial.attachmentName || selectedFile?.name || uploadedTitle, newMaterial.fileType || "pdf"),
      target: targetAudienceObj,
      grade: docGrades.join(", "),
      section: docSections.join(", "),
      isPremium: isPrem,
      targetAudience: checkedAudience,
      allowedBadges: newMaterial.targetTiers,
      allowedTiers: newMaterial.targetTiers,
      targetTiers: newMaterial.targetTiers
    });

    const payload = hasClearedFile
      ? {
          ...baseNormalizedPayload,
          fileUrl: "",
          videoUrl: "",
          supportUrl: "",
          fileData: "",
          blobUrl: "",
          attachmentName: "",
          fileName: ""
        }
      : baseNormalizedPayload;

    const buildMultipartFormData = (docPayload: any) => {
      const formData = new FormData();
      if (!hasClearedFile && selectedFile) {
        formData.append("file", selectedFile);
        formData.append("hasFile", "true");
      }
      formData.append("id", String(docPayload.id || docUniqueId));
      formData.append("title", uploadedTitle);
      formData.append("duration", docPayload.duration || "45 min");
      formData.append("chapter", resolvedChapter);
      formData.append("chapterTitle", resolvedChapter);
      formData.append("module", resolvedChapter);
      formData.append("category", newMaterial.contentType);
      formData.append("contentType", newMaterial.contentType);
      formData.append("trimestre", newMaterial.trimestre);
      formData.append("trimester", newMaterial.trimestre);
      formData.append("submenu", newMaterial.trimestre);
      formData.append("fileFormat", newMaterial.fileType);
      formData.append("fileType", newMaterial.fileType);
      formData.append("fileUrl", hasClearedFile ? "" : resolvedInputFileUrl);
      formData.append("videoUrl", hasClearedFile ? "" : resolvedInputFileUrl);
      formData.append("attachmentName", docPayload.attachmentName || "");
      formData.append("textContent", newMaterial.textContent || "");
      formData.append("solutionCode", newMaterial.solutionCode || "");
      formData.append("target", JSON.stringify(targetAudienceObj));
      formData.append("levels", JSON.stringify(docGrades));
      formData.append("grade", docGrades.join(", "));
      formData.append("section", docSections.join(", "));
      formData.append("filiere", docSections.join(", "));
      formData.append("isPremium", String(isPrem));
      formData.append("targetAudience", JSON.stringify(checkedAudience));
      formData.append("allowedBadges", JSON.stringify(newMaterial.targetTiers));
      formData.append("allowedTiers", JSON.stringify(newMaterial.targetTiers));
      formData.append("targetTiers", JSON.stringify(newMaterial.targetTiers));
      // Omit large base64 fileData from the payload JSON when sending binary FormData
      const lightMetadataPayload = !hasClearedFile && selectedFile ? { ...docPayload, fileData: "" } : docPayload;
      formData.append("payload", JSON.stringify(lightMetadataPayload));
      return formData;
    };

    if (editingCourse) {
      try {
        const editEndpoint = `/api/admin/documents/${editingCourse.id}`;
        let res: Response;
        try {
          res = await fetch(editEndpoint, {
            method: "PUT",
            body: buildMultipartFormData(payload)
          });
        } catch (multipartErr) {
          console.warn("[AdminConsole Edit Document] Repli sur secours JSON :", multipartErr);
          res = await fetch(editEndpoint, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
        }

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          console.error("[AdminConsole Edit Document] Rejet serveur :", res.status, errBody);
          throw new Error(errBody.error || errBody.message || `Erreur serveur (${res.status}) lors de la modification.`);
        }

        const data = await res.json();
        const rawUpdated = data?.document || data?.course || data;
        const serverFileUrl = rawUpdated?.fileUrl || rawUpdated?.videoUrl || "";
        const updatedDoc = hasClearedFile
          ? {
              ...payload,
              ...rawUpdated,
              fileUrl: "",
              videoUrl: "",
              supportUrl: "",
              fileData: "",
              blobUrl: "",
              attachmentName: "",
              fileName: ""
            }
          : {
              ...payload,
              ...rawUpdated,
              fileUrl: serverFileUrl || resolvedInputFileUrl,
              videoUrl: serverFileUrl || resolvedInputFileUrl,
              supportUrl: serverFileUrl || resolvedInputFileUrl,
              fileData: "",
              blobUrl: ""
            };

        saveDocument(updatedDoc, true);
        saveGlobalDocument(updatedDoc);
        setCourses((prevCourses) =>
          prevCourses.map((c) => (String(c.id) === String(editingCourse.id) ? { ...c, ...updatedDoc } : c))
        );
        try {
          localStorage.removeItem("zed_editing_doc");
          localStorage.removeItem("zed_editing_doc_id");
          sessionStorage.removeItem("edit_course_data");
        } catch (e) {}
        showFeedback("Document mis à jour avec succès et synchronisé globalement.", "success");
        setEditingCourse(null);
        setIsExistingFileRemoved(false);
        setSelectedFile(null);
        clearStudentSessionCache();
        refreshData();
        try {
          window.dispatchEvent(
            new CustomEvent("zed-document-sync", {
              detail: { action: "UPDATE", document: updatedDoc, id: String(updatedDoc.id) }
            })
          );
          window.dispatchEvent(new Event("zed-documents-updated"));
          window.dispatchEvent(new CustomEvent("admin-document-created", { detail: updatedDoc }));
          window.dispatchEvent(new CustomEvent("document-updated", { detail: updatedDoc }));
          window.dispatchEvent(new CustomEvent("admin-content-updated", { detail: updatedDoc }));
          window.dispatchEvent(new CustomEvent("realtime-event", { detail: { type: "DOCUMENT_UPDATED", payload: updatedDoc, document: updatedDoc } }));
          const bc = new BroadcastChannel("azed_docs_sync");
          bc.postMessage({ type: "DOCUMENT_UPDATED", id: editingCourse.id, doc: updatedDoc, payload: updatedDoc });
          bc.close();
        } catch (e) {}

        // Redirect back to #/admin/gestion-docs after server-validated update
        handleSubTabClick("courses-history");
        window.location.hash = "#/admin/gestion-docs";
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (err: any) {
        console.error("[AdminConsole Edit Document] Erreur critique :", err);
        showFeedback(err?.message || "Erreur serveur : la modification n'a pas pu être enregistrée.", "error");
      }
      return;
    }

    // Strict Server Validation: Do NOT mutate local state or localStorage before receiving 200/201 OK from the server
    try {
      let res: Response;
      try {
        res = await fetch("/api/documents", {
          method: "POST",
          body: buildMultipartFormData(payload)
        });
      } catch (multipartErr) {
        console.warn("[AdminConsole Create Document] Repli sur secours JSON :", multipartErr);
        res = await fetch("/api/documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        console.error("[AdminConsole Create Document] Rejet serveur :", res.status, errBody);
        throw new Error(errBody.error || errBody.message || `Erreur serveur (${res.status}) lors de la publication.`);
      }

      const data = await res.json();
      const rawSaved = data?.document || data?.course || data;
      if (!rawSaved || (!rawSaved.id && !docUniqueId)) {
        throw new Error("Réponse serveur invalide : document non confirmé.");
      }

      const savedId = String(rawSaved.id || docUniqueId);
      const serverFileUrl = rawSaved.fileUrl || rawSaved.videoUrl || resolvedInputFileUrl || "";

      const savedDoc = {
        ...payload,
        ...rawSaved,
        id: savedId,
        createdAt: rawSaved.createdAt || nowIso,
        fileUrl: serverFileUrl,
        videoUrl: serverFileUrl,
        supportUrl: serverFileUrl,
        fileData: "",
        blobUrl: ""
      };

      saveDocument(savedDoc, false);
      saveGlobalDocument(savedDoc);
      setCourses((prev) => [
        savedDoc as any,
        ...prev.filter((c) => String(c.id) !== String(savedDoc.id) && String(c.id) !== String(docUniqueId))
      ]);

      clearStudentSessionCache();
      try {
        window.dispatchEvent(
          new CustomEvent("zed-document-sync", {
            detail: { action: "CREATE", document: savedDoc, id: String(savedDoc.id) }
          })
        );
        window.dispatchEvent(new Event("zed-documents-updated"));
        window.dispatchEvent(new CustomEvent("admin-document-created", { detail: savedDoc }));
        window.dispatchEvent(new CustomEvent("document-updated", { detail: savedDoc }));
        window.dispatchEvent(new CustomEvent("admin-content-updated", { detail: savedDoc }));
        window.dispatchEvent(new CustomEvent("realtime-event", { detail: { type: "DOCUMENT_CREATED", payload: savedDoc, document: savedDoc } }));
        const bc = new BroadcastChannel("azed_docs_sync");
        bc.postMessage({ type: "DOCUMENT_CREATED", id: savedDoc.id, doc: savedDoc, payload: savedDoc });
        bc.close();
      } catch (e) {}
      showFeedback("Document publié et synchronisé globalement avec succès !", "success");

      // Update local title history storage
      if (uploadedTitle) {
        setMaterialTitleHistory((prev) => {
          const updated = [uploadedTitle, ...prev.filter(t => t !== uploadedTitle)].slice(0, 50);
          try {
            localStorage.setItem("admin_material_title_history", JSON.stringify(updated));
          } catch (err) {
            console.error(err);
          }
          return updated;
        });
      }

      setNewMaterial((prev) => ({
        ...prev,
        title: "",
        videoUrl: "",
        fileUrl: "",
        attachmentName: "",
        textContent: "",
        solutionCode: "",
        trimestre: getSubMenuOptionsForType(prev.contentType)[0].value,
        fileData: ""
      }));
      setSelectedFile(null);
      setIsExistingFileRemoved(false);
      refreshData();

      // Automatically redirect to #/admin/gestion-docs after server-validated publication
      handleSubTabClick("courses-history");
      window.location.hash = "#/admin/gestion-docs";
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      console.error("[AdminConsole Create Document] Erreur critique :", err);
      showFeedback(err?.message || "Erreur de téléversement sur le serveur central", "error");
    }
  };

  const handleFileImport = (file: File) => {
    // Vérification si le fichier est vide (0 octet)
    if (!file || file.size === 0) {
      const emptyMsg = "Erreur : Le fichier sélectionné est vide ou illisible (problème de lecture du disque externe). Veuillez réessayer.";
      try { alert(emptyMsg); } catch (_) {}
      showFeedback(emptyMsg, "error");
      setSelectedFile(null);
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase();
    const allowedExtensions = ["pdf", "mp4", "py", "txt", "png", "jpg", "jpeg", "webp"];
    const isAllowedMime = ["video/mp4", "image/png", "image/jpeg", "image/webp", "application/pdf"].includes(file.type);

    if (!ext || (!allowedExtensions.includes(ext) && !isAllowedMime)) {
      showFeedback("Format non supporté. Veuillez sélectionner un fichier PDF, PNG, JPG/JPEG, WEBP, TXT, PY ou MP4.", "error");
      return;
    }

    // Validation de la taille : 100 Mo pour MP4, 10 Mo pour le reste
    const maxMb = (ext === 'mp4' || file.type === 'video/mp4') ? 100 : 10;
    if (file.size > maxMb * 1024 * 1024) {
      showFeedback(`Le fichier est trop volumineux. Limite : ${maxMb} Mo pour ce format.`, "error");
      return;
    }

    setIsExistingFileRemoved(false);
    setSelectedFile(file);

    // Read files accordingly to prefill content:
    const reader = new FileReader();
    if (ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "webp" || file.type.startsWith("image/")) {
      reader.onload = (e) => {
        const fileTypeVal = ext === "png" ? "png" : ext === "webp" ? "webp" : "jpg";
        setNewMaterial((prev) => ({
          ...prev,
          fileType: fileTypeVal,
          attachmentName: file.name,
          videoUrl: "",
          fileUrl: "",
          fileData: (e.target?.result as string) || ""
        }));
      };
      reader.readAsDataURL(file);
    } else if (ext === "py") {
      reader.onload = (e) => {
        setNewMaterial((prev) => ({
          ...prev,
          fileType: "py",
          attachmentName: file.name,
          videoUrl: "",
          fileUrl: "",
          solutionCode: e.target?.result as string || ""
        }));
      };
      reader.readAsText(file);
    } else if (ext === "txt") {
      reader.onload = (e) => {
        setNewMaterial((prev) => ({
          ...prev,
          fileType: "txt",
          attachmentName: file.name,
          videoUrl: "",
          fileUrl: "",
          textContent: e.target?.result as string || ""
        }));
      };
      reader.readAsText(file);
    } else if (ext === "mp4") {
      reader.onload = (e) => {
        setNewMaterial((prev) => ({
          ...prev,
          fileType: "mp4",
          attachmentName: file.name,
          videoUrl: "",
          fileUrl: "",
          fileData: e.target?.result as string || ""
        }));
      };
      reader.readAsDataURL(file);
    } else if (ext === "pdf" || file.type === "application/pdf") {
      const cleanName = sanitizeDocumentFileName(file.name, "pdf");
      reader.onload = (e) => {
        setNewMaterial((prev) => ({
          ...prev,
          fileType: "pdf",
          attachmentName: cleanName,
          videoUrl: "",
          fileUrl: "",
          fileData: (e.target?.result as string) || ""
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDeleteCourse = (courseId: string) => {
    askConfirmation(
      "Confirmer la suppression définitive",
      "Voulez-vous supprimer définitivement ce document de la liste de gestion et de l'espace étudiant ?",
      async () => {
        try {
          const res = await fetch(`/api/documents/${encodeURIComponent(courseId)}`, { method: "DELETE" });
          if (!res.ok) {
            throw new Error("Échec de la suppression sur le serveur.");
          }
          deleteStoredDocument(courseId, { skipRealtimeEvent: true });
          deleteGlobalDocument(courseId);
          clearStudentSessionCache();
          setCourses((prev) => prev.filter((c) => String(c.id) !== String(courseId)));
          try {
            window.dispatchEvent(
              new CustomEvent("zed-document-sync", {
                detail: { action: "DELETE", id: String(courseId) }
              })
            );
            window.dispatchEvent(new Event("zed-documents-updated"));
          } catch (e) {}
          showFeedback("Document supprimé définitivement.");
          refreshData();
        } catch (err: any) {
          showFeedback(err?.message || "Erreur lors de la suppression.", "error");
        }
      }
    );
  };

  const handleAddSection = () => {
    const cleanChap = newSectionInput.trim();
    if (!cleanChap) return;
    saveGlobalCustomChapter(cleanChap);
    setDynamicModules((prev) => Array.from(new Set([...prev, cleanChap])));
    setNewMaterial((prev) => ({ ...prev, module: cleanChap }));
    setNewSectionInput("");
    showFeedback("Nouveau chapitre / zone ajouté(e) et sélectionné(e) avec succès !");
  };

  // --- ACTIONS FOR WEB EVENTS (LIVE CALENDAR) ---

  // Helper function to systematically add live session, persist to localStorage (AZED_EVENTS, AZED_NOTIFS), and trigger BroadcastChannel
  const addLiveSession = (sessionData: any) => {
    const tempId = sessionData.id || `evt_${Math.random().toString(36).substring(2, 9)}`;
    const finalDate = sessionData.date || (sessionData.date_start ? sessionData.date_start.split("T")[0] : new Date().toISOString().split("T")[0]);
    const finalTime = sessionData.time || (sessionData.date_start ? sessionData.date_start.split("T")[1]?.substring(0, 5) : "18:00");
    let isoDateStart = sessionData.date_start;
    if (!isoDateStart && finalDate) {
      try {
        isoDateStart = new Date(`${finalDate}T${finalTime}:00.000Z`).toISOString();
      } catch (e) {
        isoDateStart = new Date().toISOString();
      }
    }

    const dur = Number(sessionData.durationMinutes || sessionData.duration_minutes || sessionData.duration) || 90;
    const rawType = sessionData.event_type || sessionData.type || "live_session";
    let mappedEventType: 'live_session' | 'homework' | 'exam' | 'event' = 'live_session';
    if (rawType === 'homework' || rawType === 'devoir') mappedEventType = 'homework';
    else if (rawType === 'exam' || rawType === 'examen') mappedEventType = 'exam';
    else if (rawType === 'event' || rawType === 'présentiel') mappedEventType = 'event';

    const groups = sessionData.target_groups || sessionData.targetGroups || sessionData.selectedGroups || ["ALL"];
    const nowIso = new Date().toISOString();

    const createdEvtObj: LiveEvent = {
      id: tempId,
      title: sessionData.title,
      instructor: sessionData.instructor || "Professeur Nabil Chaouch",
      teacher: sessionData.instructor || "Professeur Nabil Chaouch",
      event_type: mappedEventType,
      date_start: isoDateStart || nowIso,
      date: finalDate,
      time: finalTime,
      duration_minutes: dur,
      durationMinutes: dur,
      zoom_link: sessionData.zoomLink || sessionData.zoom_link || "",
      zoomLink: sessionData.zoomLink || sessionData.zoom_link || "",
      target_class: sessionData.grade || sessionData.target_class || sessionData.classe || "Tous",
      grade: sessionData.grade || sessionData.target_class || sessionData.classe || "Tous",
      target_specialty: sessionData.section || sessionData.target_specialty || sessionData.specialite || "Tous",
      section: sessionData.section || sessionData.target_specialty || sessionData.specialite || "Tous",
      target_groups: groups,
      targetGroups: groups,
      type: mappedEventType === 'live_session' ? 'live' : (mappedEventType === 'homework' ? 'homework' : mappedEventType as any),
      instructions: sessionData.description || sessionData.instructions || sessionData.notes || "",
      description: sessionData.description || sessionData.instructions || sessionData.notes || "",
      action_url: sessionData.action_url || sessionData.zoomLink || sessionData.zoom_link || "#",
      created_at: nowIso,
      updated_at: nowIso
    };

    setEvents((prev) => [createdEvtObj, ...prev]);

    // Explicitly update AZED_EVENTS in localStorage
    try {
      const currentEvents = JSON.parse(localStorage.getItem("AZED_EVENTS") || "[]");
      const updatedEvents = [createdEvtObj, ...currentEvents.filter((e: any) => e.id !== tempId)];
      localStorage.setItem("AZED_EVENTS", JSON.stringify(updatedEvents));
    } catch (e) {}

    // Systematically create notification, update AZED_NOTIFS in localStorage, and broadcast via BroadcastChannel if enabled
    if (sessionData.notify_students !== false && sessionData.notifyStudents !== false) {
      publishAdminEvent(createdEvtObj);
    }

    return { createdEvtObj, tempId };
  };

  const handleAddEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingLive) return;

    if (!newEvent.title || !newEvent.date || !newEvent.time) {
      showFeedback("Champs obligatoires manquants !", "error");
      return;
    }

    setIsSubmittingLive(true);

    const finalDate = newEvent.date;
    const finalTime = newEvent.time;
    let isoDateStart = "";
    try {
      isoDateStart = new Date(`${finalDate}T${finalTime}:00.000Z`).toISOString();
    } catch (err) {
      isoDateStart = new Date().toISOString();
    }

    const dur = Number(newEvent.durationMinutes) || 90;
    const rawType = newEvent.event_type || newEvent.type;
    let mappedEventType: 'live_session' | 'homework' | 'exam' | 'event' = 'live_session';
    if (rawType === 'homework' || rawType === 'devoir') mappedEventType = 'homework';
    else if (rawType === 'exam' || rawType === 'examen') mappedEventType = 'exam';
    else if (rawType === 'event' || rawType === 'présentiel') mappedEventType = 'event';

    const eventId = editingEventId || `evt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    const payload = {
      ...newEvent,
      id: eventId,
      frequency_type: newEvent.frequency_type,
      date_debut: newEvent.date_debut || newEvent.date,
      date_fin: newEvent.date_fin || newEvent.date,
      recurrence_pattern: newEvent.recurrence_pattern,
      notify_students: newEvent.notify_students,
      notifyStudents: newEvent.notify_students,
      notification_timing: newEvent.notification_timing,
      custom_notification_time: newEvent.custom_notification_time,
      event_type: mappedEventType,
      date_start: isoDateStart,
      date: finalDate,
      time: finalTime,
      duration_minutes: dur,
      durationMinutes: dur,
      zoom_link: newEvent.zoomLink,
      target_class: newEvent.grade,
      target_specialty: newEvent.section,
      target_groups: newEvent.targetGroups,
      instructions: newEvent.description,
      action_url: newEvent.zoomLink || "#"
    };

    if (editingEventId) {
      const updatedEvtObj: LiveEvent = {
        id: editingEventId,
        title: newEvent.title,
        instructor: newEvent.instructor || "Professeur Nabil Chaouch",
        teacher: newEvent.instructor || "Professeur Nabil Chaouch",
        event_type: mappedEventType,
        date_start: isoDateStart,
        date: finalDate,
        time: finalTime,
        duration_minutes: dur,
        durationMinutes: dur,
        zoom_link: newEvent.zoomLink,
        zoomLink: newEvent.zoomLink,
        target_class: newEvent.grade || "Tous",
        grade: newEvent.grade || "Tous",
        target_specialty: newEvent.section || "Tous",
        section: newEvent.section || "Tous",
        target_groups: newEvent.targetGroups || ["ALL"],
        targetGroups: newEvent.targetGroups || ["ALL"],
        type: newEvent.type || "live",
        instructions: newEvent.description || "",
        description: newEvent.description || "",
        action_url: newEvent.zoomLink || "#",
        updated_at: new Date().toISOString(),
        notify_students: newEvent.notify_students,
        notifyStudents: newEvent.notify_students,
        notification_timing: newEvent.notification_timing,
        frequency_type: newEvent.frequency_type,
        date_debut: newEvent.date_debut || newEvent.date,
        date_fin: newEvent.date_fin || newEvent.date,
        recurrence_pattern: newEvent.recurrence_pattern
      };
      setEvents((prev) => prev.map((e) => (e.id === editingEventId ? updatedEvtObj : e)));

      showFeedback("Séance enregistrée avec succès à l'agenda ! ✅");
      const activeEditId = editingEventId;
      setEditingEventId(null);
      setNewEvent({ title: "", instructor: "Professeur Nabil Chaouch", date: "", time: "", durationMinutes: "90", zoomLink: "", grade: "Tous", section: "Tous", targetGroups: ["ALL"], type: "live", event_type: "live_session", description: "", notify_students: true, notification_timing: "30min", custom_notification_time: "", frequency_type: "single", date_debut: "", date_fin: "", recurrence_pattern: "weekly" });

      // Modify active schedule event on server
      fetch(`/api/admin/events/${activeEditId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then((res) => {
          if (!res.ok) throw new Error("Erreur de modification");
          return res.json();
        })
        .then(() => {
          refreshData();
        })
        .catch(() => showFeedback("Erreur lors de la mise à jour de la séance", "error"))
        .finally(() => setIsSubmittingLive(false));
    } else {
      // Systematically create session, persist to AZED_EVENTS and AZED_NOTIFS (if enabled), and broadcast via BroadcastChannel
      const { createdEvtObj, tempId } = addLiveSession(payload);

      showFeedback(newEvent.frequency_type === "recurring" ? "Série d'événements récurrents planifiée et diffusée ! 📅" : "Nouvel événement planifié et propagé aux élèves en temps réel ! 📅");
      setNewEvent({ title: "", instructor: "Professeur Nabil Chaouch", date: "", time: "", durationMinutes: "90", zoomLink: "", grade: "Tous", section: "Tous", targetGroups: ["ALL"], type: "live", event_type: "live_session", description: "", notify_students: true, notification_timing: "30min", custom_notification_time: "", frequency_type: "single", date_debut: "", date_fin: "", recurrence_pattern: "weekly" });

      // Create new event on server
      fetch("/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then((res) => {
          if (!res.ok) throw new Error("Erreur");
          return res.json();
        })
        .then((data) => {
          if (data.event) {
            setEvents((prev) => prev.map((e) => (e.id === tempId ? data.event : e)));
          }
          refreshData();
        })
        .catch(() => {
          showFeedback("Erreur lors de la planification", "error");
        })
        .finally(() => setIsSubmittingLive(false));
    }
  };

  const handleEditEventClick = (event: LiveEvent) => {
    setEditingEventId(event.id);
    const eventGroups = event.targetGroups || event.target_groups || ["ALL"];
    setNewEvent({
      title: event.title || "",
      instructor: event.instructor || event.teacher || "Professeur Nabil Chaouch",
      date: event.date || (event.date_start ? event.date_start.substring(0, 10) : ""),
      time: event.time || (event.date_start && event.date_start.length >= 16 ? event.date_start.substring(11, 16) : ""),
      durationMinutes: String(event.durationMinutes ?? event.duration_minutes ?? 90),
      zoomLink: event.zoomLink || event.zoom_link || (event.action_url && event.action_url.startsWith("http") ? event.action_url : ""),
      grade: event.grade || event.target_class || "Tous",
      section: event.section || event.target_specialty || "Tous",
      targetGroups: Array.isArray(eventGroups) && eventGroups.length > 0 ? eventGroups : ["ALL"],
      type: event.type || "live",
      event_type: event.event_type || "live_session",
      description: event.description || event.instructions || "",
      notify_students: event.notify_students !== false && event.notifyStudents !== false,
      notification_timing: (event.notification_timing as any) || "30min",
      custom_notification_time: event.custom_notification_time || "",
      frequency_type: event.frequency_type || "single",
      date_debut: event.date_debut || event.date || "",
      date_fin: event.date_fin || event.date || "",
      recurrence_pattern: (event.recurrence_pattern as any) || "weekly"
    });
    
    // Auto scroll smooth to form
    setTimeout(() => {
      liveFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const handleDeleteEvent = (eventId: string) => {
    askConfirmation(
      "Annuler un cours live",
      "Voulez-vous annuler définitivement cette séance de cours live Zoom planifiée ?",
      () => {
        // Optimistic UI update
        setEvents((prev) => prev.filter((e) => e.id !== eventId));
        if (editingEventId === eventId) {
          setEditingEventId(null);
        }
        fetch(`/api/admin/events/${eventId}`, {
          method: "DELETE"
        })
          .then((res) => res.json())
          .then(() => {
            showFeedback("Séance live annulée avec succès ! 🗑️");
            refreshData();
          })
          .catch((err) => {
            console.error("Erreur annulation séance:", err);
            showFeedback("Erreur lors de l'annulation de la séance.", "error");
            refreshData();
          });
      }
    );
  };

  const handleCopyMeetingLink = (link: string, eventId: string) => {
    if (!link) return;
    navigator.clipboard.writeText(link).then(() => {
      setCopiedEventId(eventId);
      showFeedback("Lien de visioconférence copié dans le presse-papier ! 📋");
      setTimeout(() => {
        setCopiedEventId(null);
      }, 2500);
    }).catch(() => {
      showFeedback("Impossible de copier le lien.", "error");
    });
  };

  // --- ACTIONS FOR TODO EVENTS ---

  const handleTodoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const allowedTypes = ["application/pdf", "image/png", "image/jpeg", "image/jpg"];
      if (!allowedTypes.includes(file.type)) {
        showFeedback("Format de fichier non supporté (Uniquement PDF, PNG, JPG).", "error");
        return;
      }
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        showFeedback("La taille du fichier ne doit pas dépasser 5 Mo.", "error");
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        setNewTodo((prev) => ({
          ...prev,
          pdfContent: reader.result as string,
          pdfName: file.name
        }));
        showFeedback(`Fichier "${file.name}" attaché avec succès !`);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateTodoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodo.name || !newTodo.date || !newTodo.hour || !newTodo.dueDate) {
      showFeedback("Veuillez remplir tous les champs obligatoires (Nom de l'exercice, Date, Heure, Date d'échéance).", "error");
      return;
    }

    setIsSubmittingTodo(true);
    const isPrem = !newTodo.allowedTiers.includes('FREEMIUM');
    
    // Ensure selected filières are stored/submitted as an array
    const selectedSections = Array.isArray(newTodo.sections) && newTodo.sections.length > 0
      ? newTodo.sections
      : (newTodo.section ? (newTodo.section === 'Tous' ? ['Tous'] : newTodo.section.split(',').map(s => s.trim())) : ['Tous']);

    const targetGrade = newTodo.grade || newTodo.targetClass || "4ème";

    const payload = {
      ...newTodo,
      grade: targetGrade,
      targetClass: targetGrade,
      sections: selectedSections,
      section: selectedSections.includes('Tous') ? 'Tous' : selectedSections.join(', '),
      isPremium: isPrem,
      allowedTiers: newTodo.allowedTiers,
      targetTiers: newTodo.allowedTiers
    };

    fetch("/api/todo-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then((res) => {
        if (!res.ok) throw new Error("Erreur");
        return res.json();
      })
      .then(() => {
        showFeedback("Devoir To-Do créé avec succès ! 📝");
        setNewTodo({
          name: "",
          date: "",
          hour: "",
          dueDate: "",
          notes: "",
          pdfContent: "",
          pdfName: "",
          reminder: "",
          isPremium: false,
          allowedTiers: ['FREEMIUM', 'ESSENTIEL'] as StudentTier[],
          targetClass: "4ème",
          grade: "4ème",
          sections: ["Tous"],
          section: "Tous"
        });
        refreshData();
      })
      .catch(() => showFeedback("Erreur lors de la création du devoir", "error"))
      .finally(() => setIsSubmittingTodo(false));
  };

  const handleDeleteTodo = (todoId: string) => {
    askConfirmation(
      "Supprimer un devoir (To-Do)",
      "Voulez-vous supprimer définitivement ce devoir / exercice (To-Do) ?",
      () => {
        fetch(`/api/todo-events/${todoId}`, {
          method: "DELETE"
        })
          .then((res) => {
            if (!res.ok) throw new Error("Erreur");
            return res.json();
          })
          .then(() => {
            showFeedback("Devoir To-Do supprimé avec succès.");
            refreshData();
          })
          .catch(() => showFeedback("Erreur lors de la suppression", "error"));
      }
    );
  };

  // String normalization helper (trims extra spaces, lowercases, strips accents, normalizes quotes)
  const normalizeFilterString = (str?: string | null): string => {
    if (!str) return "";
    return str
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/['’`]/g, "'")
      .replace(/\s+/g, " ");
  };

  const handleResetFilters = () => {
    setUserSearch("");
    setGradeFilter("Tous");
    setStatusFilter("Tous");
    setSectionFilter("Tous");
    setGroupFilter("Tous");
    setCityFilter("");
    setDateRegFilter("");
    setHourRegFilter("");
    setUserPage(1);
  };

  const hasActiveFilters = Boolean(
    userSearch.trim() ||
    (gradeFilter !== "Tous" && gradeFilter !== "Tous les Niveaux") ||
    (statusFilter !== "Tous" && statusFilter !== "Tous les statuts") ||
    (sectionFilter !== "Tous" && sectionFilter !== "Toutes les sections") ||
    (groupFilter !== "Tous" && groupFilter !== "Tous les groupes") ||
    cityFilter.trim() ||
    dateRegFilter.trim() ||
    hourRegFilter.trim()
  );

  // Users lookup filter & KPI calculations
  const studentList = users.filter((u) => u.role === "student");
  const activeStudents = studentList.filter((student) => student.status === "active" || student.status === "actif" || !student.isBlocked);
  const totalActive = activeStudents.length;
  const freemiumCount = activeStudents.filter((student) => student.plan === "FREEMIUM" || (student as any).isFreemium || student.accountType === "freemium").length;
  const premiumCount = activeStudents.filter((student) => student.plan === "PREMIUM" || (student as any).isPremium || student.accountType === "premium").length;

  const filteredUsers = users.filter((u) => {
    if (u.role !== "student") return false;

    // 1. Search Bar (fullName, email, phone, password/pass, city, governorate, address, highSchool, section, grade, id)
    const normSearch = normalizeFilterString(userSearch);
    const matchesKeyword = !normSearch || (
      normalizeFilterString(u.fullName).includes(normSearch) || 
      normalizeFilterString(u.email).includes(normSearch) || 
      normalizeFilterString(u.phone).includes(normSearch) || 
      normalizeFilterString(u.password).includes(normSearch) || 
      normalizeFilterString(u.city).includes(normSearch) ||
      normalizeFilterString((u as any).governorate).includes(normSearch) ||
      normalizeFilterString(u.address).includes(normSearch) ||
      normalizeFilterString(u.highSchool).includes(normSearch) ||
      normalizeFilterString(u.section).includes(normSearch) ||
      normalizeFilterString(u.grade).includes(normSearch) ||
      normalizeFilterString(u.id).includes(normSearch)
    );
    
    // 2. Niveau / Grade filter (normalized exact match or level variation)
    const normUserGrade = normalizeFilterString(u.grade);
    const normFilterGrade = normalizeFilterString(gradeFilter);
    const filterDigit = gradeFilter.match(/\d/)?.[0];
    const userDigit = (u.grade || "").match(/\d/)?.[0];
    const matchesGrade = 
      gradeFilter === "Tous" || 
      gradeFilter === "Tous les Niveaux" || 
      normUserGrade === normFilterGrade || 
      normUserGrade.includes(normFilterGrade) ||
      normFilterGrade.includes(normUserGrade) ||
      (Boolean(filterDigit) && Boolean(userDigit) && filterDigit === userDigit);

    // 3. Filière / Section filter (handles "Sciences de l'Informatique", accents, spaces)
    const normUserSection = normalizeFilterString(u.section || (u as any).filiere || (u as any).branche);
    const normFilterSection = normalizeFilterString(sectionFilter);
    const matchesSection = 
      sectionFilter === "Tous" || 
      sectionFilter === "Toutes les sections" || 
      normUserSection === normFilterSection ||
      normUserSection.includes(normFilterSection) ||
      normFilterSection.includes(normUserSection);

    // 4. Groupe d'étude filter (exact matching with study group letters or "Non assigné")
    const userGroupRaw = u.groupe_etude || u.studyGroup || (u as any).study_group || "";
    const normUserGroup = normalizeFilterString(userGroupRaw);
    const isUnassigned = 
      !userGroupRaw || 
      normUserGroup === "" || 
      normUserGroup === "non assigne" || 
      normUserGroup === "sans groupe" || 
      normUserGroup === "none";

    let matchesGroup = true;
    if (groupFilter === "Tous" || groupFilter === "Tous les groupes") {
      matchesGroup = true;
    } else if (groupFilter === "Non assigné" || groupFilter === "Sans groupe") {
      matchesGroup = isUnassigned;
    } else {
      const normTarget = normalizeFilterString(groupFilter);
      matchesGroup = !isUnassigned && (
        normUserGroup === normTarget ||
        normUserGroup === `groupe ${normTarget}` ||
        normUserGroup.endsWith(` ${normTarget}`) ||
        normUserGroup.includes(normTarget)
      );
    }

    // 5. Ville / Gouvernorat filter (normalized string matching across city, governorate, address)
    const normCity = normalizeFilterString(cityFilter);
    const matchesCity = !normCity || (
      normalizeFilterString(u.city).includes(normCity) ||
      normalizeFilterString((u as any).governorate).includes(normCity) ||
      normalizeFilterString(u.address).includes(normCity)
    );

    // 6. Statut filter
    let matchesStatus = true;
    if (statusFilter === "Tous" || statusFilter === "ALL" || statusFilter === "Tous les statuts") {
      matchesStatus = true;
    } else if (statusFilter === "HOLD" || statusFilter === "pending") {
      matchesStatus = u.status === "pending" || u.accountStatus === "HOLD" || (!u.verified && u.status !== "disabled" && u.status !== "blocked") || (!u.status && u.accountType === "freemium");
    } else if (statusFilter === "ACTIVE" || statusFilter === "active") {
      matchesStatus = (u.status === "active" || u.status === "actif" || u.accountStatus === "ACTIVE" || u.verified === true) && !u.isBlocked && u.status !== "disabled" && u.status !== "blocked";
    } else if (statusFilter === "BLOCKED" || statusFilter === "disabled") {
      matchesStatus = u.status === "disabled" || u.status === "blocked" || u.accountStatus === "BLOCKED" || u.isBlocked === true || u.status === "banni";
    } else {
      matchesStatus = u.status === statusFilter;
    }

    // 7. Date (jj/mm/aaaa) filter (supports ISO, French DD/MM/YYYY, and partial date matches)
    const matchesDate = !dateRegFilter.trim() || (() => {
      if (!u.createdAt) return false;
      const d = new Date(u.createdAt);
      if (isNaN(d.getTime())) return false;
      const pad = (n: number) => n.toString().padStart(2, "0");
      
      const isoDate = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; // "2026-08-10"
      const frDate = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; // "10/08/2026"
      const frShortDate = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; // "10/08"
      const frDashDate = `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`; // "10-08-2026"
      
      const filterClean = dateRegFilter.trim();
      return isoDate === filterClean || 
             isoDate.startsWith(filterClean) ||
             frDate === filterClean || 
             frDate.startsWith(filterClean) ||
             frShortDate === filterClean ||
             frDashDate === filterClean ||
             frDate.includes(filterClean);
    })();

    // 8. Heure (Ex: 14:30) filter (accurately checks formatted time and timestamps)
    const matchesHour = !hourRegFilter.trim() || (() => {
      if (!u.createdAt) return false;
      const d = new Date(u.createdAt);
      if (isNaN(d.getTime())) return false;
      const pad = (n: number) => n.toString().padStart(2, "0");

      const localTime = `${pad(d.getHours())}:${pad(d.getMinutes())}`; // "14:30"
      const localHour = `${pad(d.getHours())}`; // "14"
      const utcTime = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
      const utcHour = `${pad(d.getUTCHours())}`;

      const filterClean = hourRegFilter.trim().replace(/^h/i, "").trim();
      return localTime.includes(filterClean) || 
             localHour === filterClean ||
             utcTime.includes(filterClean) ||
             utcHour === filterClean ||
             localTime.startsWith(filterClean);
    })();
    
    // Strict AND combination logic across all active filter parameters
    return matchesKeyword && matchesGrade && matchesSection && matchesGroup && matchesCity && matchesStatus && matchesDate && matchesHour;
  });

  const {
    paginatedData: paginatedUsers,
    currentPage: userCurrentPage,
    totalPages: userTotalPages,
    totalItems: userTotalItems,
    startIndex: userStartIndex,
    endIndex: userEndIndex,
    itemsPerPage: userItemsPerPage,
    goToPage: userGoToPage,
    setItemsPerPage: setUserItemsPerPage,
  } = usePagination({ data: filteredUsers, initialItemsPerPage: 10 });

  return (
    <div className="space-y-6" dir={currentLanguage === "ar" ? "rtl" : "ltr"}>
      
      {feedback && (
        <div className={`p-4 rounded-xl text-xs font-bold transition-all border outline-hidden ${
          feedback.type === "success" 
            ? "bg-[#10B981]/10 text-[#10B981] border-[#10B981]/20" 
            : "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/20"
        }`}>
          {feedback.msg}
        </div>
      )}

      {/* Admin Navigations Bar Panel Split deleted since all options are in the side menu */}

      {/* --- RENDER VIEWPORTS --- */}

      <AnimatePresence mode="popLayout">
        {/* VIEWPORT 1: USER REGISTRIES DIRECTORY STATS */}
        {activeSubTab === "users" && (
          <AdminUsers
            users={users}
            setUsers={setUsers}
            currentUser={currentUser}
            onRefresh={refreshData}
            onShowFeedback={showFeedback}
            passwordResets={passwordResets}
            onRefreshPasswordResets={refreshData}
          />
        )}

      {/* VIEWPORT 1b: ACCOUNT ACCEPTANCES MANAGER */}
      {activeSubTab === "acceptances" && (
        <motion.div
          key="acceptances"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="space-y-4"
        >
          <div className="border border-[#E5E7EB] rounded-2xl overflow-hidden bg-white shadow-xs text-left">
            <div className="p-5 border-b border-[#E5E7EB] bg-gray-50/50">
              <h3 className="font-extrabold text-[#0F1E36] text-sm">Validation manuelle des inscriptions d'élèves</h3>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Les comptes ci-dessous sont en attente d'acceptation par un administrateur ou un agent de direction avant de pouvoir se connecter.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-gray-500 font-bold text-[10px] uppercase">
                    <th className="p-4">Élève & Contact</th>
                    <th className="p-4">Niveau / Filière</th>
                    <th className="p-4">Ville & Établissement</th>
                    <th className="p-4">Formule Choisie</th>
                    <th className="p-4 text-center">Date d'inscription</th>
                    <th className="p-4 text-right">Actions de Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {users.filter(u => u.role === "student" && (u.status === "pending" || !u.verified)).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-gray-400 italic">
                        Aucun compte élève en attente de validation pour le moment. 🎉
                      </td>
                    </tr>
                  ) : (
                    users.filter(u => u.role === "student" && (u.status === "pending" || !u.verified)).map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-700 uppercase border border-blue-200">
                              {u.fullName.charAt(0)}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900 leading-tight">{u.fullName}</p>
                              <p className="text-[10px] text-gray-500 font-mono mt-0.5">{u.email}</p>
                              {u.phone && <p className="text-[10px] text-gray-400 font-mono">📞 {u.phone}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold text-gray-600 block w-fit">{formatAcademicLevel(u.grade || (u as any).level || (u as any).classLevel || "4ème")}</span>
                          <span className="text-[10px] text-gray-400 block mt-0.5">{u.section}</span>
                        </td>
                        <td className="p-4">
                          <p className="font-semibold text-gray-800">{u.city || "N/A"}</p>
                          <p className="text-[10px] text-gray-400">{u.highSchool || "N/A"}</p>
                        </td>
                        <td className="p-4">
                          <UniversalBadge 
                            category={getHighestPack(u.activePackages || [u.activeBadge, u.badge, u.userCategory, u.tier, u.badgeLabel, u.accountType === 'freemium' ? 'FREEMIUM' : 'ESSENTIEL'])} 
                            size="sm" 
                          />
                        </td>
                        <td className="p-4 text-center text-gray-500">
                          {u.createdAt ? new Date(u.createdAt).toLocaleDateString("fr-FR") : "N/A"}
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => {
                                handleUpdateStatus(u.id, "active", true);
                              }}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-black cursor-pointer flex items-center gap-1 shadow-sm transition-all hover:scale-105"
                            >
                              <Check size={11} />
                              <span>Valider l'accès</span>
                            </button>
                            <button
                              onClick={() => {
                                handleRefuseUser(u.id);
                              }}
                              className="px-3 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 rounded-lg text-[10px] font-bold cursor-pointer transition-colors"
                            >
                              Refuser
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* VIEWPORT 2: TRANSACTION RECEIPTS FOR FORFAITS SIGNATURES / FRAIS D'INSCRIPTION */}
      {activeSubTab === "receipts" && (
        <motion.div
          key="receipts"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="space-y-4"
        >
          <div className="border border-[#E5E7EB] rounded-2xl overflow-hidden bg-white shadow-xs">
            <div className="p-5 border-b border-[#E5E7EB] bg-gray-50/50">
              <h3 className="font-semibold text-[#0F1E36] text-sm">Frais d'Inscription — Décision Finale Administrateur</h3>
              <p className="text-[11px] text-gray-400 mt-0.5">Toutes les soumissions de fiches de paiement des étudiants. Seul l'administrateur peut effectuer la validation finale ou le rejet définitif.</p>
            </div>
            <div className="p-4">
              <AdminFraisInscription
                receipts={receipts}
                onFinalApprove={(receiptId) => handleApproveReceipt(receiptId)}
                onFinalReject={(receiptId) => handleRejectReceipt(receiptId)}
              />
            </div>
          </div>
        </motion.div>
      )}

      {/* VIEWPORT 2B: REPORTING & EXPORT EXCEL STATISTIQUES */}
      {(activeSubTab === "reporting" || activeSubTab === "reports" || activeSubTab === "stats") && (
        <AdminStats
          users={users}
          auditLogs={auditLogs}
          courses={courses}
          quizzes={quizzes}
          receipts={receipts}
          onNavigateTab={handleSubTabClick}
        />
      )}

      {/* VIEWPORT 3A: UPLOAD COURSES & LIVRES - UPLOAD */}
      {activeSubTab === "courses-upload" && (
        <motion.div
          key="courses-upload"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="border border-[#E5E7EB] rounded-2xl p-5 space-y-4 bg-white shadow-xs max-w-2xl mx-auto"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl shrink-0 ${editingCourse ? "bg-amber-500/10 text-amber-600" : "bg-[#2563EB]/10 text-[#2563EB]"}`}>
                {editingCourse ? <Edit size={20} /> : <Upload size={20} />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-[#0F1E36] text-sm">
                    {editingCourse ? "Modifier le Document" : "Téléverser un Nouveau Document"}
                  </h3>
                  {editingCourse && (
                    <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full border border-amber-200">
                      Mode Édition
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-400">
                  {editingCourse 
                    ? `Modification de la ressource ID : ${editingCourse.id}` 
                    : "Ajoutez et classez vos cours, fiches de TD, devoirs ou quiz interactifs au programme."
                  }
                </p>
              </div>
            </div>

            {editingCourse && (
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem("zed_editing_doc");
                    localStorage.removeItem("zed_editing_doc_id");
                    sessionStorage.removeItem("edit_course_data");
                  } catch (e) {}
                  setEditingCourse(null);
                  setIsExistingFileRemoved(false);
                  setSelectedFile(null);
                  handleSubTabClick("courses-history");
                  window.location.hash = "#/admin/gestion-docs";
                }}
                className="self-start sm:self-auto px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 shadow-2xs"
              >
                <ArrowLeft size={13} />
                <span>Retour à la gestion des documents</span>
              </button>
            )}
          </div>
          
          <form onSubmit={handleAddMaterial} className="space-y-5 text-xs pt-1">
            <div className="space-y-1.5 relative">
              <label className="block font-bold text-gray-700 text-xs flex items-center gap-1.5">
                <FileText size={14} className="text-[#2563EB]" />
                <span>Titre de la ressource ou examen</span>
                <span className="text-[9px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-extrabold uppercase ml-auto">Requis</span>
              </label>
              <input 
                type="text" 
                placeholder="Ex : Récursivité algorithmique approfondie / Sujet Bac 2026..."
                required
                value={newMaterial.title}
                onFocus={() => setShowMaterialTitleHistory(true)}
                onBlur={() => setTimeout(() => setShowMaterialTitleHistory(false), 250)}
                onChange={(e) => setNewMaterial({ ...newMaterial, title: e.target.value })}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50/70 hover:bg-white border border-slate-200 rounded-xl shadow-2xs font-medium text-gray-800 placeholder:text-gray-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all"
              />

              {showMaterialTitleHistory && (
                <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-60 overflow-y-auto divide-y divide-slate-100 text-left">
                  <div className="p-2 bg-slate-50 text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                    <Clock size={10} />
                    <span>Suggestions & Historique des titres</span>
                  </div>
                  {(() => {
                    const dbTitles = courses.map((c) => String(c.title || "")).filter(Boolean);
                    const allSuggested = Array.from(new Set([...materialTitleHistory, ...dbTitles]));
                    const filtered = allSuggested.filter(t => 
                      t.toLowerCase().includes(newMaterial.title.toLowerCase())
                    );
                    
                    if (filtered.length === 0) {
                      return (
                        <div className="p-3 text-xs text-gray-400 italic">
                          Aucun titre correspondant dans l'historique ou la base. Continuez à saisir pour en créer un nouveau.
                        </div>
                      );
                    }

                    return filtered.map((t, idx) => {
                      const isFromHistory = materialTitleHistory.includes(t);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onMouseDown={() => {
                            setNewMaterial((prev) => ({ ...prev, title: t }));
                            setShowMaterialTitleHistory(false);
                            
                            // Auto-fill other fields if a match is found in courses
                            const matchingCourse = courses.find(c => String(c.title || "") === t);
                            if (matchingCourse) {
                              setNewMaterial((prev) => ({
                                ...prev,
                                grade: matchingCourse.grade || prev.grade,
                                section: matchingCourse.section || prev.section,
                                module: matchingCourse.module || prev.module,
                                isPremium: matchingCourse.isPremium !== undefined ? matchingCourse.isPremium : prev.isPremium,
                                fileType: matchingCourse.fileType || prev.fileType,
                                contentType: matchingCourse.contentType || prev.contentType,
                                videoUrl: matchingCourse.videoUrl || prev.videoUrl,
                                attachmentName: matchingCourse.attachmentName || prev.attachmentName,
                                textContent: matchingCourse.textContent || prev.textContent,
                                trimestre: matchingCourse.trimestre || prev.trimestre
                              }));
                            }
                          }}
                          className="w-full text-left px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-slate-50 hover:text-emerald-700 transition-colors flex items-center justify-between gap-2"
                        >
                          <span className="truncate">{t}</span>
                          <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded shrink-0 font-bold">
                            {isFromHistory ? "Historique" : "Base"}
                          </span>
                        </button>
                      );
                    });
                  })()}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-gray-700 text-xs flex items-center gap-1.5">
                <BookOpen size={14} className="text-amber-500" />
                <span>Chapitre / Section d'interfaçage</span>
                <span className="text-[9px] bg-amber-50 text-amber-600 px-1.5 py-0.5 rounded font-extrabold uppercase ml-auto">Module</span>
              </label>
              <div className="flex gap-2.5">
                <select 
                  value={newMaterial.module}
                  onChange={(e) => setNewMaterial({ ...newMaterial, module: e.target.value })}
                  className="flex-1 text-xs px-3.5 py-2.5 bg-slate-50/70 hover:bg-white border border-slate-200 rounded-xl shadow-2xs font-semibold text-gray-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all cursor-pointer"
                >
                  {dynamicModules.map((m, idx) => (
                    <option key={idx} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              {/* Dynamically register new sections */}
              <div className="flex items-center gap-2 mt-2">
                <input 
                  type="text"
                  placeholder="Créer un nouveau chapitre..."
                  value={newSectionInput}
                  onChange={(e) => setNewSectionInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                />
                <button 
                  type="button"
                  onClick={handleAddSection}
                  className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0 shadow-2xs"
                >
                  <Plus size={13} />
                  <span>Ajouter zone</span>
                </button>
              </div>
            </div>

            <div className="space-y-4 text-left">
              <div>
                <LevelCheckboxGroup
                  value={(newMaterial as any).grades || newMaterial.grade}
                  onChange={(selected, formattedStr) => {
                    setNewMaterial({
                      ...newMaterial,
                      grades: selected,
                      grade: formattedStr || 'Tous les niveaux'
                    } as any);
                  }}
                  idPrefix="material-level"
                />
              </div>

              <div>
                <BranchCheckboxGroup
                  value={(newMaterial as any).sections || newMaterial.section}
                  onChange={(selected, formattedStr) => {
                    setNewMaterial({
                      ...newMaterial,
                      sections: selected,
                      section: formattedStr || 'Tous'
                    } as any);
                  }}
                  idPrefix="material-branch"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
              <div className="space-y-1.5">
                <label className="block font-bold text-gray-700 text-xs flex items-center gap-1.5">
                  <Layers size={14} className="text-[#2563EB]" />
                  <span>Catégorie & Type de ressource</span>
                  <span className="text-[9px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-extrabold uppercase ml-auto">Nouveau</span>
                </label>
                <select 
                  value={newMaterial.contentType}
                  onChange={(e) => {
                    const newType = e.target.value as any;
                    const options = getSubMenuOptionsForType(newType);
                    const isCurrentValid = options.some(opt => opt.value === newMaterial.trimestre);
                    setNewMaterial({
                      ...newMaterial,
                      contentType: newType,
                      trimestre: isCurrentValid ? newMaterial.trimestre : options[0].value
                    });
                  }}
                  className="w-full text-xs px-3.5 py-2.5 bg-slate-50/70 hover:bg-white border border-slate-200 rounded-xl shadow-2xs font-semibold text-gray-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all cursor-pointer"
                >
                  <option value="course">📚 Fiches & cours</option>
                  <option value="exercise">📝 Devoirs & Exercices</option>
                  <option value="exercise_corrected">✅ Zone Correction</option>
                  <option value="revision">🎯 Révision (Live Énoncé / Replay)</option>
                  <option value="quiz">⚡ Quiz Interactifs</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-gray-700 text-xs flex items-center gap-1.5">
                  <FileText size={14} className="text-violet-600" />
                  <span>Format du Fichier</span>
                </label>
                <select 
                  value={newMaterial.fileType}
                  onChange={(e) => setNewMaterial({ ...newMaterial, fileType: e.target.value as any })}
                  className="w-full text-xs px-3.5 py-2.5 bg-slate-50/70 hover:bg-white border border-slate-200 rounded-xl shadow-2xs font-semibold text-gray-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 transition-all cursor-pointer"
                >
                  <option value="pdf">📄 Document PDF (.pdf)</option>
                  <option value="mp4">🎬 Vidéo YouTube</option>
                  <option value="png">🖼️ Image PNG (.png)</option>
                  <option value="jpg">🖼️ Image JPG / JPEG (.jpg, .jpeg)</option>
                  <option value="webp">🖼️ Image WEBP (.webp)</option>
                  <option value="txt">📝 Fichier Texte (.txt)</option>
                  <option value="py">🐍 Script Code Python (.py)</option>
                </select>
              </div>
            </div>

            {/* Gestion du fichier attaché actuel en mode Édition (Aperçu, Remplacer, Supprimer) */}
            {editingCourse && (
              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/60 space-y-3 text-left">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 bg-blue-600/10 text-blue-600 rounded-lg shrink-0">
                      <Paperclip size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
                        Fichier / Support attaché au document
                      </p>
                      {isExistingFileRemoved && !selectedFile && !newMaterial.videoUrl && !newMaterial.fileData ? (
                        <p className="text-xs font-bold text-rose-600">
                          Aucun fichier attaché (fichier supprimé)
                        </p>
                      ) : (
                        <p className="text-xs font-bold text-slate-900 truncate" title={selectedFile?.name || newMaterial.attachmentName || newMaterial.videoUrl || "Support attaché"}>
                          {selectedFile
                            ? `Nouveau fichier : ${selectedFile.name}`
                            : newMaterial.attachmentName ||
                              (newMaterial.videoUrl && !newMaterial.videoUrl.startsWith("data:") ? newMaterial.videoUrl : `${newMaterial.title || "Document"}.${newMaterial.fileType || "pdf"}`)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(newMaterial.fileUrl || newMaterial.videoUrl || newMaterial.fileData) && !isExistingFileRemoved && (
                      <a
                        href={newMaterial.fileData || newMaterial.fileUrl || newMaterial.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <ExternalLink size={12} />
                        <span>Aperçu actuel</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (newMaterial.fileType === "mp4") {
                          const ytInput = document.getElementById("academic-youtube-url-input");
                          if (ytInput) ytInput.focus();
                        } else {
                          document.getElementById("academic-file-upload")?.click();
                        }
                      }}
                      className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                    >
                      <Upload size={12} />
                      <span>Remplacer le fichier</span>
                    </button>
                    {(!isExistingFileRemoved || selectedFile || newMaterial.videoUrl || newMaterial.fileData) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          setIsExistingFileRemoved(true);
                          setNewMaterial((prev) => ({
                            ...prev,
                            videoUrl: "",
                            fileUrl: "",
                            attachmentName: "",
                            fileData: "",
                            textContent: "",
                            solutionCode: ""
                          }));
                        }}
                        className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Trash2 size={12} />
                        <span>Supprimer le fichier</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Aperçu visuel direct du fichier existant (Image) */}
                {!selectedFile && !isExistingFileRemoved && (newMaterial.fileData || newMaterial.fileUrl) && (
                  (newMaterial.fileType === "png" ||
                    newMaterial.fileType === "jpg" ||
                    newMaterial.fileType === "webp" ||
                    String(newMaterial.fileData || newMaterial.fileUrl).startsWith("data:image/")) && (
                    <div className="p-2.5 bg-white border border-blue-100 rounded-xl text-center space-y-1">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Aperçu du fichier actuel</p>
                      <div className="max-h-44 overflow-hidden flex items-center justify-center">
                        <img
                          src={newMaterial.fileData || newMaterial.fileUrl}
                          alt="Aperçu fichier actuel"
                          className="max-h-40 object-contain rounded-md"
                        />
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {/* Dynamic Content Section: YouTube URL Field vs Dropzone */}
            {newMaterial.fileType === "mp4" ? (
              <div className="space-y-3 bg-purple-50/50 p-4 rounded-xl border border-purple-200 text-left">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-purple-900 text-xs flex items-center gap-1.5">
                    <Video size={16} className="text-purple-600" />
                    <span>Lien de la Vidéo YouTube</span>
                  </label>
                  <span className="text-[10px] font-bold bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                    Ressource YouTube
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="relative">
                    <input
                      id="academic-youtube-url-input"
                      type="url"
                      placeholder="https://www.youtube.com/watch?v=... ou https://youtu.be/..."
                      value={newMaterial.videoUrl || ""}
                      onChange={(e) => {
                        setIsExistingFileRemoved(false);
                        setNewMaterial({ ...newMaterial, videoUrl: e.target.value, fileUrl: e.target.value });
                      }}
                      className={`w-full text-xs pl-3 pr-9 py-2.5 bg-white border rounded-xl font-mono outline-none transition-all ${
                        extractYouTubeId(newMaterial.videoUrl)
                          ? "border-emerald-500 ring-2 ring-emerald-500/20"
                          : newMaterial.videoUrl && newMaterial.videoUrl.trim().length > 0
                          ? "border-rose-500 ring-2 ring-rose-500/20"
                          : "border-slate-200 focus:border-purple-500"
                      }`}
                    />
                    {extractYouTubeId(newMaterial.videoUrl) ? (
                      <Check size={16} className="absolute right-3 top-3 text-emerald-500" />
                    ) : newMaterial.videoUrl && newMaterial.videoUrl.trim().length > 0 ? (
                      <AlertTriangle size={16} className="absolute right-3 top-3 text-rose-500" />
                    ) : null}
                  </div>

                  {/* Real-time YouTube Validation Feedback & Preview */}
                  {(() => {
                    const ytId = extractYouTubeId(newMaterial.videoUrl);
                    if (ytId) {
                      return (
                        <div className="p-3 bg-white border border-emerald-200 rounded-xl space-y-2 mt-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-emerald-700 flex items-center gap-1">
                              <Check size={13} />
                              <span>Vidéo YouTube Validée (ID: {ytId})</span>
                            </span>
                            <span className="text-[10px] text-slate-400">Lecteur Embed YouTube</span>
                          </div>
                          <div className="w-full rounded-lg overflow-hidden bg-black border border-slate-200 shadow-xs">
                            <iframe
                              src={getYouTubeEmbedUrl(newMaterial.videoUrl)}
                              title="Aperçu vidéo YouTube"
                              className="w-full aspect-video rounded-lg shadow-md border-0"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          </div>
                        </div>
                      );
                    }
                    if (newMaterial.videoUrl && newMaterial.videoUrl.trim().length > 0) {
                      return (
                        <p className="text-[11px] font-semibold text-rose-600 flex items-center gap-1 mt-1">
                          <AlertTriangle size={13} />
                          <span>Format de lien YouTube non reconnu. Exemples valides : https://www.youtube.com/watch?v=... ou https://youtu.be/...</span>
                        </p>
                      );
                    }
                    return (
                      <p className="text-[10px] text-slate-500 italic mt-1">
                        Saisissez le lien complet d'une vidéo YouTube (ex: https://www.youtube.com/watch?v=... ou https://youtu.be/...).
                      </p>
                    );
                  })()}
                </div>
              </div>
            ) : (
              /* Visual File Drag and Drop Zone for Non-Video Files */
              <div className="space-y-1 text-left">
                <label className="block font-bold text-gray-500 uppercase">
                  {editingCourse ? "Téléverser un nouveau fichier pour remplacer l'actuel" : "Pièce jointe du document académique"}
                </label>
                
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleFileImport(file);
                  }}
                  onClick={() => document.getElementById("academic-file-upload")?.click()}
                  className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center space-y-2 bg-slate-50/50 hover:bg-slate-50 ${
                    dragActive ? "border-[#10B981] bg-emerald-50/10" : "border-gray-300 hover:border-gray-400"
                  }`}
                >
                  <input
                    id="academic-file-upload"
                    type="file"
                    className="hidden"
                    accept={
                      newMaterial.fileType === "pdf" ? ".pdf,application/pdf" :
                      newMaterial.fileType === "png" ? ".png,image/png" :
                      newMaterial.fileType === "jpg" ? ".jpg,.jpeg,image/jpeg" :
                      newMaterial.fileType === "webp" ? ".webp,image/webp" :
                      newMaterial.fileType === "txt" ? ".txt,text/plain" :
                      newMaterial.fileType === "py" ? ".py,text/x-python" :
                      ".pdf,.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp,.txt,.py,.mp4,video/mp4"
                    }
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        // Vérification si le fichier est vide (0 octet)
                        if (file.size === 0) {
                          const emptyMsg = "Erreur : Le fichier sélectionné est vide ou illisible (problème de lecture du disque externe). Veuillez réessayer.";
                          try { alert(emptyMsg); } catch (_) {}
                          showFeedback(emptyMsg, "error");
                          setSelectedFile(null);
                          e.target.value = ""; // Réinitialiser l'input file
                          return;
                        }
                        handleFileImport(file);
                      }
                      e.target.value = "";
                    }}
                  />
                  
                  <Upload size={32} className="text-gray-400 group-hover:text-gray-600 transition-colors" />
                  
                  <div className="space-y-1">
                    <p className="font-semibold text-[#0F1E36] text-[11px]">
                      Glissez-déposez votre document ici, ou <span className="text-[#10B981] hover:underline">parcourez</span>
                    </p>
                    <p className="text-[10px] text-gray-400 leading-normal">
                      Formats autorisés : PDF (.pdf), Images (.png, .jpg, .jpeg, .webp), Script Python (.py), Fichier Texte (.txt)
                    </p>
                  </div>
                </div>

                {/* Selected File Status Banner & Image Preview */}
                {selectedFile && (
                  <div className="space-y-2 mt-2">
                    <div className="flex items-center justify-between p-3 bg-emerald-50/50 border border-emerald-100 rounded-xl">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-2 bg-emerald-500/10 text-emerald-600 rounded-lg shrink-0">
                          <FileText size={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-800 text-[11px] truncate" title={selectedFile.name}>
                            {selectedFile.name}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • {selectedFile.name.split('.').pop()?.toUpperCase()}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          setNewMaterial({
                            ...newMaterial,
                            attachmentName: "",
                            textContent: "",
                            solutionCode: "",
                            fileData: ""
                          });
                        }}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-all cursor-pointer"
                        title="Retirer le fichier"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {/* Real-time Image Preview in Admin Console */}
                    {(newMaterial.fileType === "png" || newMaterial.fileType === "jpg" || newMaterial.fileType === "webp" || selectedFile.type.startsWith("image/")) && (
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-1">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Aperçu de l'image importée</p>
                        <div className="max-h-48 overflow-hidden flex items-center justify-center bg-white rounded-lg border border-slate-200 p-1">
                          <img
                            src={newMaterial.fileData || URL.createObjectURL(selectedFile)}
                            alt="Aperçu document"
                            className="max-h-44 object-contain rounded-md"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Collapsible / Optional Advanced Fields */}
            <details className="text-left bg-gray-50/50 p-2.5 rounded-xl border border-gray-100 space-y-2">
              <summary className="text-[10px] font-bold text-gray-500 cursor-pointer hover:text-gray-700 select-none uppercase tracking-wide flex items-center gap-1">
                <span>⚙️ Optionnel : Ajuster les liens et noms de fichiers manuellement</span>
              </summary>
              <div className="pt-2 space-y-2.5">
                <div className="space-y-1">
                  <label className="block font-bold text-gray-400 uppercase text-[9px]">Lien interactif média (mp4 / pdf / txt)</label>
                  <input 
                    type="text" 
                    placeholder="Lien de la vidéo (ou vide pour exemple)"
                    value={newMaterial.videoUrl}
                    onChange={(e) => setNewMaterial({ ...newMaterial, videoUrl: e.target.value })}
                    className="w-full text-xs p-1.5 bg-white border border-gray-200 rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-gray-400 uppercase text-[9px]">Nom de la pièce jointe téléchargeable</label>
                  <input 
                    type="text" 
                    placeholder="Ex : Memento_Bac_2026.pdf"
                    value={newMaterial.attachmentName}
                    onChange={(e) => setNewMaterial({ ...newMaterial, attachmentName: e.target.value })}
                    className="w-full text-xs p-1.5 bg-white border border-gray-200 rounded"
                  />
                </div>
              </div>
            </details>

            {newMaterial.fileType === "py" && (
              <div className="space-y-1 bg-violet-50/50 p-3 rounded-lg border border-violet-150 text-left">
                <label className="block font-bold text-violet-750 uppercase text-[10px] tracking-wide">🐍 Script Python (.py) de Résolution</label>
                <textarea 
                  rows={6}
                  placeholder="def factorielle(n): ... # Votre code Python ici"
                  value={newMaterial.solutionCode}
                  onChange={(e) => setNewMaterial({ ...newMaterial, solutionCode: e.target.value })}
                  className="w-full text-xs font-mono h-32 p-3 bg-white border border-violet-200 rounded focus:outline-hidden"
                />
                <span className="text-[9px] text-violet-500 italic block mt-1">
                  L'élève disposera d'un bouton d'exécution lié à l'éditeur / compilateur interactif en ligne.
                </span>
              </div>
            )}

            {newMaterial.fileType === "txt" && (
              <div className="space-y-1 bg-blue-50/50 p-3 rounded-lg border border-blue-150 text-left">
                <label className="block font-bold text-blue-750 uppercase text-[10px] tracking-wide">📝 Correction et Explications (.txt)</label>
                <textarea 
                  rows={6}
                  placeholder="Saisissez les étapes textuelles de l'exercice..."
                  value={newMaterial.textContent}
                  onChange={(e) => setNewMaterial({ ...newMaterial, textContent: e.target.value })}
                  className="w-full text-xs h-32 p-3 bg-white border border-blue-200 rounded focus:outline-hidden"
                />
              </div>
            )}

            <div className="space-y-4 pb-2 text-left">
              <AccessTierSelector
                selectedTiers={newMaterial.targetTiers}
                onChange={(updatedTiers) => {
                  const audienceLabels = updatedTiers.map((t) => STUDENT_TIERS[t]?.label || t);
                  setNewMaterial({
                    ...newMaterial,
                    targetTiers: updatedTiers,
                    targetAudience: audienceLabels,
                    isPremium: !updatedTiers.includes('FREEMIUM')
                  });
                }}
                label="Tarif / Audience visée (Cocher les catégories autorisées)"
              />

              <div className="space-y-1.5">
                <label className="block font-bold text-gray-700 text-xs flex items-center gap-1.5">
                  <Calendar size={14} className="text-[#10B981]" />
                  <span>Période académique / Sous-menu</span>
                  <span className="text-[9px] bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded font-extrabold uppercase ml-auto">Dynamique</span>
                </label>
                <select
                  value={newMaterial.trimestre}
                  onChange={(e) => setNewMaterial({ ...newMaterial, trimestre: e.target.value })}
                  className="w-full text-xs px-3.5 py-2.5 bg-slate-50/70 hover:bg-white border border-slate-200 rounded-xl shadow-2xs font-semibold text-gray-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#10B981]/20 focus:border-[#10B981] transition-all cursor-pointer"
                >
                  {getSubMenuOptionsForType(newMaterial.contentType).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              {editingCourse && (
                <button 
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.removeItem("zed_editing_doc");
                      localStorage.removeItem("zed_editing_doc_id");
                      sessionStorage.removeItem("edit_course_data");
                    } catch (e) {}
                    setEditingCourse(null);
                    setIsExistingFileRemoved(false);
                    setSelectedFile(null);
                    handleSubTabClick("courses-history");
                    window.location.hash = "#/admin/gestion-docs";
                  }}
                  className="w-full sm:w-1/3 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-2 text-xs"
                >
                  <X size={15} />
                  <span>Annuler</span>
                </button>
              )}
              <button 
                type="submit"
                className={`w-full ${editingCourse ? "sm:w-2/3 bg-blue-600 hover:bg-blue-700 shadow-blue-600/20" : "bg-[#10B981] hover:bg-[#0da673] shadow-[#10B981]/20"} py-3 text-white font-bold rounded-xl uppercase tracking-wider cursor-pointer shadow-md transition-all flex items-center justify-center gap-2 text-xs`}
              >
                {editingCourse ? (
                  <>
                    <Save size={16} />
                    <span>ENREGISTRER LES MODIFICATIONS</span>
                  </>
                ) : (
                  <>
                    <Upload size={16} />
                    <span>Intégrer au programme académique</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* VIEWPORT 3AB: QUIZZES UPLOAD & AI EXTRACTION */}
      {activeSubTab === "quizzes-upload" && (
        <motion.div
          key="quizzes-upload"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="space-y-6 max-w-4xl mx-auto"
        >
          {/* Header with Mode Switcher */}
          <div className="border border-slate-100 rounded-2xl p-5 bg-white text-left flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-xs">
            <div className="space-y-1">
              <h3 className="font-extrabold text-[#0F1E36] text-base flex items-center gap-2">
                <HelpCircle className="text-[#10B981]" size={18} />
                Générateur & Concepteur de Quiz Interactifs
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Créez et configurez des évaluations interactives (QCM) avec barème, énoncés, options de réponse, explications pédagogiques et ciblage par filières.
              </p>
            </div>

            {/* Preview Toggle Button */}
            <div className="flex items-center gap-2 shrink-0 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setIsPreviewQuizActive(false);
                  window.location.hash = "#/admin/quiz";
                }}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  !isPreviewQuizActive
                    ? "bg-white text-[#0F1E36] shadow-xs"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                <Edit size={13} />
                Mode Édition
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewSelectedAnswers({});
                  setPreviewSubmitted(false);
                  setPreviewScore(0);
                  setIsPreviewQuizActive(true);
                  window.location.hash = "#/admin/quiz/preview";
                }}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  isPreviewQuizActive
                    ? "bg-[#10B981] text-white shadow-xs"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                <Eye size={13} />
                Aperçu étudiant ({newQuizQuestions.length} Q)
              </button>
            </div>
          </div>

          {isPreviewQuizActive ? (
            <div className="space-y-6 text-left">
              {/* Alert Mode active */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs text-amber-800 font-medium">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                  </span>
                  <span><strong>Mode Prévisualisation Actif</strong> — Testez l'évaluation comme si vous étiez un élève. Vos réponses ne seront pas enregistrées.</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsPreviewQuizActive(false);
                    window.location.hash = "#/admin/quiz";
                  }}
                  className="px-2.5 py-1 bg-white border border-amber-200 hover:bg-amber-100 text-amber-900 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                >
                  Retour à l'édition
                </button>
              </div>

              {/* Quiz Info card */}
              <div className="border border-slate-100 rounded-2xl p-6 bg-white space-y-4 shadow-xs">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 font-bold text-[10px] uppercase tracking-wider rounded-full">
                      {newQuizDifficulty}
                    </span>
                    <h2 className="font-extrabold text-lg text-[#0F1E36]">
                      {newQuizTitle || "Quiz interactif sans titre"}
                    </h2>
                    <p className="text-xs text-gray-400 font-semibold">
                      Niveau ciblé : {newQuizGrade} • Filière : {newQuizSection}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Barème Total</p>
                    <p className="text-xl font-black text-[#0F1E36]">{newQuizScore} <span className="text-xs text-gray-500 font-normal">pts</span></p>
                  </div>
                </div>

                {/* Progress bar / Answers indicator */}
                {(() => {
                  const answeredCount = Object.keys(previewSelectedAnswers).length;
                  const totalCount = newQuizQuestions.length;
                  const percent = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0;
                  return (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-gray-500 font-semibold">
                        <span>Progression : {answeredCount} sur {totalCount} questions répondues</span>
                        <span>{percent}%</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-[#10B981] h-full transition-all duration-300"
                          style={{ width: `${percent}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Score Results Card when submitted */}
              {previewSubmitted && (() => {
                const correctCount = newQuizQuestions.filter(
                  (q) => previewSelectedAnswers[q.id] === q.correctAnswerIndex
                ).length;
                const totalCount = newQuizQuestions.length;
                const finalRatio = totalCount > 0 ? (correctCount / totalCount) : 0;
                const computed = (finalRatio * newQuizScore).toFixed(1);
                const scorePercent = Math.round(finalRatio * 100);
                
                let feedbackTitle = "Peut mieux faire !";
                let feedbackDesc = "Examinez les explications sous chaque question pour bien comprendre vos erreurs et progressez.";
                let feedbackBg = "bg-red-50 text-red-800 border-red-100";
                
                if (scorePercent >= 85) {
                  feedbackTitle = "Excellent travail !";
                  feedbackDesc = "Vous maîtrisez parfaitement ce sujet. Vos questions de quiz sont rigoureuses et prêtes à être publiées.";
                  feedbackBg = "bg-emerald-50 text-emerald-800 border-emerald-100";
                } else if (scorePercent >= 50) {
                  feedbackTitle = "Bon résultat !";
                  feedbackDesc = "La majorité des réponses sont correctes. Ajustez les dernières notions pour viser le sans-faute.";
                  feedbackBg = "bg-blue-50 text-blue-800 border-blue-100";
                }

                return (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={`border rounded-2xl p-5 ${feedbackBg} flex flex-col md:flex-row items-center gap-5`}
                  >
                    <div className="w-20 h-20 rounded-full bg-white flex flex-col items-center justify-center border-4 border-current shadow-xs shrink-0">
                      <span className="text-xl font-black">{Math.round(Number(computed))}</span>
                      <span className="text-[10px] font-bold text-gray-400 uppercase">/ {newQuizScore}</span>
                    </div>
                    <div className="space-y-1 text-center md:text-left">
                      <h4 className="font-extrabold text-sm">{feedbackTitle} ({scorePercent}%)</h4>
                      <p className="text-xs opacity-90 leading-relaxed max-w-xl">{feedbackDesc}</p>
                      <div className="flex flex-wrap gap-2 pt-2 justify-center md:justify-start">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewSelectedAnswers({});
                            setPreviewSubmitted(false);
                            setPreviewScore(0);
                          }}
                          className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-[#0F1E36] text-[11px] font-bold rounded-lg transition-all"
                        >
                          Recommencer le test
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsPreviewQuizActive(false);
                            window.location.hash = "#/admin/quiz";
                          }}
                          className="px-3 py-1 bg-[#0F1E36] hover:bg-slate-800 text-white text-[11px] font-bold rounded-lg transition-all"
                        >
                          Retourner à l'édition & Publier
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })()}

              {/* Questions Render */}
              <div className="space-y-5">
                {newQuizQuestions.map((q, qIdx) => {
                  const selectedIdx = previewSelectedAnswers[q.id];
                  const isCorrect = selectedIdx === q.correctAnswerIndex;
                  
                  return (
                    <div
                      key={q.id}
                      className={`border rounded-2xl p-5 bg-white transition-all space-y-4 shadow-2xs ${
                        previewSubmitted
                          ? isCorrect
                            ? "border-emerald-200 bg-emerald-50/5"
                            : "border-red-200 bg-red-50/5"
                          : "border-slate-100 hover:border-slate-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                            Question {qIdx + 1}
                          </span>
                          <h4 className="font-bold text-[#0F1E36] text-sm">
                            {q.questionText || "Énoncé de question vide"}
                          </h4>
                        </div>
                        {previewSubmitted && (
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            isCorrect ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                          }`}>
                            {isCorrect ? "Correct" : "Incorrect"}
                          </span>
                        )}
                      </div>

                      {/* Options Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {q.options.map((opt, oIdx) => {
                          const isOptionSelected = selectedIdx === oIdx;
                          const isCurrentCorrect = q.correctAnswerIndex === oIdx;
                          
                          let optStyle = "border-slate-200 hover:bg-slate-50";
                          if (isOptionSelected) {
                            optStyle = "border-indigo-600 bg-indigo-50/20 ring-1 ring-indigo-600";
                          }
                          
                          if (previewSubmitted) {
                            if (isCurrentCorrect) {
                              optStyle = "border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold ring-1 ring-emerald-500";
                            } else if (isOptionSelected && !isCorrect) {
                              optStyle = "border-red-500 bg-red-50 text-red-900 font-semibold ring-1 ring-red-500";
                            } else {
                              optStyle = "border-slate-200 opacity-60";
                            }
                          }

                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={previewSubmitted}
                              onClick={() => {
                                setPreviewSelectedAnswers(prev => ({
                                  ...prev,
                                  [q.id]: oIdx
                                }));
                              }}
                              className={`w-full p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${optStyle}`}
                            >
                              <div className="flex items-center gap-2.5">
                                <span className={`w-6 h-6 rounded-lg text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                  isOptionSelected 
                                    ? "bg-indigo-600 text-white" 
                                    : previewSubmitted && isCurrentCorrect
                                      ? "bg-emerald-600 text-white"
                                      : "bg-slate-100 text-[#0F1E36]"
                                }`}>
                                  {String.fromCharCode(65 + oIdx)}
                                </span>
                                <span className="font-medium leading-relaxed">{opt || "Option vide"}</span>
                              </div>
                              
                              {/* Icon feedback */}
                              <div className="shrink-0">
                                {isOptionSelected && !previewSubmitted && (
                                  <div className="w-2.5 h-2.5 rounded-full bg-indigo-600"></div>
                                )}
                                {previewSubmitted && isCurrentCorrect && (
                                  <Check className="text-emerald-600" size={14} />
                                )}
                                {previewSubmitted && isOptionSelected && !isCorrect && (
                                  <span className="text-red-600 font-black text-xs">✕</span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Explanation box */}
                      {previewSubmitted && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs text-gray-600 leading-relaxed"
                        >
                          <p className="font-bold text-[#0F1E36] mb-1 flex items-center gap-1.5">
                            💡 Explication Pédagogique
                          </p>
                          <p className="font-medium">
                            {q.explanation ? q.explanation : "Aucune explication spécifique n'a été rédigée pour cette question."}
                          </p>
                        </motion.div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Submit / Finish testing */}
              {!previewSubmitted && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewSubmitted(true);
                  }}
                  className="w-full py-3 bg-[#0F1E36] hover:bg-slate-800 text-white font-extrabold rounded-xl uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer text-xs animate-fade-in"
                >
                  <Check size={16} />
                  Valider et corriger le test
                </button>
              )}
            </div>
          ) : (
            <div className="w-full">
              {/* Manual Configuration & Editing List (Full Width) */}
              <form onSubmit={handlePublishCustomQuiz} className="w-full space-y-6">
                {/* General Config parameters */}
                <div className="border border-slate-100 rounded-2xl p-5 sm:p-6 bg-white space-y-5 shadow-xs text-left">
                  <h4 className="font-bold text-[#0F1E36] text-xs uppercase tracking-wide border-b border-slate-100 pb-2 flex items-center gap-2">
                    <span>⚙️</span>
                    <span>Configuration Générale du Quiz</span>
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                    {/* Chapter Input with Autocomplete */}
                    <div className="md:col-span-1">
                      <AutoCompleteInput
                        label="CHAPITRE ASSOCIÉ"
                        value={newQuizChapter}
                        onChange={(val) => {
                          setNewQuizChapter(val);
                          setIsQuizValidated(false);
                        }}
                        options={Array.from(new Set(quizzes.map(q => String(q.chapterTitle || q.chapter || '').trim()).filter(Boolean)))}
                        placeholder="ex: Chapitre 1: Structures de données"
                        icon={<BookOpen size={12} className="text-[#10B981]" />}
                        helperText="Optionnel - Permet de regrouper et filtrer les quiz"
                      />
                    </div>

                    {/* Quiz Title with Autocomplete */}
                    <div className="md:col-span-2">
                      <AutoCompleteInput
                        label="TITRE DE L'ÉVALUATION / QUIZ"
                        required
                        value={newQuizTitle}
                        onChange={(val) => {
                          setNewQuizTitle(val);
                          setIsQuizValidated(false);
                        }}
                        options={Array.from(new Set(quizzes.map(q => String(q.title || '').trim()).filter(Boolean)))}
                        placeholder="ex: Devoir : Algorithmes récursifs et récursion mutuelle"
                        icon={<Sparkles size={12} className="text-[#10B981]" />}
                        onSelectOption={(selectedTitle) => {
                          const matchingQuiz = quizzes.find(q => String(q.title || '').trim() === selectedTitle.trim());
                          if (matchingQuiz) {
                            if (matchingQuiz.chapterTitle || matchingQuiz.chapter) setNewQuizChapter(matchingQuiz.chapterTitle || matchingQuiz.chapter);
                            if (matchingQuiz.grade) setNewQuizGrade(matchingQuiz.grade);
                            if (matchingQuiz.section) setNewQuizSection(matchingQuiz.section);
                            if (matchingQuiz.difficulty) setNewQuizDifficulty(matchingQuiz.difficulty);
                            if (matchingQuiz.score) setNewQuizScore(matchingQuiz.score);
                            if (matchingQuiz.trimestre) setNewQuizTrimester(matchingQuiz.trimestre);
                            if (matchingQuiz.isPremium !== undefined) setNewQuizIsPremium(matchingQuiz.isPremium);
                          }
                        }}
                      />
                    </div>

                    {/* Level / Grade Selection as Multi-Select Checkboxes */}
                    <div className="md:col-span-3">
                      <LevelCheckboxGroup
                        value={newQuizGrade}
                        onChange={(selected, formattedStr) => {
                          setIsQuizValidated(false);
                          setNewQuizGrade(formattedStr || 'Tous les niveaux');
                        }}
                        idPrefix="quiz-level-check"
                      />
                    </div>

                    {/* Section / Classes as Checklist */}
                    <div className="md:col-span-2">
                      <BranchCheckboxGroup
                        value={newQuizSection}
                        onChange={(selected, formattedStr) => {
                          setIsQuizValidated(false);
                          setNewQuizSection(formattedStr || 'Tous');
                        }}
                        idPrefix="quiz-section-check"
                      />
                    </div>

                    {/* Difficulty level */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">
                        Niveau de Difficulté
                      </label>
                      <select
                        value={newQuizDifficulty}
                        onChange={(e) => { setNewQuizDifficulty(e.target.value as any); setIsQuizValidated(false); }}
                        className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-semibold focus:ring-1 focus:ring-[#10B981] focus:outline-none bg-white"
                      >
                        <option value="Debutant">Débutant (Facile)</option>
                        <option value="Intermediaire">Intermédiaire (Standard)</option>
                        <option value="Avance">Avancé (Difficile)</option>
                      </select>
                    </div>

                    {/* Score global */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">
                        Barème / Score Maximum
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={newQuizScore}
                        onChange={(e) => { setNewQuizScore(Number(e.target.value)); setIsQuizValidated(false); }}
                        className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-semibold focus:ring-1 focus:ring-[#10B981] focus:outline-none bg-white"
                      />
                    </div>

                    {/* Premium status / Access Tiers */}
                    <div className="md:col-span-2">
                      <AccessTierSelector
                        selectedTiers={newQuizAllowedTiers}
                        onChange={(updatedTiers) => {
                          setNewQuizAllowedTiers(updatedTiers);
                          setNewQuizIsPremium(!updatedTiers.includes('FREEMIUM'));
                          setIsQuizValidated(false);
                        }}
                        label="Catégories d'élèves autorisées pour ce Quiz"
                      />
                    </div>

                    {/* Trimester selection */}
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">
                        Période académique (Trimestre)
                      </label>
                      <select
                        value={newQuizTrimester}
                        onChange={(e) => { setNewQuizTrimester(e.target.value); setIsQuizValidated(false); }}
                        className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-semibold focus:ring-1 focus:ring-[#10B981] focus:outline-none bg-white"
                      >
                        <option value="1er trimestre">1er trimestre</option>
                        <option value="2eme trimestre">2eme trimestre</option>
                        <option value="3eme trimestre">3eme trimestre</option>
                        <option value="révision">révision</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Questions Management List */}
                <div className="border border-slate-100 rounded-2xl p-5 bg-white space-y-4 shadow-xs text-left">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <h4 className="font-bold text-[#0F1E36] text-xs uppercase tracking-wide">
                      📝 Questions du Quiz ({newQuizQuestions.length})
                    </h4>
                    <button
                      type="button"
                      onClick={handleAddQuestionManual}
                      className="px-2.5 py-1 bg-slate-50 border border-slate-200 text-[#0F1E36] hover:bg-slate-100 font-bold text-[11px] rounded-lg flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <Plus size={11} />
                      Ajouter une question
                    </button>
                  </div>

                  <div className="space-y-5 max-h-[600px] overflow-y-auto pr-1">
                    {newQuizQuestions.map((q, qIdx) => {
                      const qType = q.questionType || "qcm";

                      return (
                        <div key={q.id} className="p-4 sm:p-5 border border-slate-200/90 rounded-2xl space-y-4 bg-white shadow-xs relative">
                          {/* Card Header: Question Number badge + TYPE DE QUESTION Selector + Delete button */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-[#10B981]/10 text-[#10B981] flex items-center justify-center text-xs font-extrabold shrink-0">
                                {qIdx + 1}
                              </span>
                              <span className="text-xs font-bold text-[#0F1E36]">Question {qIdx + 1}</span>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              {/* TYPE DE QUESTION dropdown */}
                              <div className="flex items-center gap-1.5 bg-slate-50 border border-[#CBD5E1] rounded-lg px-2.5 py-1 text-xs">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap">
                                  TYPE DE QUESTION :
                                </label>
                                <select
                                  value={qType}
                                  onChange={(e) => handleQuestionTypeChange(q.id, e.target.value as any)}
                                  className="font-bold text-[#0F1E36] bg-transparent focus:outline-none cursor-pointer text-xs"
                                >
                                  <option value="qcm">Choix multiples (QCM)</option>
                                  <option value="true_false">Vrai ou Faux</option>
                                  <option value="fill_blank">Texte à trous</option>
                                  <option value="matching">Association / Appariement</option>
                                  <option value="short_answer">Réponse courte / Rédaction</option>
                                </select>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleDeleteQuestionManual(q.id)}
                                className="text-red-500 hover:text-red-700 transition-colors p-1.5 bg-white border border-slate-200 shadow-2xs rounded-lg cursor-pointer shrink-0"
                                title="Supprimer la question"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          {/* Question Text / Statement Input */}
                          <div className="space-y-1 text-xs">
                            <label className="block font-bold text-gray-500 uppercase text-[9px] tracking-wider">
                              {qType === "fill_blank" 
                                ? "Énoncé de la question (avec crochets [mot] pour indiquer les trous à remplir)" 
                                : "Énoncé de la question"}
                            </label>
                            <input
                              type="text"
                              required
                              value={q.questionText}
                              onChange={(e) => handleUpdateQuestionManual(q.id, "questionText", e.target.value)}
                              placeholder={
                                qType === "fill_blank"
                                  ? "ex: Le processeur est l'unité de [calcul] principale de l'ordinateur."
                                  : qType === "matching"
                                  ? "ex: Associez chaque composant matériel à sa fonction correspondante :"
                                  : qType === "short_answer"
                                  ? "ex: Expliquez le principe du hachage et son rôle dans la sécurité des mots de passe."
                                  : "Saisissez l'énoncé de la question ici..."
                              }
                              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-semibold bg-white focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                            />
                            {qType === "fill_blank" && (
                              <p className="text-[10px] text-emerald-700 font-medium pt-0.5">
                                💡 Indiquez les mots à faire compléter entre crochets, ex: <code className="bg-emerald-50 px-1 py-0.5 rounded font-mono text-[9px]">Un réseau [local] interconnecte des ordinateurs.</code>
                              </p>
                            )}
                          </div>

                          {/* Dynamic Form Layout per Question Type */}

                          {/* 1. QCM */}
                          {qType === "qcm" && (
                            <div className="space-y-3 pt-1">
                              <div className="flex items-center justify-between">
                                <label className="block font-bold text-gray-500 uppercase text-[9px] tracking-wider">
                                  Options de réponse (Min. 2 — {q.options.length} configurée{q.options.length > 1 ? 's' : ''})
                                </label>
                                <span className="text-[10px] text-slate-400 font-medium">
                                  {q.options.length <= 2 ? "Minimum 2 options atteint" : `${q.options.length} options disponibles`}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                {q.options.map((opt, oIdx) => (
                                  <div key={oIdx} className="space-y-1 bg-slate-50/70 p-2.5 rounded-xl border border-[#CBD5E1]/80 shadow-2xs hover:border-slate-400 transition-colors">
                                    <div className="flex items-center justify-between">
                                      <label className="block font-bold text-[#0F1E36] uppercase text-[9px] flex items-center gap-1.5">
                                        <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[9px] font-extrabold">
                                          {String.fromCharCode(65 + oIdx)}
                                        </span>
                                        Option {String.fromCharCode(65 + oIdx)}
                                      </label>
                                      {q.options.length > 2 && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveOptionManual(q.id, oIdx)}
                                          className="text-red-400 hover:text-red-600 hover:bg-red-50 p-1 rounded-md transition-colors cursor-pointer"
                                          title={`Supprimer l'Option ${String.fromCharCode(65 + oIdx)}`}
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      )}
                                    </div>
                                    <input
                                      type="text"
                                      required
                                      value={opt}
                                      onChange={(e) => {
                                        const newOpts = [...q.options];
                                        newOpts[oIdx] = e.target.value;
                                        handleUpdateQuestionManual(q.id, "options", newOpts);
                                      }}
                                      placeholder={`Option ${String.fromCharCode(65 + oIdx)} de réponse...`}
                                      className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-lg font-semibold bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                                    />
                                  </div>
                                ))}
                              </div>

                              <div className="pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleAddOptionManual(q.id)}
                                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold text-[11px] rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-3xs"
                                >
                                  <Plus size={12} />
                                  <span>+ Ajouter une option</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {/* 2. Vrai ou Faux */}
                          {qType === "true_false" && (
                            <div className="space-y-3 pt-1">
                              <label className="block font-bold text-gray-500 uppercase text-[9px] tracking-wider">
                                Propositions fixes (Vrai / Faux)
                              </label>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Option A</span>
                                  <input
                                    type="text"
                                    readOnly
                                    disabled
                                    value="Vrai"
                                    className="w-full px-3 py-1.5 bg-slate-100 border border-slate-300 rounded-lg font-bold text-slate-700 cursor-not-allowed"
                                  />
                                </div>
                                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Option B</span>
                                  <input
                                    type="text"
                                    readOnly
                                    disabled
                                    value="Faux"
                                    className="w-full px-3 py-1.5 bg-slate-100 border border-slate-300 rounded-lg font-bold text-slate-700 cursor-not-allowed"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          {/* 3. Texte à trous */}
                          {qType === "fill_blank" && (
                            <div className="space-y-3 pt-1">
                              <div className="flex items-center justify-between">
                                <label className="block font-bold text-gray-500 uppercase text-[9px] tracking-wider">
                                  Réponses attendues pour les trous
                                </label>
                                <button
                                  type="button"
                                  onClick={() => handleAddGapAnswer(q.id)}
                                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[10px] rounded-lg flex items-center gap-1 border border-emerald-200 cursor-pointer"
                                >
                                  <Plus size={10} />
                                  Ajouter un trou / réponse
                                </button>
                              </div>

                              <div className="space-y-2">
                                {(q.correctAnswers || [""]).map((gapVal, gapIdx) => (
                                  <div key={gapIdx} className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                                    <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                                      {gapIdx + 1}
                                    </span>
                                    <input
                                      type="text"
                                      value={gapVal}
                                      onChange={(e) => handleUpdateGapAnswer(q.id, gapIdx, e.target.value)}
                                      placeholder={`Réponse attendue pour le trou #${gapIdx + 1}...`}
                                      className="flex-1 px-3 py-1.5 border border-[#CBD5E1] rounded-lg font-semibold bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                                    />
                                    {(q.correctAnswers || []).length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveGapAnswer(q.id, gapIdx)}
                                        className="text-red-400 hover:text-red-600 p-1 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                        title="Supprimer cette réponse attendue"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 4. Association / Appariement */}
                          {qType === "matching" && (
                            <div className="space-y-3 pt-1">
                              <div className="flex items-center justify-between">
                                <label className="block font-bold text-gray-500 uppercase text-[9px] tracking-wider">
                                  Paires d'association (Min. 2)
                                </label>
                                <button
                                  type="button"
                                  onClick={() => handleAddMatchingPair(q.id)}
                                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[10px] rounded-lg flex items-center gap-1 border border-emerald-200 cursor-pointer"
                                >
                                  <Plus size={10} />
                                  Ajouter une paire
                                </button>
                              </div>

                              <div className="space-y-2.5">
                                {(q.pairs || [{ left: "", right: "" }, { left: "", right: "" }]).map((pair, pIdx) => (
                                  <div key={pIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 items-center">
                                    <div className="sm:col-span-5 space-y-1">
                                      <label className="text-[9px] font-bold text-slate-500 uppercase block">Élément {pIdx + 1}</label>
                                      <input
                                        type="text"
                                        value={pair.left}
                                        onChange={(e) => handleUpdateMatchingPair(q.id, pIdx, "left", e.target.value)}
                                        placeholder="ex: CPU / Ram / Algorithme..."
                                        className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-lg font-semibold bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                                      />
                                    </div>
                                    <div className="sm:col-span-1 flex justify-center items-center text-slate-400 font-bold text-xs pt-3 sm:pt-4">
                                      ⇄
                                    </div>
                                    <div className="sm:col-span-5 space-y-1">
                                      <label className="text-[9px] font-bold text-slate-500 uppercase block">Correspondance {pIdx + 1}</label>
                                      <input
                                        type="text"
                                        value={pair.right}
                                        onChange={(e) => handleUpdateMatchingPair(q.id, pIdx, "right", e.target.value)}
                                        placeholder="ex: Processeur / Mémoire..."
                                        className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-lg font-semibold bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                                      />
                                    </div>
                                    <div className="sm:col-span-1 flex justify-end items-center pt-3 sm:pt-4">
                                      {(q.pairs || []).length > 2 && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveMatchingPair(q.id, pIdx)}
                                          className="text-red-400 hover:text-red-600 p-1 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                          title="Supprimer cette paire"
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 5. Réponse courte / Rédaction */}
                          {qType === "short_answer" && (
                            <div className="space-y-2 pt-1">
                              <label className="block font-bold text-gray-500 uppercase text-[9px] tracking-wider">
                                CORRIGÉ TYPE / BARÈME DE NOTATION
                              </label>
                              <textarea
                                rows={3}
                                value={q.sampleAnswer || ""}
                                onChange={(e) => handleUpdateQuestionManual(q.id, "sampleAnswer", e.target.value)}
                                placeholder="Saisissez ici le corrigé type, les mots-clés attendus et les critères d'évaluation pour l'enseignant..."
                                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-medium text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                              />
                            </div>
                          )}

                          {/* Bottom Bar: Correct Answer dropdown (for QCM / True-False) + Explanation */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100">
                            {(qType === "qcm" || qType === "true_false") && (
                              <div className="space-y-1 md:col-span-1">
                                <label className="block font-bold text-gray-500 uppercase text-[9px] tracking-wider">
                                  Bonne Réponse
                                </label>
                                <select
                                  value={q.correctAnswerIndex >= (qType === "true_false" ? 2 : q.options.length) ? 0 : q.correctAnswerIndex}
                                  onChange={(e) => handleUpdateQuestionManual(q.id, "correctAnswerIndex", Number(e.target.value))}
                                  className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-lg font-semibold bg-white focus:outline-none text-xs"
                                >
                                  {qType === "true_false" ? (
                                    <>
                                      <option value={0}>Option A (Vrai)</option>
                                      <option value={1}>Option B (Faux)</option>
                                    </>
                                  ) : (
                                    q.options.map((_, optIdx) => (
                                      <option key={optIdx} value={optIdx}>
                                        Option {String.fromCharCode(65 + optIdx)}
                                      </option>
                                    ))
                                  )}
                                </select>
                              </div>
                            )}

                            {/* Explanation (strictly optional required={false}) */}
                            <div className={`space-y-1 ${qType === "qcm" || qType === "true_false" ? "md:col-span-2" : "md:col-span-3"}`}>
                              <label className="block font-bold text-gray-500 uppercase text-[9px] tracking-wider">
                                Explication pédagogique (Optionnelle)
                              </label>
                              <input
                                type="text"
                                required={false}
                                value={q.explanation || ""}
                                onChange={(e) => handleUpdateQuestionManual(q.id, "explanation", e.target.value)}
                                placeholder="Pourquoi cette réponse est correcte... (Optionnel)"
                                className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-lg font-semibold bg-white focus:outline-none focus:ring-1 focus:ring-[#10B981] text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Publish Action Section */}
                <div className="border border-slate-200/80 rounded-2xl p-5 bg-slate-50 text-left space-y-3">
                  <button
                    type="submit"
                    className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-extrabold rounded-xl uppercase tracking-wider transition-all flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg text-xs sm:text-sm cursor-pointer"
                  >
                    <Check size={18} />
                    <span>PUBLIER LE QUIZ INTERACTIF</span>
                  </button>
                  <p className="text-[11px] text-slate-500 font-medium text-center">
                    Cliquez sur « PUBLIER LE QUIZ INTERACTIF » pour enregistrer et rendre immédiatement le quiz accessible aux élèves.
                  </p>
                </div>
              </form>
            </div>
          )}

          {/* SECTION : HISTORIQUE ET GESTION DES QUIZ */}
          <div className="border border-slate-200 rounded-2xl p-6 bg-white shadow-xs space-y-5 text-left mt-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-extrabold text-[#0F1E36] text-base flex items-center gap-2">
                  <GraduationCap className="text-indigo-600" size={20} />
                  Historique & Gestion des Quiz
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Consultez, prévisualisez, modifiez ou supprimez les quiz interactifs enregistrés sur la plateforme.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold bg-[#0F1E36] text-white px-3 py-1 rounded-full uppercase tracking-wider">
                  {quizzes.length} Quiz disponible{quizzes.length > 1 ? "s" : ""}
                </span>
              </div>
            </div>

            {/* Filter & Search Bar (Multi-Select Checkboxes) */}
            <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/80 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="space-y-1">
                  <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wide !leading-tight">
                    <Search size={11} />
                    <span>Recherche par titre</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Rechercher par titre de quiz..."
                    value={quizSearchQuery}
                    onChange={(e) => setQuizSearchQuery(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none bg-white"
                  />
                </div>
                <MultiSelectCheckboxFilter
                  id="admin-quiz-filter-grade"
                  label="Niveau Scolaire"
                  placeholder="Tous les niveaux"
                  options={["1ère", "2ème", "3ème", "4ème"].map((g) => ({
                    value: g,
                    label: g,
                    count: quizzes.filter((q) => q.grade === g || (q.grade && q.grade.includes(g))).length
                  }))}
                  selectedValues={quizGradeFilter}
                  onChange={setQuizGradeFilter}
                />
                <MultiSelectCheckboxFilter
                  id="admin-quiz-filter-chapter"
                  label="Chapitre"
                  placeholder="Tous les chapitres"
                  options={Array.from(new Set(quizzes.map((q) => String(q.chapterTitle || q.chapter || "").trim()).filter(Boolean))).map((chap) => ({
                    value: chap,
                    label: chap,
                    count: quizzes.filter((q) => String(q.chapterTitle || q.chapter || "").trim() === chap).length
                  }))}
                  selectedValues={quizChapterFilter}
                  onChange={setQuizChapterFilter}
                />
              </div>
              {(quizSearchQuery.trim() || quizGradeFilter.length > 0 || quizChapterFilter.length > 0) && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-500">Filtres actifs :</span>
                    {quizGradeFilter.map((g) => (
                      <button
                        key={`qg-${g}`}
                        type="button"
                        onClick={() => setQuizGradeFilter((prev) => prev.filter((v) => v !== g))}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10.5px] font-semibold cursor-pointer"
                      >
                        <span>{g}</span>
                        <X size={10} />
                      </button>
                    ))}
                    {quizChapterFilter.map((ch) => (
                      <button
                        key={`qc-${ch}`}
                        type="button"
                        onClick={() => setQuizChapterFilter((prev) => prev.filter((v) => v !== ch))}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10.5px] font-semibold cursor-pointer"
                      >
                        <span>{ch}</span>
                        <X size={10} />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizSearchQuery("");
                      setQuizGradeFilter([]);
                      setQuizChapterFilter([]);
                    }}
                    className="text-rose-600 hover:text-rose-700 font-bold text-[11px] cursor-pointer"
                  >
                    Effacer les filtres
                  </button>
                </div>
              )}
            </div>

            {/* Quizzes List Table / Cards */}
            {(() => {
              const filteredQuizzes = quizzes.filter((q) => {
                const matchesQuery = !quizSearchQuery || (q.title || "").toLowerCase().includes(quizSearchQuery.toLowerCase());
                const matchesGrade = quizGradeFilter.length === 0 || quizGradeFilter.some((g) => q.grade === g || (q.grade && q.grade.includes(g)));
                const qChap = String(q.chapterTitle || q.chapter || "").trim();
                const matchesChapter = quizChapterFilter.length === 0 || quizChapterFilter.includes(qChap);
                return matchesQuery && matchesGrade && matchesChapter;
              });

              const totalPages = Math.ceil(filteredQuizzes.length / itemsPerPage) || 1;
              const startIndex = (currentPage - 1) * itemsPerPage;
              const paginatedQuizzes = filteredQuizzes.slice(startIndex, startIndex + itemsPerPage);

              return (
                <>
                  <div className="space-y-3 max-h-[650px] overflow-y-auto pr-1">
                    {filteredQuizzes.length === 0 ? (
                      <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 italic text-xs">
                        Aucun quiz trouvé dans la base de données.
                      </div>
                    ) : (
                      paginatedQuizzes.map((q) => (
                        <div
                          key={q.id}
                          className="p-4 border border-slate-200 rounded-2xl hover:border-emerald-500 transition-all bg-slate-50/60 hover:bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left shadow-2xs"
                        >
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {(q.chapterTitle || q.chapter) && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                                  📖 Chapitre: {q.chapterTitle || q.chapter}
                                </span>
                              )}
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] rounded-md font-bold uppercase">
                                {q.difficulty || "Moyen"}
                              </span>
                              <span className="text-[10px] bg-sky-50 text-sky-700 border border-sky-200 px-2 py-0.5 rounded-md font-bold">
                                {q.grade || "Tous les niveaux"}
                              </span>
                              {q.section && (
                                <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md font-bold">
                                  {q.section}
                                </span>
                              )}
                              <QuizBadgeTag badges={q.allowedBadges || q.categoriesAllowed || q.requiredBadge || q.allowedTiers || (q.isPremium ? 'ESSENTIEL' : 'FREEMIUM')} />
                            </div>

                            <h4 className="font-extrabold text-sm text-slate-900 leading-snug truncate">
                              {q.title}
                            </h4>

                            <div className="flex items-center gap-4 text-[11px] text-slate-500 font-medium flex-wrap">
                              <span>📝 {q.questions?.length || 0} questions</span>
                              <span>🎯 Barème : {q.score || 20} pts</span>
                              <span>📅 {q.createdAt ? new Date(q.createdAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "Récemment"}</span>
                              <span>✍️ {q.creatorName || "Professeur A-Zed"}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                            {/* Aperçu */}
                            <button
                              type="button"
                              onClick={() => handleOpenQuizPreview(q)}
                              className="px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl cursor-pointer transition-colors flex items-center gap-1.5"
                              title="Aperçu des questions du quiz"
                            >
                              <Eye size={13} />
                              <span>Aperçu</span>
                            </button>

                            {/* Modifier */}
                            <button
                              type="button"
                              onClick={() => handleStartEditQuiz(q)}
                              className="px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl cursor-pointer transition-colors flex items-center gap-1.5"
                              title="Modifier ce quiz"
                            >
                              <Edit size={13} />
                              <span>Modifier</span>
                            </button>

                            {/* Supprimer */}
                            <button
                              type="button"
                              onClick={() => handleDeleteQuizFromHistory(q.id)}
                              className="p-2 text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl cursor-pointer transition-colors"
                              title="Supprimer ce quiz"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* BARRE DE PAGINATION DYNAMIQUE */}
                  {filteredQuizzes.length > 0 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 mt-6 bg-white border border-gray-100 rounded-2xl shadow-xs">
                      <div className="flex items-center gap-3 text-sm text-gray-600">
                        <span>Afficher</span>
                        <select
                          value={itemsPerPage}
                          onChange={(e) => {
                            setItemsPerPage(Number(e.target.value));
                            setCurrentPage(1);
                          }}
                          className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl font-medium text-gray-700 outline-none cursor-pointer"
                        >
                          <option value={5}>5 quiz</option>
                          <option value={10}>10 quiz</option>
                          <option value={20}>20 quiz</option>
                          <option value={50}>50 quiz</option>
                        </select>
                        <span>sur <strong className="text-gray-900">{filteredQuizzes.length}</strong> quiz</span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap justify-center">
                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                          disabled={currentPage === 1}
                          className="px-3 py-1.5 text-sm font-medium text-gray-600 bg-gray-50 rounded-xl hover:bg-emerald-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                          Précédent
                        </button>

                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                          <button
                            type="button"
                            key={num}
                            onClick={() => setCurrentPage(num)}
                            className={`w-8 h-8 text-sm font-bold rounded-xl transition-all cursor-pointer ${
                              currentPage === num ? 'bg-emerald-600 text-white shadow-xs font-extrabold' : 'text-gray-600 hover:bg-gray-100'
                            }`}
                          >
                            {num}
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                          disabled={currentPage === totalPages}
                          className="px-3 py-1.5 text-sm font-medium text-gray-600 bg-gray-50 rounded-xl hover:bg-emerald-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                          Suivant
                        </button>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </motion.div>
      )}

      {/* VIEWPORT 3B: UPLOAD COURSES & LIVRES - HISTORY / GESTION DOCUMENTS */}
      {activeSubTab === "courses-history" && (
        <AdminDocs
          courses={courses}
          setCourses={setCourses}
          onRefresh={refreshData}
          onShowFeedback={showFeedback}
          onEditCourse={(course) => handleEditCourse(course)}
          onNavigateToUpload={() => {
            try {
              localStorage.removeItem("zed_editing_doc");
              localStorage.removeItem("zed_editing_doc_id");
              sessionStorage.removeItem("edit_course_data");
            } catch (e) {}
            setEditingCourse(null);
            setIsExistingFileRemoved(false);
            handleSubTabClick("courses-upload");
            window.location.hash = "#/admin/nouveau-doc";
          }}
        />
      )}

      {/* VIEWPORT 3BC: QUIZZES HISTORY & REVISION TIPS */}
      {activeSubTab === "quizzes-history" && (
        <motion.div
          key="quizzes-history"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="space-y-6 max-w-6xl mx-auto"
        >
          {editingQuiz ? (
            <>
              {/* MODAL DE PREVISUALISATION INTERACTIVE POUR L'ADMIN */}
              <AnimatePresence>
                {isPreviewOpen && (
                  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[100] overflow-y-auto">
                    <div className="fixed inset-0" onClick={() => setIsPreviewOpen(false)} />
                    <motion.div
                      initial={{ scale: 0.95, y: 15, opacity: 0 }}
                      animate={{ scale: 1, y: 0, opacity: 1 }}
                      exit={{ scale: 0.95, y: 15, opacity: 0 }}
                      transition={{ type: "spring", duration: 0.4 }}
                      className="bg-slate-50 rounded-3xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden text-left relative z-[101]"
                    >
                      {/* Top Dark Header */}
                      <div className="bg-[#0F1E36] text-white p-5 lg:p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="bg-indigo-600 text-white px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase animate-pulse flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full inline-block animate-ping"></span>
                              Aperçu Étudiant
                            </span>
                            <span className="text-slate-400 font-mono text-[11px]">Simulation interactive</span>
                          </div>
                          <h3 className="font-extrabold text-base md:text-lg uppercase tracking-wider flex items-center gap-2 text-indigo-200">
                            👁️ {editingQuizTitle || "Quiz sans titre"}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300 font-semibold">
                            <span>Niveau : {editingQuizGrade}</span>
                            <span>•</span>
                            <span>Filière : {editingQuizSection}</span>
                            <span>•</span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 uppercase text-[9px] font-extrabold">
                              {editingQuizDifficulty}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setIsPreviewOpen(false)}
                          className="absolute top-4 right-4 md:static p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition-all cursor-pointer"
                          title="Fermer l'aperçu"
                        >
                          <X size={16} />
                        </button>
                      </div>

                      {/* Sticky Score Banner */}
                      <div className="bg-white border-b border-slate-150 px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs">
                        <div className="flex items-center gap-4 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-500">Progrès :</span>
                            <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full font-bold">
                              {editingQuizQuestions.reduce((acc, _, idx) => acc + (previewChecked[idx] ? 1 : 0), 0)} / {editingQuizQuestions.length} validées
                            </span>
                          </div>
                          <div className="h-4 w-px bg-slate-200 hidden sm:block"></div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-500">Score de simulation :</span>
                            <span className="bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1">
                              <Award size={13} />
                              {editingQuizQuestions.reduce((acc, q, idx) => acc + (previewChecked[idx] && previewAnswers[idx] === q.correctAnswerIndex ? 1 : 0), 0)} / {editingQuizQuestions.length} correct
                            </span>
                          </div>
                        </div>

                        {/* Visual Progress Bar */}
                        <div className="w-full sm:w-48 bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-indigo-600 h-full transition-all duration-300"
                            style={{
                              width: `${editingQuizQuestions.length > 0 ? (editingQuizQuestions.reduce((acc, _, idx) => acc + (previewChecked[idx] ? 1 : 0), 0) / editingQuizQuestions.length) * 100 : 0}%`
                            }}
                          />
                        </div>
                      </div>

                      {/* Scrollable Questions list */}
                      <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50 max-h-[60vh]">
                        {editingQuizQuestions.length === 0 ? (
                          <div className="text-center py-12 text-slate-400 italic">
                            Aucune question n'a été configurée pour le moment. Ajoutez des questions dans l'éditeur pour les tester ici.
                          </div>
                        ) : (
                          editingQuizQuestions.map((q, idx) => {
                            const isChecked = previewChecked[idx];
                            const selectedOptIdx = previewAnswers[idx];
                            const isCorrect = isChecked && selectedOptIdx === q.correctAnswerIndex;

                            return (
                              <div
                                key={q.id || idx}
                                className={`bg-white border transition-all rounded-2xl p-5 space-y-4 shadow-2xs ${
                                  isChecked
                                    ? isCorrect
                                      ? "border-emerald-200 bg-emerald-50/10 shadow-emerald-50/50"
                                      : "border-rose-200 bg-rose-50/10 shadow-rose-50/50"
                                    : selectedOptIdx !== undefined
                                    ? "border-indigo-200 ring-1 ring-indigo-100"
                                    : "border-slate-200"
                                }`}
                              >
                                {/* Question Header */}
                                <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
                                  <span className="px-2.5 py-1 bg-slate-100 text-slate-700 text-[10px] rounded-md font-mono font-bold">
                                    QUESTION {idx + 1} SUR {editingQuizQuestions.length}
                                  </span>
                                  {isChecked ? (
                                    isCorrect ? (
                                      <span className="flex items-center gap-1 text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-extrabold uppercase">
                                        <Check size={11} /> Correct
                                      </span>
                                    ) : (
                                      <span className="flex items-center gap-1 text-[10px] bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full font-extrabold uppercase">
                                        <X size={11} /> Incorrect
                                      </span>
                                    )
                                  ) : (
                                    selectedOptIdx !== undefined && (
                                      <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold uppercase animate-pulse">
                                        Choix sélectionné
                                      </span>
                                    )
                                  )}
                                </div>

                                {/* Prompt */}
                                <p className="font-extrabold text-xs md:text-sm text-slate-900 leading-relaxed text-left">
                                  {q.questionText || <span className="text-slate-400 italic">Sans énoncé</span>}
                                </p>

                                {/* Options */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {q.options?.map((opt: string, optIdx: number) => {
                                    const isSelected = selectedOptIdx === optIdx;
                                    const isThisCorrect = q.correctAnswerIndex === optIdx;

                                    let optionStyle = "border-slate-200 bg-white hover:bg-slate-50 text-slate-700";
                                    if (isChecked) {
                                      if (isThisCorrect) {
                                        optionStyle = "border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold ring-1 ring-emerald-300";
                                      } else if (isSelected) {
                                        optionStyle = "border-rose-400 bg-rose-50 text-rose-950 ring-1 ring-rose-300";
                                      } else {
                                        optionStyle = "border-slate-150 bg-slate-50/50 text-slate-400";
                                      }
                                    } else if (isSelected) {
                                      optionStyle = "border-indigo-500 bg-indigo-50/70 text-indigo-950 font-bold ring-2 ring-indigo-500/25";
                                    }

                                    return (
                                      <button
                                        key={optIdx}
                                        type="button"
                                        disabled={isChecked}
                                        onClick={() => {
                                          setPreviewAnswers({
                                            ...previewAnswers,
                                            [idx]: optIdx
                                          });
                                        }}
                                        className={`w-full p-3 rounded-xl border text-left text-xs transition-all flex items-center justify-between gap-3 ${
                                          isChecked ? "cursor-not-allowed" : "cursor-pointer"
                                        } ${optionStyle}`}
                                      >
                                        <div className="flex items-center gap-2.5 flex-1">
                                          <span className={`w-5 h-5 rounded-lg flex items-center justify-center font-bold text-[10px] shrink-0 ${
                                            isSelected
                                              ? "bg-indigo-600 text-white"
                                              : isChecked && isThisCorrect
                                              ? "bg-emerald-600 text-white"
                                              : "bg-slate-100 text-slate-600"
                                          }`}>
                                            {String.fromCharCode(65 + optIdx)}
                                          </span>
                                          <span className="font-semibold leading-snug break-words">{opt || <span className="text-slate-300 italic">Option vide</span>}</span>
                                        </div>
                                        {isChecked && isThisCorrect && (
                                          <Check size={14} className="text-emerald-600 shrink-0" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Check / Explanation Feedback */}
                                <div className="pt-2">
                                  {!isChecked ? (
                                    <button
                                      type="button"
                                      disabled={selectedOptIdx === undefined}
                                      onClick={() => {
                                        setPreviewChecked({
                                          ...previewChecked,
                                          [idx]: true
                                        });
                                      }}
                                      className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                                        selectedOptIdx === undefined
                                          ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                                          : "bg-[#0F1E36] hover:bg-slate-800 text-white cursor-pointer shadow-xs"
                                      }`}
                                    >
                                      <Check size={13} />
                                      <span>Valider ma réponse</span>
                                    </button>
                                  ) : (
                                    <motion.div
                                      initial={{ opacity: 0, y: 5 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      className={`p-4 rounded-xl border text-xs space-y-2 text-left ${
                                        isCorrect
                                          ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-900"
                                          : "bg-rose-500/5 border-rose-500/20 text-rose-900"
                                      }`}
                                    >
                                      <p className="font-extrabold flex items-center gap-1.5">
                                        {isCorrect ? "🎉 Bonne réponse !" : "❌ Mauvaise réponse."}
                                      </p>
                                      {q.explanation && (
                                        <p className="leading-relaxed text-slate-600 pl-4 border-l-2 border-amber-300 mt-1 font-medium">
                                          <span className="font-bold text-amber-800 block text-[10px] uppercase tracking-wider mb-0.5">💡 Explication pédagogique :</span>
                                          {q.explanation}
                                        </p>
                                      )}
                                    </motion.div>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Footer Actions */}
                      <div className="p-4 border-t border-slate-200 bg-white flex flex-col sm:flex-row justify-between items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewAnswers({});
                            setPreviewChecked({});
                          }}
                          className="w-full sm:w-auto px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 text-xs cursor-pointer"
                        >
                          <RefreshCw size={13} />
                          <span>Recommencer le test</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsPreviewOpen(false)}
                          className="w-full sm:w-auto px-5 py-2.5 bg-[#0F1E36] hover:bg-slate-800 text-white font-extrabold rounded-xl transition-all flex items-center justify-center gap-1.5 text-xs cursor-pointer shadow-md"
                        >
                          <X size={13} />
                          <span>Fermer la prévisualisation</span>
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>

              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white border border-slate-200 rounded-3xl shadow-md overflow-hidden text-left"
              >
              {/* Header section with back button and main actions */}
              <div className="bg-[#0F1E36] text-white p-6 lg:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800">
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setEditingQuiz(null)}
                    className="group mb-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <ChevronLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
                    <span>Retour à la liste des Quiz</span>
                  </button>
                  <h3 className="font-extrabold text-lg md:text-xl uppercase tracking-wider flex items-center gap-2">
                    ✏️ Modifier le Quiz
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Ajustez le titre, le barème, le public cible, et gérez les questions interactives.
                  </p>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto self-stretch md:self-auto justify-end flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewAnswers({});
                      setPreviewChecked({});
                      setIsPreviewOpen(true);
                    }}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all cursor-pointer text-xs flex items-center gap-1.5 shadow-md"
                  >
                    <Eye size={14} />
                    <span>👁️ Prévisualiser</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingQuiz(null)}
                    className="px-4 py-2.5 border border-slate-700 hover:bg-slate-800 text-slate-300 hover:text-white font-bold rounded-xl transition-all cursor-pointer text-xs"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={handleSaveEditedQuiz}
                    type="button"
                    className="px-5 py-2.5 bg-[#10B981] hover:bg-emerald-600 text-white font-extrabold rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer text-xs"
                  >
                    💾 Sauvegarder les modifications
                  </button>
                </div>
              </div>

              {/* Stat summary banner */}
              <div className="bg-slate-50 border-b border-slate-150 px-6 py-4 flex flex-wrap items-center gap-6 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-900">Quiz sélectionné :</span>
                  <span className="bg-slate-200 px-2 py-0.5 rounded text-slate-800 font-mono text-[10px]">{editingQuiz.id}</span>
                </div>
                <div className="h-4 w-px bg-slate-300 hidden sm:block"></div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-900">Total questions :</span>
                  <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-bold">{editingQuizQuestions.length}</span>
                </div>
                <div className="h-4 w-px bg-slate-300 hidden sm:block"></div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-900">Barème cumulé :</span>
                  <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">{editingQuizScore} pts</span>
                </div>
                <div className="h-4 w-px bg-slate-300 hidden sm:block"></div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-900">Public :</span>
                  <span className={`px-2 py-0.5 rounded-full font-bold ${editingQuizIsPremium ? 'bg-amber-500/10 text-amber-700' : 'bg-slate-150 text-slate-700'}`}>
                    {editingQuizIsPremium ? '👑 Premium' : '🌱 Gratuit'}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSaveEditedQuiz} className="p-6 lg:p-8 space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Left Column: Paramètres du Quiz (Metadata) */}
                  <div className="lg:col-span-1 space-y-6">
                    <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50/50 space-y-4">
                      <h4 className="font-bold text-[#0F1E36] text-xs uppercase tracking-wider border-b border-slate-200 pb-2 flex items-center gap-1.5">
                        <Sliders size={14} className="text-slate-500" />
                        <span>Configuration générale</span>
                      </h4>

                      {/* Title */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">Titre du Quiz</label>
                        <input
                          type="text"
                          required
                          value={editingQuizTitle}
                          onChange={(e) => setEditingQuizTitle(e.target.value)}
                          className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-semibold focus:ring-1 focus:ring-[#10B981] bg-white text-xs text-slate-900"
                        />
                      </div>

                      {/* Grade */}
                      <div className="md:col-span-2">
                        <LevelCheckboxGroup
                          value={editingQuizGrade}
                          onChange={(selected, formattedStr) => setEditingQuizGrade(formattedStr || 'Tous les niveaux')}
                          idPrefix="editing-quiz-level"
                        />
                      </div>

                      {/* Section */}
                      <div className="md:col-span-2">
                        <BranchCheckboxGroup
                          value={editingQuizSection}
                          onChange={(selected, formattedStr) => setEditingQuizSection(formattedStr || 'Tous')}
                          idPrefix="editing-quiz-branch"
                        />
                      </div>

                      {/* Difficulty */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">Difficulté</label>
                        <select
                          value={editingQuizDifficulty}
                          onChange={(e) => setEditingQuizDifficulty(e.target.value as any)}
                          className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-semibold focus:ring-1 focus:ring-[#10B981] bg-white text-xs text-slate-900"
                        >
                          <option value="Debutant">Débutant</option>
                          <option value="Intermediaire">Intermédiaire</option>
                          <option value="Avance">Avancé</option>
                        </select>
                      </div>

                      {/* Score */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">Barème global (points)</label>
                        <input
                          type="number"
                          min={1}
                          value={editingQuizScore}
                          onChange={(e) => setEditingQuizScore(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-semibold focus:ring-1 focus:ring-[#10B981] bg-white text-xs text-slate-900"
                        />
                      </div>

                      {/* Premium / Access Tiers */}
                      <div className="md:col-span-2">
                        <AccessTierSelector
                          selectedTiers={editingQuizAllowedTiers}
                          onChange={(updatedTiers) => {
                            setEditingQuizAllowedTiers(updatedTiers);
                            setEditingQuizIsPremium(!updatedTiers.includes('FREEMIUM'));
                          }}
                          label="Catégories d'élèves autorisées pour ce Quiz"
                        />
                      </div>

                      {/* Trimester */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">Trimestre académique</label>
                        <select
                          value={editingQuizTrimester}
                          onChange={(e) => setEditingQuizTrimester(e.target.value)}
                          className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-semibold focus:ring-1 focus:ring-[#10B981] bg-white text-xs text-slate-900"
                        >
                          <option value="1er trimestre">1er trimestre</option>
                          <option value="2eme trimestre">2eme trimestre</option>
                          <option value="3eme trimestre">3eme trimestre</option>
                          <option value="révision">révision</option>
                        </select>
                      </div>
                    </div>

                    <div className="border border-indigo-100 rounded-2xl p-5 bg-gradient-to-br from-indigo-50/50 to-sky-50/30 text-xs text-slate-600 space-y-3">
                      <h5 className="font-extrabold text-indigo-950 uppercase tracking-wide text-[10px] flex items-center gap-1">
                        <HelpCircle size={13} className="text-indigo-600" />
                        <span>Aide à la mise en page</span>
                      </h5>
                      <p className="leading-relaxed">
                        Chaque question doit posséder un énoncé clair et avoir au moins 2 options de réponse renseignées. Sélectionnez l'option correcte à l'aide des boutons radios verts correspondants.
                      </p>
                      <p className="leading-relaxed font-semibold text-slate-700">
                        L'explication pédagogique est optionnelle et aide l'élève à progresser lors de sa correction.
                      </p>
                    </div>
                  </div>

                  {/* Right Column: Questions List & Live Editor (span 2) */}
                  <div className="lg:col-span-2 space-y-6">
                    <div className="border border-slate-200 rounded-2xl p-6 bg-white space-y-5">
                      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-slate-100 pb-4">
                        <div>
                          <h4 className="font-extrabold text-[#0F1E36] text-sm uppercase tracking-wider flex items-center gap-2">
                            <span>📝 Liste des Questions</span>
                            <span className="bg-slate-100 text-[#0F1E36] px-2.5 py-0.5 rounded-full text-xs font-mono font-extrabold">
                              {editingQuizQuestions.length}
                            </span>
                          </h4>
                          <p className="text-[11px] text-gray-500">Ajoutez, modifiez ou ordonnez les questions QCM.</p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuizQuestions([
                                ...editingQuizQuestions,
                                {
                                  id: `q_edit_${Date.now()}`,
                                  questionText: "Quelle est la valeur de x après l'exécution ?",
                                  options: ["x = 5", "x = 10", "x = 15", "x = 20"],
                                  correctAnswerIndex: 0,
                                  explanation: "Démonstration de l'exécution pas à pas."
                                }
                              ]);
                            }}
                            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold text-[11px] rounded-lg flex items-center gap-1 transition-all cursor-pointer shadow-3xs"
                          >
                            💡 Insérer exemple
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuizQuestions([
                                ...editingQuizQuestions,
                                {
                                  id: `q_edit_${Date.now()}`,
                                  questionText: "",
                                  options: ["", ""],
                                  correctAnswerIndex: 0,
                                  explanation: ""
                                }
                              ]);
                            }}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-lg flex items-center gap-1 transition-all cursor-pointer shadow-xs"
                          >
                            <PlusCircle size={13} />
                            <span>Ajouter une question</span>
                          </button>
                          {editingQuizQuestions.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm("Voulez-vous vraiment vider toutes les questions de ce quiz ?")) {
                                  setEditingQuizQuestions([]);
                                }
                              }}
                              className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-bold text-[11px] rounded-lg transition-all cursor-pointer"
                              title="Tout vider"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>

                      {editingQuizQuestions.length === 0 ? (
                        <div className="text-center py-16 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl space-y-3">
                          <HelpCircle size={32} className="mx-auto text-slate-400" />
                          <div className="space-y-1">
                            <p className="font-bold text-slate-700 text-xs">Aucune question dans ce quiz</p>
                            <p className="text-[11px] text-slate-400">Cliquez sur le bouton ci-dessus pour insérer votre première question interactive.</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuizQuestions([
                                {
                                  id: `q_edit_${Date.now()}`,
                                  questionText: "",
                                  options: ["", ""],
                                  correctAnswerIndex: 0,
                                  explanation: ""
                                }
                              ]);
                            }}
                            className="px-4 py-2 bg-[#0F1E36] hover:bg-slate-800 text-white rounded-lg font-bold text-xs cursor-pointer shadow-xs"
                          >
                            + Ajouter la première question
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-6">
                          {editingQuizQuestions.map((q, idx) => (
                            <div key={q.id || idx} className="p-5 bg-white border border-slate-200 hover:border-indigo-200 transition-all rounded-2xl relative space-y-4 shadow-3xs">
                              {/* Header question card */}
                              <div className="flex justify-between items-center bg-slate-50 -mx-5 -mt-5 px-5 py-3 rounded-t-2xl border-b border-slate-150">
                                <span className="px-3 py-1 bg-[#0F1E36] text-white text-[10px] rounded-full uppercase font-mono font-extrabold tracking-wider">
                                  Question n° {idx + 1}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingQuizQuestions(editingQuizQuestions.filter((_, qIdx) => qIdx !== idx));
                                  }}
                                  className="p-1.5 text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors border border-rose-100 cursor-pointer"
                                  title="Supprimer la question"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>

                              {/* Question title / prompt */}
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Énoncé de la question</label>
                                <textarea
                                  required
                                  rows={2}
                                  placeholder="Ex: Quel algorithme utilise un parcours en largeur ?"
                                  value={q.questionText || ""}
                                  onChange={(e) => {
                                    const newQ = [...editingQuizQuestions];
                                    newQ[idx].questionText = e.target.value;
                                    setEditingQuizQuestions(newQ);
                                  }}
                                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-xs focus:ring-1 focus:ring-indigo-500 text-slate-900 font-semibold"
                                />
                              </div>

                              {/* Options grid */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <label className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block">
                                    Choix multiples (Cochez la bonne réponse — Min. 2 options)
                                  </label>
                                  <span className="text-[10px] text-slate-400 font-medium">
                                    {q.options?.length || 0} option{(q.options?.length || 0) > 1 ? 's' : ''}
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                  {q.options?.map((opt: string, optIdx: number) => {
                                    const isCorrect = q.correctAnswerIndex === optIdx;
                                    return (
                                      <div
                                        key={optIdx}
                                        className={`p-3 rounded-xl border transition-all ${
                                          isCorrect
                                            ? 'bg-emerald-50/80 border-emerald-300 ring-1 ring-emerald-300'
                                            : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2 mb-1.5">
                                          <div className="flex items-center gap-1.5">
                                            <input
                                              type="radio"
                                              id={`correct_q_${idx}_opt_${optIdx}`}
                                              name={`correct_q_${idx}`}
                                              checked={isCorrect}
                                              onChange={() => {
                                                const newQ = [...editingQuizQuestions];
                                                newQ[idx].correctAnswerIndex = optIdx;
                                                setEditingQuizQuestions(newQ);
                                              }}
                                              className="text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer"
                                            />
                                            <label
                                              htmlFor={`correct_q_${idx}_opt_${optIdx}`}
                                              className="text-[10px] font-bold text-slate-500 uppercase cursor-pointer"
                                            >
                                              Option {String.fromCharCode(65 + optIdx)}
                                            </label>
                                          </div>
                                          <div className="flex items-center gap-1">
                                            {isCorrect && (
                                              <span className="text-[9px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-extrabold uppercase tracking-wide">
                                                Bonne réponse
                                              </span>
                                            )}
                                            {(q.options?.length || 0) > 2 && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const newQ = [...editingQuizQuestions];
                                                  const updatedOpts = (q.options || []).filter((_: any, i: number) => i !== optIdx);
                                                  let newCorrect = q.correctAnswerIndex;
                                                  if (q.correctAnswerIndex === optIdx) {
                                                    newCorrect = Math.max(0, optIdx - 1);
                                                  } else if (q.correctAnswerIndex > optIdx) {
                                                    newCorrect = q.correctAnswerIndex - 1;
                                                  }
                                                  if (newCorrect >= updatedOpts.length) {
                                                    newCorrect = Math.max(0, updatedOpts.length - 1);
                                                  }
                                                  newQ[idx].options = updatedOpts;
                                                  newQ[idx].correctAnswerIndex = newCorrect;
                                                  setEditingQuizQuestions(newQ);
                                                }}
                                                className="text-red-400 hover:text-red-600 hover:bg-red-50 p-1 rounded transition-colors cursor-pointer"
                                                title={`Supprimer l'Option ${String.fromCharCode(65 + optIdx)}`}
                                              >
                                                <Trash2 size={13} />
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                        <input
                                          type="text"
                                          required
                                          placeholder={`Saisir l'option ${String.fromCharCode(65 + optIdx)}...`}
                                          value={opt || ""}
                                          onChange={(e) => {
                                            const newQ = [...editingQuizQuestions];
                                            const updatedOpts = [...(q.options || ["", ""])];
                                            updatedOpts[optIdx] = e.target.value;
                                            newQ[idx].options = updatedOpts;
                                            setEditingQuizQuestions(newQ);
                                          }}
                                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-xs text-slate-900 focus:ring-1 focus:ring-emerald-400"
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const newQ = [...editingQuizQuestions];
                                      const currentOpts = q.options || [];
                                      newQ[idx].options = [...currentOpts, ""];
                                      setEditingQuizQuestions(newQ);
                                    }}
                                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold text-[11px] rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-3xs"
                                  >
                                    <Plus size={12} />
                                    <span>+ Ajouter une option</span>
                                  </button>
                                </div>
                              </div>

                              {/* Explanation block */}
                              <div className="space-y-1.5 bg-amber-500/5 p-4 rounded-xl border border-amber-500/10">
                                <label className="text-[10px] font-extrabold uppercase text-amber-800 tracking-wider block">
                                  💡 Explication pédagogique (Optionnelle)
                                </label>
                                <input
                                  type="text"
                                  required={false}
                                  placeholder="Explication : Le parcours en largeur utilise une file (FIFO) pour explorer les voisins d'un nœud... (Optionnel)"
                                  value={q.explanation || ""}
                                  onChange={(e) => {
                                    const newQ = [...editingQuizQuestions];
                                    newQ[idx].explanation = e.target.value;
                                    setEditingQuizQuestions(newQ);
                                  }}
                                  className="w-full px-3 py-2 border border-slate-200 focus:ring-1 focus:ring-amber-500 rounded-lg bg-white text-xs text-slate-900"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom sticky styled save bar */}
                <div className="flex flex-col sm:flex-row justify-between items-center border-t border-slate-200 pt-6 bg-slate-50 p-6 -mx-8 -mb-8 rounded-b-3xl gap-4">
                  <button
                    type="button"
                    onClick={() => setEditingQuiz(null)}
                    className="w-full sm:w-auto px-5 py-2.5 border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 font-bold rounded-xl transition-colors cursor-pointer text-xs"
                  >
                    Annuler et retourner
                  </button>
                  <div className="w-full sm:w-auto flex items-center justify-end gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewAnswers({});
                        setPreviewChecked({});
                        setIsPreviewOpen(true);
                      }}
                      className="w-full sm:w-auto px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all cursor-pointer text-xs flex items-center justify-center gap-1.5 shadow-md"
                    >
                      <Eye size={14} />
                      <span>👁️ Prévisualiser</span>
                    </button>
                    <button
                      type="submit"
                      className="w-full sm:w-auto px-6 py-2.5 bg-[#10B981] hover:bg-emerald-600 text-white font-extrabold rounded-xl transition-all cursor-pointer shadow-md flex items-center justify-center gap-2 text-xs"
                    >
                      💾 Sauvegarder les modifications
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left/Middle Column: List of saved Quizzes */}
              <div className="lg:col-span-2 space-y-4">
                <div className="border border-[#E5E7EB] rounded-2xl p-5 bg-white shadow-xs space-y-4 text-xs">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-gray-100 pb-3">
                    <div className="text-left">
                      <h3 className="font-semibold text-[#0F1E36] text-sm">Répertoire des Quiz interactifs</h3>
                      <p className="text-[11px] text-gray-400">Modifiez le barème, les questions ou supprimez les quiz obsolètes.</p>
                    </div>
                    <span className="text-[10px] font-bold bg-[#0F1E36] text-white px-2.5 py-1 rounded-full uppercase self-start sm:self-auto">
                      {filteredHistoryQuizzes.length !== quizzes.length
                        ? `${filteredHistoryQuizzes.length} filtré(s) sur ${quizzes.length}`
                        : `${quizzes.length} Quiz`
                      }
                    </span>
                  </div>

                  {/* Barre de Recherche Interactive */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Rechercher un quiz par titre, matière, chapitre, niveau, filière..."
                      value={quizHistorySearchQuery}
                      onChange={(e) => setQuizHistorySearchQuery(e.target.value)}
                      className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all placeholder:text-gray-400"
                    />
                    {quizHistorySearchQuery && (
                      <button
                        type="button"
                        onClick={() => setQuizHistorySearchQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded cursor-pointer"
                        title="Effacer la recherche"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {/* Liste des Quiz découpée pour la page courante */}
                  <div className="space-y-3.5 max-h-[600px] overflow-y-auto pr-1">
                    {filteredHistoryQuizzes.length === 0 ? (
                      <div className="text-center py-12 text-gray-400 italic">
                        {quizHistorySearchQuery ? "Aucun quiz ne correspond à votre recherche." : "Aucun quiz disponible dans la base de données."}
                      </div>
                    ) : (
                      currentHistoryQuizzes.map((q) => (
                        <div key={q.id} className="p-4 border border-[#E5E7EB] rounded-xl hover:border-emerald-500 transition-all bg-[#F9FAFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
                          <div className="space-y-1.5 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {(q.chapterTitle || q.chapter) && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                                  📖 Chapitre: {q.chapterTitle || q.chapter}
                                </span>
                              )}
                              <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[8.5px] rounded uppercase font-extrabold">
                                {q.difficulty}
                              </span>
                              <span className="text-[9px] bg-sky-50 text-sky-700 border border-sky-200 px-1.5 rounded font-bold uppercase">
                                {q.trimestre === "revision" ? "Révision" : q.trimestre === "1ere trimestre" ? "1er Trim" : q.trimestre === "2eme trimestre" ? "2ème Trim" : q.trimestre || "1er trimestre"}
                              </span>
                              <span className="text-[9.5px] font-mono text-gray-400">
                                Niveau : {q.grade} • Filière : {q.section}
                              </span>
                              <QuizBadgeTag badges={q.allowedBadges || q.categoriesAllowed || q.requiredBadge || q.allowedTiers || (q.isPremium ? 'ESSENTIEL' : 'FREEMIUM')} />
                            </div>
                            <h4 className="font-extrabold text-sm text-gray-900 leading-tight">{q.title}</h4>
                            <div className="flex items-center gap-4 text-[10px] text-gray-500 font-medium">
                              <span>📝 {q.questions?.length || 0} questions</span>
                              <span>🎯 Barème : {q.score || 20} pts</span>
                              <span>✍️ Par {q.creatorName || "A-Zed"}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenQuizPreview(q)}
                              className="px-2.5 py-1.5 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 font-bold text-xs rounded-lg cursor-pointer transition-colors flex items-center gap-1"
                              title="Aperçu du quiz"
                            >
                              <Eye size={13} />
                              <span>Aperçu</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEditQuiz(q)}
                              className="px-2.5 py-1.5 text-gray-600 bg-white border border-gray-200 hover:bg-slate-50 hover:text-emerald-600 font-bold text-xs rounded-lg cursor-pointer transition-colors"
                              title="Modifier ce quiz"
                            >
                              ✏️ Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuizFromHistory(q.id)}
                              className="p-1.5 text-red-500 bg-red-50 hover:bg-red-100 border border-red-100 rounded-lg cursor-pointer transition-colors"
                              title="Supprimer ce quiz"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Bloc de Contrôle Interface de Pagination */}
                  {filteredHistoryQuizzes.length > 0 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-4 px-2 border-t border-gray-100 mt-4">
                      {/* Nombre d'éléments par page & Métriques */}
                      <div className="flex items-center gap-3 text-xs sm:text-sm text-gray-600">
                        <span>Afficher</span>
                        <select 
                          value={quizHistoryItemsPerPage} 
                          onChange={(e) => setQuizHistoryItemsPerPage(Number(e.target.value))}
                          className="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 focus:ring-2 focus:ring-emerald-500 outline-none font-semibold cursor-pointer"
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={20}>20</option>
                          <option value={50}>50</option>
                        </select>
                        <span>éléments sur <strong className="text-gray-900 font-extrabold">{filteredHistoryQuizzes.length}</strong> quiz</span>
                      </div>

                      {/* Contrôles de Navigation */}
                      <div className="flex items-center gap-1.5 flex-wrap justify-center">
                        {/* Bouton Précédent */}
                        <button
                          type="button"
                          onClick={() => setQuizHistoryCurrentPage((prev) => Math.max(prev - 1, 1))}
                          disabled={quizHistoryCurrentPage === 1}
                          className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs sm:text-sm font-medium hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                          Précédent
                        </button>

                        {/* Numéros de page */}
                        {Array.from({ length: totalQuizHistoryPages }, (_, index) => index + 1).map((pageNumber) => (
                          <button
                            type="button"
                            key={pageNumber}
                            onClick={() => setQuizHistoryCurrentPage(pageNumber)}
                            className={`w-8 h-8 sm:w-9 sm:h-9 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                              quizHistoryCurrentPage === pageNumber
                                ? 'bg-emerald-600 text-white shadow-sm font-extrabold'
                                : 'text-gray-600 hover:bg-gray-100'
                            }`}
                          >
                            {pageNumber}
                          </button>
                        ))}

                        {/* Bouton Suivant */}
                        <button
                          type="button"
                          onClick={() => setQuizHistoryCurrentPage((prev) => Math.min(prev + 1, totalQuizHistoryPages))}
                          disabled={quizHistoryCurrentPage === totalQuizHistoryPages}
                          className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs sm:text-sm font-medium hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                          Suivant
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Manage Revision Tips */}
              <div className="lg:col-span-1 space-y-4 text-xs text-left">
                <div className="border border-[#E5E7EB] rounded-2xl p-5 bg-white shadow-xs space-y-4">
                  <div>
                    <h3 className="font-semibold text-[#0F1E36] text-sm">💡 Astuces de Révision</h3>
                    <p className="text-[11px] text-gray-400">Ajoutez et gérez les conseils affichés dans l'espace Quiz des élèves.</p>
                  </div>

                  {/* Form to add a new Tip */}
                  <form onSubmit={handleAddTipSubmit} className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold uppercase text-gray-500">Nouvelle astuce de révision</label>
                      <textarea
                        required
                        rows={3}
                        value={newTipText}
                        onChange={(e) => setNewTipText(e.target.value)}
                        placeholder="Ex: L'épreuve pratique dure 1h30, entraînez-vous sans éditeur..."
                        className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-lg font-semibold focus:ring-1 focus:ring-[#10B981] focus:outline-none bg-white text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 bg-[#0F1E36] hover:bg-[#1a2d4b] text-white font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      Ajouter l'astuce
                    </button>
                  </form>

                  {/* List of current tips */}
                  <div className="space-y-3.5 border-t border-slate-100 pt-4">
                    <h4 className="font-bold text-gray-500 text-[10px] uppercase tracking-wider">Astuces Actuelles ({quizTipsList.length})</h4>
                    <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                      {quizTipsList.length === 0 ? (
                        <div className="text-center py-6 text-gray-400 italic">
                          Aucune astuce personnalisée enregistrée. (Le système utilise l'astuce par défaut).
                        </div>
                      ) : (
                        quizTipsList.map((tip) => (
                          <div key={tip.id} className="p-3 bg-slate-50 border border-slate-150 rounded-xl space-y-2 relative">
                            {editingTipId === tip.id ? (
                              <div className="space-y-2">
                                <textarea
                                  value={editingTipText}
                                  onChange={(e) => setEditingTipText(e.target.value)}
                                  className="w-full p-2 border border-slate-300 rounded bg-white text-xs"
                                  rows={3}
                                />
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => { setEditingTipId(null); setEditingTipText(""); }}
                                    className="px-2 py-1 bg-white border border-slate-200 text-gray-600 rounded text-[10px] font-bold"
                                  >
                                    Annuler
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveTipEdit(tip.id)}
                                    className="px-2 py-1 bg-emerald-600 text-white hover:bg-emerald-700 rounded text-[10px] font-bold"
                                  >
                                    Enregistrer
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <p className="text-[11px] text-slate-700 leading-relaxed font-medium">{tip.text}</p>
                                <div className="flex gap-2 justify-end pt-1">
                                  <button
                                    type="button"
                                    onClick={() => { setEditingTipId(tip.id); setEditingTipText(tip.text); }}
                                    className="text-[10px] font-bold text-[#0F1E36] hover:underline"
                                  >
                                    ✏️ Modifier
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTip(tip.id)}
                                    className="text-[10px] font-bold text-red-500 hover:underline"
                                  >
                                    Supprimer
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* VIEWPORT 4: LIVE CALENDAR MANAGEMENT (FULL WIDTH FORM) */}
      {(activeSubTab === "events" || (activeSubTab as string) === "planning") && (
        <motion.div
          key="events"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="w-full border border-[#E5E7EB] rounded-3xl p-6 bg-white shadow-2xs text-xs space-y-6"
        >
          <div ref={liveFormRef} className="space-y-6">
            {/* Header row with Title and Calendar button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
              <div>
                <h3 className="font-extrabold text-[#0F1E36] text-base flex items-center gap-2">
                  <span>{editingEventId ? "✏️ Modifier la séance Live Zoom" : "Planifier une séance Live Zoom"}</span>
                  {editingEventId && (
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 font-extrabold text-[10px] animate-pulse">
                      Mode Édition
                    </span>
                  )}
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  {editingEventId 
                    ? "Ajustez les paramètres de cette séance planifiée (date, heure, lien Zoom, enseignant, groupes)."
                    : "Organisez de nouveaux cours en visioconférence pour un niveau scolaire spécifique."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleSubTabClick("calendar")}
                className="py-2.5 px-4 bg-[#0F1E36] hover:bg-[#1a2d4b] text-white font-bold text-xs rounded-xl cursor-pointer flex items-center gap-2 transition-all shadow-xs self-start sm:self-auto shrink-0"
              >
                <Calendar size={14} />
                <span>Consulter le Calendrier Complet →</span>
              </button>
            </div>
            
            <form onSubmit={handleAddEventSubmit} className="space-y-5 text-xs">
              
              {/* Row 1: Title & Instructor */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block font-bold text-gray-600 uppercase text-[11px]">Intitulé du Live</label>
                  <input 
                    type="text" 
                    placeholder="Ex : Correction de l'épreuve pratique Bac 2026"
                    required
                    value={newEvent.title}
                    onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                    className="w-full text-xs font-semibold p-2.5 rounded-xl border border-gray-200 focus:ring-1 focus:ring-emerald-500 outline-hidden"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-gray-600 uppercase text-[11px]">Enseignant / Professeur</label>
                  <input 
                    type="text" 
                    placeholder="Ex : Professeur Nabil Chaouch"
                    required
                    value={newEvent.instructor}
                    onChange={(e) => setNewEvent({ ...newEvent, instructor: e.target.value })}
                    className="w-full text-xs font-semibold p-2.5 rounded-xl border border-gray-200 focus:ring-1 focus:ring-emerald-500 outline-hidden bg-slate-50/50"
                  />
                </div>
              </div>

              {/* FRÉQUENCE & DATES DE LA SÉANCE (Session Unique vs Récurrence) */}
              <div className="space-y-3 p-4 bg-slate-50/80 border border-slate-200 rounded-2xl">
                <div className="flex items-center justify-between">
                  <label className="block font-extrabold text-[#0F1E36] uppercase text-[11px] tracking-wide">
                    FRÉQUENCE & DATES DE LA SÉANCE
                  </label>
                  <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                    {newEvent.frequency_type === "recurring" ? "🔁 Récurrence / Plage" : "📅 Session unique"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 max-w-md">
                  <button
                    type="button"
                    onClick={() => setNewEvent({ ...newEvent, frequency_type: "single" })}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                      newEvent.frequency_type !== "recurring"
                        ? "bg-[#0F1E36] text-white border-[#0F1E36] shadow-2xs"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Calendar size={13} />
                    <span>Une seule fois</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewEvent({
                      ...newEvent,
                      frequency_type: "recurring",
                      date_debut: newEvent.date_debut || newEvent.date || new Date().toISOString().split("T")[0],
                      date_fin: newEvent.date_fin || newEvent.date || new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0]
                    })}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                      newEvent.frequency_type === "recurring"
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Repeat size={13} />
                    <span>Récurrence (Plage)</span>
                  </button>
                </div>

                {newEvent.frequency_type === "recurring" ? (
                  <div className="space-y-3 pt-2 border-t border-slate-200/80">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block font-bold text-gray-600 uppercase text-[10px]">Date de début</label>
                        <input 
                          type="date" 
                          required
                          value={newEvent.date_debut || newEvent.date}
                          onChange={(e) => setNewEvent({ ...newEvent, date_debut: e.target.value, date: e.target.value })}
                          className="w-full text-xs bg-white rounded-xl border border-gray-300 p-2.5 focus:ring-1 focus:ring-indigo-500 outline-hidden"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block font-bold text-gray-600 uppercase text-[10px]">Date de fin</label>
                        <input 
                          type="date" 
                          required
                          value={newEvent.date_fin || newEvent.date}
                          onChange={(e) => setNewEvent({ ...newEvent, date_fin: e.target.value })}
                          className="w-full text-xs bg-white rounded-xl border border-gray-300 p-2.5 focus:ring-1 focus:ring-indigo-500 outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block font-bold text-gray-600 uppercase text-[10px]">Répétition / Fréquence</label>
                        <select
                          value={newEvent.recurrence_pattern}
                          onChange={(e) => setNewEvent({ ...newEvent, recurrence_pattern: e.target.value as any })}
                          className="w-full text-xs bg-white rounded-xl border border-gray-300 p-2.5 focus:ring-1 focus:ring-indigo-500 outline-hidden font-medium text-slate-800"
                        >
                          <option value="weekly">📆 Hebdomadaire (Chaque semaine)</option>
                          <option value="daily">☀️ Tous les jours</option>
                          <option value="every_2_days">⏭️ Tous les 2 jours</option>
                          <option value="mon_wed_fri">📅 Lundi, Mercredi et Vendredi</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block font-bold text-gray-600 uppercase text-[10px]">Heure du cours</label>
                        <input 
                          type="time" 
                          required
                          value={newEvent.time}
                          onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })}
                          className="w-full text-xs bg-white rounded-xl border border-gray-300 p-2.5 focus:ring-1 focus:ring-indigo-500 outline-hidden"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label className="block font-bold text-gray-600 uppercase text-[10px]">Date de la séance</label>
                      <input 
                        type="date" 
                        required
                        value={newEvent.date}
                        onChange={(e) => setNewEvent({ ...newEvent, date: e.target.value, date_debut: e.target.value, date_fin: e.target.value })}
                        className="w-full text-xs bg-white rounded-xl border border-gray-300 p-2.5 outline-hidden"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block font-bold text-gray-600 uppercase text-[10px]">Heure de début</label>
                      <input 
                        type="time" 
                        required
                        value={newEvent.time}
                        onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })}
                        className="w-full text-xs bg-white rounded-xl border border-gray-300 p-2.5 outline-hidden"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Row 2: Duration & Event Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block font-bold text-gray-600 uppercase text-[11px]">Durée (Minutes)</label>
                  <input 
                    type="number" 
                    value={newEvent.durationMinutes}
                    onChange={(e) => setNewEvent({ ...newEvent, durationMinutes: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-gray-200"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-gray-600 uppercase text-[11px]">Type Séance / Événement</label>
                  <select 
                    value={newEvent.type}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      const mappedEvtType = val === "homework" ? "homework" : (val === "exam" ? "exam" : (val === "event" ? "event" : "live_session"));
                      setNewEvent({ ...newEvent, type: val, event_type: mappedEvtType });
                    }}
                    className="w-full text-xs p-2.5 rounded-xl border border-gray-200"
                  >
                    <option value="live">🎥 Live Zoom / Visio-conférence</option>
                    <option value="homework">📝 Devoir & Exercice à rendre</option>
                    <option value="exam">🏆 Session d'Examen blanc</option>
                    <option value="event">📍 Séance Présentielle au Centre</option>
                  </select>
                </div>
              </div>

              {/* Row 3: Zoom / Meeting link */}
              <div className="space-y-1">
                <label className="block font-bold text-gray-600 uppercase text-[11px]">Lien de la visioconférence (Zoom, Meet, Maps)</label>
                <input 
                  type="text" 
                  placeholder="https://zoom.us/j/..."
                  value={newEvent.zoomLink}
                  onChange={(e) => setNewEvent({ ...newEvent, zoomLink: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-200"
                />
              </div>

              {/* Row 4: Class & Section */}
              <div className="space-y-3">
                <div className="max-w-xs space-y-1">
                  <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">
                    NIVEAU SCOLAIRE
                  </label>
                  <select 
                    value={newEvent.grade === "Tous" ? "4ème" : newEvent.grade}
                    onChange={(e) => setNewEvent({ ...newEvent, grade: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-gray-200 bg-white font-semibold text-gray-800"
                  >
                    {GRADES_OPTIONS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <BranchCheckboxGroup
                    value={newEvent.section}
                    onChange={(selected, formattedStr) => {
                      setNewEvent({
                        ...newEvent,
                        section: formattedStr || 'Tous'
                      });
                    }}
                    idPrefix="new-event-branch"
                  />
                </div>
              </div>

              {/* GROUPES CIBLÉS / DESTINATAIRES (Checklist A à Z) */}
              <div className="space-y-2.5 pt-3 border-t border-gray-200">
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-extrabold text-[#0F1E36] uppercase text-[11px] tracking-wide">
                    GROUPES CIBLÉS / DESTINATAIRES
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const isAllActive = newEvent.targetGroups.includes("ALL") || newEvent.targetGroups.length === 26;
                      if (isAllActive) {
                        setNewEvent({ ...newEvent, targetGroups: [] });
                      } else {
                        setNewEvent({ ...newEvent, targetGroups: ["ALL"] });
                      }
                    }}
                    className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      newEvent.targetGroups.includes("ALL") || newEvent.targetGroups.length === 26
                        ? "bg-[#0F1E36] text-white border-[#0F1E36] shadow-2xs"
                        : "bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100"
                    }`}
                  >
                    <Check size={11} className={newEvent.targetGroups.includes("ALL") || newEvent.targetGroups.length === 26 ? "opacity-100" : "opacity-0"} />
                    <span>Tous les groupes</span>
                  </button>
                </div>

                <p className="text-[11px] text-gray-500">
                  Cochez les groupes d'étude autorisés à visualiser ce Live.
                </p>

                {/* Checklist grid of Groups A to Z */}
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-9 gap-1.5 p-3 bg-slate-50 border border-slate-200 rounded-2xl">
                  {STUDY_GROUPS.map((letter) => {
                    const isAll = newEvent.targetGroups.includes("ALL");
                    const isSelected = isAll || newEvent.targetGroups.includes(letter);

                    return (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => {
                          let current = isAll ? [...STUDY_GROUPS] : [...newEvent.targetGroups];
                          if (current.includes(letter)) {
                            current = current.filter((g) => g !== letter);
                          } else {
                            current.push(letter);
                          }
                          if (current.length === 26) {
                            setNewEvent({ ...newEvent, targetGroups: ["ALL"] });
                          } else {
                            setNewEvent({ ...newEvent, targetGroups: current });
                          }
                        }}
                        className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[10px] font-bold transition-all border cursor-pointer select-none ${
                          isSelected
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                            : "bg-white text-gray-700 border-gray-200 hover:border-emerald-400 hover:bg-emerald-50/40"
                        }`}
                      >
                        {isSelected && <Check size={10} className="stroke-[3] shrink-0" />}
                        <span>Gr. {letter}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Badges Summary */}
                <div className="flex flex-wrap gap-1.5 text-[10px] items-center pt-1">
                  <span className="text-gray-400 font-bold uppercase text-[9px]">Badges actifs :</span>
                  {newEvent.targetGroups.includes("ALL") || newEvent.targetGroups.length === 26 ? (
                    <span className="bg-blue-50 text-blue-700 font-bold px-2.5 py-0.5 rounded-full border border-blue-200">
                      🌐 Tous les groupes (A à Z)
                    </span>
                  ) : newEvent.targetGroups.length === 0 ? (
                    <span className="bg-rose-50 text-rose-600 font-bold px-2.5 py-0.5 rounded-full border border-rose-200">
                      ⚠️ Aucun groupe (Inaccessible)
                    </span>
                  ) : (
                    newEvent.targetGroups.map((g) => (
                      <span key={g} className="bg-emerald-50 text-emerald-800 font-bold px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                        <Check size={10} className="text-emerald-600" />
                        <span>Groupe {g}</span>
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Instructions / Notes */}
              <div className="space-y-1">
                <label className="block font-bold text-gray-600 uppercase text-[11px]">Notes aux stagiaires / Consignes</label>
                <textarea 
                  rows={2}
                  placeholder="Matériels requis, fiches à imprimer..."
                  value={newEvent.description}
                  onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                  className="w-full text-xs bg-white rounded-xl border border-gray-200 p-2.5 focus:ring-0 outline-hidden"
                />
              </div>

              {/* Automatic notification info badge */}
              <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-2xl flex items-center gap-2.5 text-emerald-900">
                <Bell size={15} className="text-emerald-600 shrink-0" />
                <span className="text-xs font-semibold">
                  <strong>Notification automatique active :</strong> Les étudiants visés recevront une notification en temps réel sur leur espace dès la publication de ce cours.
                </span>
              </div>

              {/* Action buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button 
                  type="submit"
                  disabled={isSubmittingLive}
                  className={`flex-1 py-3 px-6 font-black rounded-xl uppercase tracking-wider cursor-pointer text-center text-xs transition-all shadow-md ${
                    isSubmittingLive
                      ? "opacity-50 cursor-not-allowed bg-slate-400 text-white"
                      : editingEventId
                      ? "bg-blue-600 hover:bg-blue-700 text-white"
                      : "bg-[#10B981] hover:bg-[#0da673] text-white"
                  }`}
                >
                  {isSubmittingLive
                    ? "PUBLICATION EN COURS..."
                    : editingEventId
                    ? "💾 ENREGISTRER LES MODIFICATIONS"
                    : "PUBLIER SÉANCE AU CALENDRIER"}
                </button>
                {editingEventId && (
                  <button 
                    type="button"
                    onClick={() => {
                      setEditingEventId(null);
                      setNewEvent({ title: "", instructor: "Professeur Nabil Chaouch", date: "", time: "", durationMinutes: "90", zoomLink: "", grade: "Tous", section: "Tous", targetGroups: ["ALL"], type: "live", event_type: "live_session", description: "", notify_students: true, notification_timing: "30min", custom_notification_time: "", frequency_type: "single", date_debut: "", date_fin: "", recurrence_pattern: "weekly" });
                    }}
                    className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-xl font-bold text-xs cursor-pointer transition-colors"
                  >
                    Annuler la modification
                  </button>
                )}
              </div>

            </form>
          </div>

          {/* SÉANCES LIVE & ÉVÉNEMENTS PROGRAMMÉS (REGISTRE ET GESTION CRUD) */}
          {(() => {
            const filteredLiveEvents = events.filter((event) => {
              const title = (event.title || "").toLowerCase();
              const instructor = (event.instructor || event.teacher || "").toLowerCase();
              const description = (event.description || event.instructions || "").toLowerCase();
              const section = event.section || event.target_specialty || "Tous";
              const grade = event.grade || event.target_class || "Tous";
              const rawType = event.event_type || event.type || "live";

              if (eventsSearchQuery.trim()) {
                const q = eventsSearchQuery.toLowerCase();
                const matchesSearch =
                  title.includes(q) ||
                  instructor.includes(q) ||
                  description.includes(q) ||
                  section.toLowerCase().includes(q) ||
                  grade.toLowerCase().includes(q);
                if (!matchesSearch) return false;
              }

              if (eventsFilterSection.length > 0 && section !== "Tous" && !eventsFilterSection.includes(section)) {
                return false;
              }

              if (eventsFilterType.length > 0) {
                const matchesType = eventsFilterType.some((t) => {
                  if (t === "live") return rawType === "live" || rawType === "live_session";
                  return rawType === t;
                });
                if (!matchesType) return false;
              }

              return true;
            });

            return (
              <div className="pt-8 border-t border-gray-200 space-y-5">
                {/* Header with Title, Counter, and Refresh */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200">
                        <Video size={18} />
                      </div>
                      <h3 className="font-extrabold text-[#0F1E36] text-base">
                        Séances Live & Événements Programmés
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[11px]">
                        {events.length} au registre
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Registre et historique des cours en direct, révisions et séances planifiées. Modifiez, lancez ou annulez les événements en temps réel.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        refreshData();
                        showFeedback("Actualisation du planning en direct...");
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer border border-slate-200 shadow-2xs"
                      title="Actualiser la liste"
                    >
                      <RefreshCw size={13} />
                      <span>Actualiser</span>
                    </button>
                  </div>
                </div>

                {/* Filter & Search Bar */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {/* Search */}
                    <div className="relative">
                      <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Rechercher par titre, matière, formateur..."
                        value={eventsSearchQuery}
                        onChange={(e) => setEventsSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-8 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:ring-1 focus:ring-emerald-500 outline-hidden font-medium"
                      />
                      {eventsSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setEventsSearchQuery("")}
                          className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600 cursor-pointer p-0.5"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>

                    {/* Section filter (Multi-Select Checkboxes) */}
                    <MultiSelectCheckboxFilter
                      id="admin-events-filter-section"
                      label="Filière / Section"
                      placeholder="Toutes les sections"
                      options={SECTIONS_OPTIONS.map((sec) => ({ value: sec, label: sec }))}
                      selectedValues={eventsFilterSection}
                      onChange={setEventsFilterSection}
                    />

                    {/* Type Filter (Multi-Select Checkboxes) */}
                    <MultiSelectCheckboxFilter
                      id="admin-events-filter-type"
                      label="Type d'événement"
                      placeholder="Tous les types"
                      options={[
                        { value: "live", label: "Séances Live Zoom", accentClassName: "bg-emerald-500" },
                        { value: "homework", label: "Devoirs & Exercices", accentClassName: "bg-blue-500" },
                        { value: "exam", label: "Examens & Synthèses", accentClassName: "bg-rose-500" },
                        { value: "event", label: "Événements généraux", accentClassName: "bg-amber-500" }
                      ]}
                      selectedValues={eventsFilterType}
                      onChange={setEventsFilterType}
                    />
                  </div>

                  {/* Active filters pill / reset button */}
                  {(eventsSearchQuery || eventsFilterSection.length > 0 || eventsFilterType.length > 0) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-[11px] text-slate-500">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>
                          Filtres actifs — <strong>{filteredLiveEvents.length}</strong> séance(s) affichée(s)
                        </span>
                        {eventsFilterSection.map((sec) => (
                          <button
                            key={`es-${sec}`}
                            type="button"
                            onClick={() => setEventsFilterSection((prev) => prev.filter((v) => v !== sec))}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10.5px] font-semibold cursor-pointer"
                          >
                            <span>{sec}</span>
                            <X size={10} />
                          </button>
                        ))}
                        {eventsFilterType.map((et) => (
                          <button
                            key={`et-${et}`}
                            type="button"
                            onClick={() => setEventsFilterType((prev) => prev.filter((v) => v !== et))}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10.5px] font-semibold cursor-pointer"
                          >
                            <span>{et}</span>
                            <X size={10} />
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEventsSearchQuery("");
                          setEventsFilterSection([]);
                          setEventsFilterType([]);
                        }}
                        className="text-rose-600 hover:text-rose-700 font-bold cursor-pointer"
                      >
                        Effacer les filtres
                      </button>
                    </div>
                  )}
                </div>

                {/* Events List / Cards */}
                <div className="space-y-3">
                  {filteredLiveEvents.length === 0 ? (
                    <div className="border border-dashed border-slate-200 rounded-2xl p-10 text-center bg-slate-50/50 space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100">
                        <Video size={24} />
                      </div>
                      <h4 className="font-extrabold text-slate-800 text-sm">
                        {events.length === 0 ? "Aucune séance live programmée" : "Aucune séance trouvée avec ces filtres"}
                      </h4>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        {events.length === 0 
                          ? "Utilisez le formulaire ci-dessus pour planifier une séance Zoom ou un événement au calendrier pour vos élèves."
                          : "Modifiez vos filtres ou effectuez une recherche différente pour afficher les séances programmées."}
                      </p>
                    </div>
                  ) : (
                    filteredLiveEvents.map((evt) => {
                      const isBeingEdited = editingEventId === evt.id;
                      const meetingLink = evt.zoomLink || evt.zoom_link || (evt.action_url && evt.action_url.startsWith("http") ? evt.action_url : "");
                      const rawDate = evt.date || (evt.date_start ? evt.date_start.substring(0, 10) : "");
                      let formattedDate = rawDate;
                      if (rawDate) {
                        try {
                          const parts = rawDate.split("-");
                          if (parts.length === 3) {
                            const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
                            if (!isNaN(d.getTime())) {
                              formattedDate = d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
                            }
                          }
                        } catch (e) {}
                      }
                      const eventTime = evt.time || (evt.date_start && evt.date_start.length >= 16 ? evt.date_start.substring(11, 16) : "");
                      const duration = evt.durationMinutes ?? evt.duration_minutes ?? 90;
                      const groups = evt.targetGroups || evt.target_groups || ["ALL"];
                      const isAllGroups = !Array.isArray(groups) || groups.length === 0 || groups.includes("ALL") || groups.length === 26;
                      const rawType = evt.event_type || evt.type || "live";
                      const isLiveType = rawType === "live" || rawType === "live_session";

                      return (
                        <div
                          key={evt.id}
                          className={`border rounded-2xl p-4 sm:p-5 transition-all duration-200 bg-white ${
                            isBeingEdited
                              ? "border-blue-400 bg-blue-50/20 ring-2 ring-blue-500/30 shadow-md"
                              : "border-slate-200 hover:border-emerald-300 hover:shadow-xs"
                          }`}
                        >
                          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            {/* Main Event Info */}
                            <div className="space-y-2.5 flex-1 min-w-0">
                              {/* Top Badges */}
                              <div className="flex flex-wrap items-center gap-2">
                                {/* Event Type Badge */}
                                {isLiveType ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <Video size={11} className="shrink-0" />
                                    <span>Séance Live Zoom</span>
                                  </span>
                                ) : rawType === "homework" ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200">
                                    <FileText size={11} className="shrink-0" />
                                    <span>Devoir</span>
                                  </span>
                                ) : rawType === "exam" ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200">
                                    <AlertCircle size={11} className="shrink-0" />
                                    <span>Examen</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-50 text-purple-700 border border-purple-200">
                                    <Calendar size={11} className="shrink-0" />
                                    <span>Événement</span>
                                  </span>
                                )}

                                {/* Class & Section Badge */}
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                  {evt.grade || evt.target_class || "Toutes classes"} • {evt.section || evt.target_specialty || "Toutes sections"}
                                </span>

                                {/* Target Groups Badge */}
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-50 text-slate-600 border border-slate-200">
                                  {isAllGroups ? "Tous les groupes (A à Z)" : `Groupes : ${groups.join(", ")}`}
                                </span>

                                {/* Recurrence Badge */}
                                {evt.frequency_type === "recurring" && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    <Repeat size={10} className="shrink-0" />
                                    <span>Récurrent ({evt.recurrence_pattern || "Hebdo"})</span>
                                  </span>
                                )}

                                {/* Being Edited Badge */}
                                {isBeingEdited && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-600 text-white animate-pulse">
                                    ✏️ En cours de modification
                                  </span>
                                )}
                              </div>

                              {/* Title / Module */}
                              <h4 className="font-extrabold text-slate-900 text-sm leading-snug">
                                {evt.title}
                              </h4>

                              {/* Event Metadata (Date, Time, Duration, Instructor) */}
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                                <div className="flex items-center gap-1.5">
                                  <Calendar size={13} className="text-emerald-600 shrink-0" />
                                  <span className="font-bold text-slate-800">{formattedDate || "Date non définie"}</span>
                                </div>

                                {eventTime && (
                                  <div className="flex items-center gap-1.5">
                                    <Clock size={13} className="text-emerald-600 shrink-0" />
                                    <span className="font-semibold text-slate-800">{eventTime} ({duration} min)</span>
                                  </div>
                                )}

                                <div className="flex items-center gap-1.5">
                                  <Users size={13} className="text-slate-400 shrink-0" />
                                  <span className="text-slate-600">Formateur : <strong className="text-slate-800">{evt.instructor || evt.teacher || "Professeur Nabil Chaouch"}</strong></span>
                                </div>
                              </div>

                              {/* Description / Instructions */}
                              {(evt.description || evt.instructions) && (
                                <p className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-100 line-clamp-2">
                                  {evt.description || evt.instructions}
                                </p>
                              )}

                              {/* Meeting Link Preview */}
                              {meetingLink && (
                                <div className="flex items-center gap-2 pt-0.5">
                                  <span className="text-[11px] font-semibold text-slate-500 shrink-0">Lien Visio :</span>
                                  <span className="font-mono text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200 truncate max-w-xs sm:max-w-md">
                                    {meetingLink}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Action Buttons Column */}
                            <div className="flex flex-wrap sm:flex-nowrap lg:flex-col items-stretch justify-end gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                              {/* Lancer le Live & Copier le lien */}
                              {meetingLink ? (
                                <div className="flex items-center gap-1.5 w-full sm:w-auto">
                                  <a
                                    href={meetingLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-xs transition-all text-center cursor-pointer"
                                    title="Ouvrir directement la salle Zoom / Meet"
                                  >
                                    <Video size={13} />
                                    <span>Lancer le Live</span>
                                    <ExternalLink size={11} className="opacity-80" />
                                  </a>

                                  <button
                                    type="button"
                                    onClick={() => handleCopyMeetingLink(meetingLink, evt.id)}
                                    className={`p-2 rounded-xl border transition-colors cursor-pointer text-xs font-semibold flex items-center gap-1 ${
                                      copiedEventId === evt.id
                                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                        : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                                    }`}
                                    title="Copier le lien de la visio dans le presse-papier"
                                  >
                                    {copiedEventId === evt.id ? (
                                      <>
                                        <CheckCheck size={14} className="text-emerald-700" />
                                        <span className="hidden sm:inline text-[11px] text-emerald-700">Copié</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy size={14} />
                                        <span className="hidden sm:inline text-[11px]">Copier</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-400 italic text-center py-1">
                                  Aucun lien visio
                                </div>
                              )}

                              {/* Modifier & Supprimer */}
                              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                                <button
                                  type="button"
                                  onClick={() => handleEditEventClick(evt)}
                                  className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl font-bold text-xs transition-colors cursor-pointer"
                                  title="Charger les paramètres dans le formulaire pour modifier"
                                >
                                  <Edit3 size={13} />
                                  <span>Modifier</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteEvent(evt.id)}
                                  className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl font-bold text-xs transition-colors cursor-pointer"
                                  title="Annuler et supprimer définitivement cette séance"
                                >
                                  <Trash2 size={13} />
                                  <span>Supprimer</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })()}
        </motion.div>
      )}

      {/* VIEWPORT 4.5: INTEGRATED STUDENT CALENDAR PREVIEW */}
      {activeSubTab === "calendar" && (
        <motion.div
          key="calendar"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="border border-[#E5E7EB] rounded-2xl p-6 bg-white shadow-xs"
        >
          <CalendrierView isPremiumUser={true} />
        </motion.div>
      )}

      {/* VIEWPORT 4.6: STUDENT TO-DO EVENTS & FILE UPLOADS MANAGEMENT */}
      {activeSubTab === "todo-events" && (
        <motion.div
          key="todo-events"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="w-full space-y-8"
        >
          {/* Create Todo Event Form (Expanded Full-Width Card) */}
          <div className="w-full border border-slate-200/90 rounded-3xl p-6 sm:p-8 bg-white shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5">
              <div className="flex items-center gap-3.5">
                <div className="p-3 bg-pink-50 text-pink-600 rounded-2xl shadow-2xs">
                  <ListTodo size={24} className="stroke-[2.25]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[#0F1E36] text-lg sm:text-xl tracking-tight">Nouveau Devoir & Exercice (To-Do)</h3>
                  <p className="text-xs sm:text-sm text-gray-500 font-medium">Créez et planifiez des devoirs, exercices d'entraînement et séries avec niveau scolaire, filières ciblées et pièces jointes.</p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-pink-50 text-pink-700 border border-pink-200">
                  <CheckSquare size={14} className="shrink-0" />
                  <span>{todoEvents.length} devoirs planifiés</span>
                </span>
              </div>
            </div>

            <form onSubmit={handleCreateTodoSubmit} className="space-y-6">
              {/* 1. Intitulé du devoir / exercice */}
              <div className="space-y-2">
                <label className="text-[11px] text-gray-500 font-bold uppercase tracking-wider block">
                  Intitulé du devoir / exercice *
                </label>
                <input 
                  type="text" 
                  placeholder="Ex : Série d'exercices N°3 - Récursivité & Algorithmes Avancés"
                  required
                  value={newTodo.name}
                  onChange={(e) => setNewTodo({ ...newTodo, name: e.target.value })}
                  className="w-full text-sm font-semibold px-4 py-3 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl shadow-2xs focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500 transition-all placeholder:text-gray-400 text-slate-800"
                />
              </div>

              {/* 2. Dates & Horaires (3 Columns) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="text-[11px] text-gray-500 font-bold uppercase tracking-wider block flex items-center gap-1.5">
                    <Calendar size={13} className="text-pink-600" />
                    <span>Date d'assignation *</span>
                  </label>
                  <input 
                    type="date" 
                    required
                    value={newTodo.date}
                    onChange={(e) => setNewTodo({ ...newTodo, date: e.target.value })}
                    className="w-full text-sm font-semibold px-3.5 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500 transition-all text-slate-800 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] text-gray-500 font-bold uppercase tracking-wider block flex items-center gap-1.5">
                    <Clock size={13} className="text-pink-600" />
                    <span>Heure de début *</span>
                  </label>
                  <input 
                    type="time" 
                    required
                    value={newTodo.hour}
                    onChange={(e) => setNewTodo({ ...newTodo, hour: e.target.value })}
                    className="w-full text-sm font-semibold px-3.5 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500 transition-all text-slate-800 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] text-pink-700 font-bold uppercase tracking-wider block flex items-center gap-1.5">
                    <Calendar size={13} className="text-pink-600" />
                    <span>Date d'échéance (Due Date) *</span>
                  </label>
                  <input 
                    type="date" 
                    required
                    value={newTodo.dueDate}
                    onChange={(e) => setNewTodo({ ...newTodo, dueDate: e.target.value })}
                    className="w-full text-sm font-semibold px-3.5 py-2.5 bg-pink-50/40 hover:bg-white focus:bg-white border border-pink-200 rounded-xl focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500 transition-all text-pink-950 cursor-pointer font-bold"
                  />
                </div>
              </div>

              {/* 3. CIBLAGE PÉDAGOGIQUE: Niveau & Filières */}
              <div className="space-y-4 pt-1">
                {/* Standard Single-Select Niveau Scolaire */}
                <div className="max-w-xs space-y-2">
                  <label className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">
                    NIVEAU SCOLAIRE
                  </label>
                  <select
                    value={newTodo.grade || newTodo.targetClass || "4ème"}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewTodo({ ...newTodo, grade: val, targetClass: val });
                    }}
                    className="w-full text-sm px-3.5 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500 transition-all cursor-pointer"
                  >
                    {GRADES_OPTIONS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>

                {/* Multi-select Branch Checkbox Grid */}
                <BranchCheckboxGroup
                  value={newTodo.sections || newTodo.section}
                  onChange={(selected, formattedStr) => {
                    setNewTodo({
                      ...newTodo,
                      sections: selected,
                      section: formattedStr || 'Tous'
                    });
                  }}
                  idPrefix="todo-branch-check"
                />
              </div>

              {/* 4. Audience & Formules d'accès */}
              <div className="space-y-2 pt-1">
                <AccessTierSelector
                  selectedTiers={newTodo.allowedTiers}
                  onChange={(updatedTiers) => setNewTodo({ ...newTodo, allowedTiers: updatedTiers, isPremium: !updatedTiers.includes('FREEMIUM') })}
                  label="Audiences autorisées pour ce devoir"
                />
              </div>

              {/* 5. Rappels & Consignes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[11px] text-gray-500 font-bold uppercase tracking-wider block">
                    Rappel / Notification
                  </label>
                  <input 
                    type="text" 
                    placeholder="Ex : Alerte J-1 avant l'échéance à 20h00"
                    value={newTodo.reminder}
                    onChange={(e) => setNewTodo({ ...newTodo, reminder: e.target.value })}
                    className="w-full text-sm px-3.5 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl font-medium text-slate-800 focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500 transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] text-gray-500 font-bold uppercase tracking-wider block">
                    Consignes / Notes additionnelles
                  </label>
                  <textarea 
                    placeholder="Consignes facultatives pour guider les élèves (format attendu, barème, conseils)..."
                    rows={3}
                    value={newTodo.notes}
                    onChange={(e) => setNewTodo({ ...newTodo, notes: e.target.value })}
                    className="w-full text-sm p-3 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl font-medium text-slate-800 focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500 transition-all leading-relaxed"
                  />
                </div>
              </div>

              {/* 6. Attaching file zone (pdf, png, jpg) */}
              <div className="space-y-2">
                <label className="text-[11px] text-gray-500 font-bold uppercase tracking-wider block">
                  Fichier Joint (PDF, PNG, JPG)
                </label>
                
                {!newTodo.pdfName ? (
                  <div className="border-2 border-dashed border-gray-200 hover:border-pink-300 rounded-2xl p-6 text-center bg-slate-50/50 hover:bg-pink-50/30 transition-all cursor-pointer relative group">
                    <input 
                      type="file" 
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={handleTodoFileChange}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                    <div className="p-3 bg-white rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-2 shadow-2xs group-hover:scale-105 transition-transform text-pink-600">
                      <Upload size={20} />
                    </div>
                    <span className="block font-bold text-gray-700 text-xs sm:text-sm">Cliquez ou glissez un fichier ici</span>
                    <span className="block text-xs text-gray-400 mt-1">Formats acceptés : PDF, PNG, JPG (taille max 5 Mo)</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between border border-emerald-200 bg-emerald-50/80 p-3.5 rounded-xl">
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <Paperclip size={18} className="text-emerald-600 shrink-0" />
                      <span className="font-bold text-emerald-900 truncate text-xs sm:text-sm">{newTodo.pdfName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNewTodo({ ...newTodo, pdfContent: "", pdfName: "" })}
                      className="p-1.5 text-emerald-700 hover:bg-emerald-200/60 rounded-full transition-colors cursor-pointer shrink-0"
                      title="Retirer ce fichier"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmittingTodo}
                  className={`w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer text-white ${
                    isSubmittingTodo 
                      ? "bg-gray-400 cursor-not-allowed" 
                      : "bg-pink-600 hover:bg-pink-700 active:scale-98 hover:shadow"
                  }`}
                >
                  <PlusCircle size={16} />
                  <span>{isSubmittingTodo ? "Enregistrement en cours..." : "Créer le Devoir (To-Do)"}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Todo Events List (Full-Width Card) */}
          <div className="w-full border border-slate-200/90 rounded-3xl p-6 sm:p-8 bg-white shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-150 pb-4">
              <div>
                <h3 className="font-extrabold text-[#0F1E36] text-base sm:text-lg">Liste des devoirs & exercices planifiés</h3>
                <p className="text-xs text-gray-500 font-medium">Consultez, recherchez et gérez les devoirs assignés aux lycéens.</p>
              </div>

              {/* Search input */}
              <div className="relative w-full sm:w-72">
                <Search size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <input 
                  type="text" 
                  placeholder="Rechercher par intitulé, niveau, filière..."
                  value={todoSearch}
                  onChange={(e) => setTodoSearch(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500 transition-all font-medium"
                />
              </div>
            </div>

            <div className="space-y-3.5 max-h-[700px] overflow-y-auto pr-1">
              {todoEvents.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <ListTodo size={36} className="mx-auto text-gray-300 mb-2" />
                  <p className="font-semibold text-gray-600 text-sm">Aucun devoir programmé pour le moment.</p>
                  <p className="text-xs text-gray-400 mt-1">Utilisez le formulaire ci-dessus pour en publier un.</p>
                </div>
              ) : (
                (() => {
                  const filteredTodos = todoEvents.filter(t => {
                    const query = todoSearch.toLowerCase();
                    const sectionsStr = Array.isArray(t.sections) ? t.sections.join(' ') : (t.section || '');
                    return (
                      t.name?.toLowerCase().includes(query) || 
                      t.notes?.toLowerCase().includes(query) ||
                      t.targetClass?.toLowerCase().includes(query) ||
                      t.grade?.toLowerCase().includes(query) ||
                      sectionsStr.toLowerCase().includes(query)
                    );
                  });

                  if (filteredTodos.length === 0) {
                    return (
                      <div className="text-center py-10 text-gray-400">
                        <p className="font-medium text-sm">Aucun résultat pour cette recherche.</p>
                      </div>
                    );
                  }

                  return filteredTodos.map((todo) => (
                    <div 
                      key={todo.id} 
                      className="border border-gray-200/90 hover:border-pink-300 p-5 rounded-2xl bg-white hover:shadow-xs transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-2.5 overflow-hidden flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-gray-900 text-sm sm:text-base">{todo.name}</span>
                          
                          {/* Grade Badge */}
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-pink-50 text-pink-700 border border-pink-200">
                            {todo.grade || todo.targetClass || "4ème"}
                          </span>

                          {/* Branch / Section Badges */}
                          {(() => {
                            const sectionsList = Array.isArray(todo.sections) && todo.sections.length > 0
                              ? todo.sections
                              : (todo.section ? (todo.section === 'Tous' ? ['Tous'] : todo.section.split(',').map((s: string) => s.trim())) : ['Tous']);
                            
                            const isAll = sectionsList.includes('Tous');
                            return (
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                isAll 
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              }`}>
                                {isAll ? 'Toutes les filières' : sectionsList.join(', ')}
                              </span>
                            );
                          })()}

                          {/* Premium Access Badge */}
                          {todo.isPremium ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                              <Award size={11} className="shrink-0" />
                              <span>Premium</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                              Gratuit
                            </span>
                          )}
                        </div>

                        {/* Event Details Row */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-1.5 gap-x-4 text-xs text-gray-500">
                          <div className="flex items-center gap-1.5">
                            <Calendar size={13} className="text-gray-400 shrink-0" />
                            <span>Assigné : <strong className="text-gray-700">{todo.date}</strong></span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock size={13} className="text-gray-400 shrink-0" />
                            <span>Heure : <strong className="text-gray-700">{todo.hour}</strong></span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Calendar size={13} className="text-pink-500 shrink-0" />
                            <span className="text-pink-600">Échéance : <strong>{todo.dueDate}</strong></span>
                          </div>
                        </div>

                        {/* Reminder & Notes */}
                        {todo.reminder && (
                          <div className="bg-amber-50/70 border border-amber-100 p-2.5 rounded-xl text-xs text-amber-800 flex items-start gap-1.5">
                            <Clock size={13} className="text-amber-600 shrink-0 mt-0.5" />
                            <span><strong>Rappel :</strong> {todo.reminder}</span>
                          </div>
                        )}

                        {todo.notes && (
                          <p className="text-gray-600 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed">
                            {todo.notes}
                          </p>
                        )}

                        {/* File Link */}
                        {todo.pdfUrl && (
                          <div className="pt-1">
                            <a 
                              href={todo.pdfUrl} 
                              target="_blank" 
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-pink-600 hover:text-pink-700 bg-pink-50 hover:bg-pink-100 border border-pink-200 px-3.5 py-1.5 rounded-xl cursor-pointer transition-colors"
                            >
                              <Download size={13} className="shrink-0" />
                              <span>Télécharger {todo.pdfName || "le fichier joint"}</span>
                            </a>
                          </div>
                        )}
                      </div>

                      {/* Delete actions */}
                      <div className="flex items-center gap-2 self-end md:self-auto border-t md:border-t-0 pt-2 md:pt-0 shrink-0">
                        <button 
                          onClick={() => handleDeleteTodo(todo.id)}
                          className="px-3.5 py-2 text-rose-600 hover:bg-rose-50 hover:text-rose-700 border border-rose-200 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 font-bold text-xs bg-white shadow-2xs"
                          title="Supprimer ce devoir"
                        >
                          <Trash2 size={14} />
                          <span>Supprimer</span>
                        </button>
                      </div>
                    </div>
                  ));
                })()
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* VIEWPORT 5: CATALOGUE BOUTIQUE & OFFRES ÉDITABLES */}
      {(activeSubTab === "shop" || (activeSubTab as string) === "boutique") && (
        <motion.div
          key="shop-boutique-catalog"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="space-y-6 text-left"
        >
          <AdminBoutiqueCatalog onSuccessToast={(msg) => showFeedback(msg)} />
        </motion.div>
      )}

      {/* VIEWPORT 6: AGENT MANAGEMENT PANEL */}
      {activeSubTab === "agents" && (
        <motion.div
          key="agents"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="grid grid-cols-1 lg:grid-cols-3 gap-6"
        >
          
          {/* Create or Edit form */}
          <div className="border border-[#E5E7EB] rounded-2xl p-6 bg-white shadow-xs h-fit space-y-4">
            <h3 className="font-extrabold text-[#0F1E36] text-sm flex items-center gap-1.5 border-b border-[#E5E7EB] pb-3">
              <ShieldCheck className="text-[#10B981]" size={16} />
              <span>{editingAgent ? "Modifier l'Agent" : "Nouveau Compte Agent"}</span>
            </h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newAgent.fullName || !newAgent.email || !newAgent.password) {
                  showFeedback("Veuillez remplir tous les champs obligatoires (Nom, Email, Mot de passe).", "error");
                  return;
                }

                const isProf =
                  String(newAgent.agentType || "").toUpperCase().includes("PROF") ||
                  Number(newAgent.commissionRate) === 0.20 ||
                  Number(newAgent.rate) === 0.20;
                const rateVal = isProf ? 0.20 : 0.10;
                const categoryType: "professeur" | "assistant" = isProf ? "professeur" : "assistant";
                const agentBadgeCode: "PROFESSEUR" | "ASSISTANT" = isProf ? "PROFESSEUR" : "ASSISTANT";

                const payload = {
                  fullName: newAgent.fullName.trim(),
                  email: newAgent.email.trim().toLowerCase(),
                  password: newAgent.password,
                  city: newAgent.city || "",
                  highSchool: newAgent.highSchool || "",
                  address: newAgent.address || "",
                  role: "agent",
                  agentType: categoryType,
                  category: categoryType,
                  agentCategory: agentBadgeCode,
                  agentBadge: agentBadgeCode,
                  commissionRate: rateVal,
                  rate: rateVal
                };

                const syncAgentInLocalStorage = (agentObj: any) => {
                  if (!agentObj) return;
                  try {
                    const normalizedAgent = {
                      ...agentObj,
                      role: "agent",
                      agentType: categoryType,
                      category: categoryType,
                      agentCategory: agentBadgeCode,
                      agentBadge: agentBadgeCode,
                      commissionRate: rateVal,
                      rate: rateVal
                    };
                    delete normalizedAgent.badge;
                    delete normalizedAgent.pack;
                    delete normalizedAgent.subscriptionTier;

                    const storedUsers = JSON.parse(localStorage.getItem("zed_users") || "[]");
                    if (Array.isArray(storedUsers)) {
                      const exists = storedUsers.some(
                        (u: any) => u.id === normalizedAgent.id || (u.email && normalizedAgent.email && u.email.toLowerCase() === normalizedAgent.email.toLowerCase())
                      );
                      const nextUsers = exists
                        ? storedUsers.map((u: any) =>
                            u.id === normalizedAgent.id || (u.email && normalizedAgent.email && u.email.toLowerCase() === normalizedAgent.email.toLowerCase())
                              ? { ...u, ...normalizedAgent }
                              : u
                          )
                        : [...storedUsers, normalizedAgent];
                      localStorage.setItem("zed_users", JSON.stringify(nextUsers));
                    }
                  } catch (err) {
                    console.warn("Could not sync agent in localStorage:", err);
                  }
                };

                if (editingAgent) {
                  // Update existing agent
                  fetch(`/api/admin/agents/${editingAgent.id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                  })
                    .then(async (res) => {
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.msg || "Erreur lors de la mise à jour");
                      return data;
                    })
                    .then((data) => {
                      const updatedAgent = {
                        ...editingAgent,
                        ...(data.agent || {}),
                        ...payload
                      };
                      syncAgentInLocalStorage(updatedAgent);
                      showFeedback("Compte Agent mis à jour !");
                      setNewAgent({ fullName: "", email: "", password: "", city: "", highSchool: "", address: "", agentType: "assistant", commissionRate: 0.10, rate: 0.10 });
                      setEditingAgent(null);
                      if (updatedAgent) {
                        setUsers((prev) => prev.map((u) => (u.id === updatedAgent.id ? { ...u, ...updatedAgent } : u)));
                      }
                      refreshData();
                      if (onAdminActionRefetch) onAdminActionRefetch();
                    })
                    .catch((err) => showFeedback(err.message || "Erreur lors de la mise à jour", "error"));
                } else {
                  // Create new agent
                  fetch("/api/admin/agents", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                  })
                    .then(async (res) => {
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.msg || "Erreur lors de la création de l'agent");
                      return data;
                    })
                    .then((data) => {
                      const createdAgent = data.agent ? { ...data.agent, ...payload } : null;
                      if (createdAgent) syncAgentInLocalStorage(createdAgent);
                      showFeedback("Agent créé avec succès !");
                      setNewAgent({ fullName: "", email: "", password: "", city: "", highSchool: "", address: "", agentType: "assistant", commissionRate: 0.10, rate: 0.10 });
                      if (createdAgent) {
                        setUsers((prev) => {
                          const exists = prev.some((u) => u.id === createdAgent.id);
                          if (exists) {
                            return prev.map((u) => (u.id === createdAgent.id ? createdAgent : u));
                          }
                          return [...prev, createdAgent];
                        });
                      }
                      refreshData();
                      if (onAdminActionRefetch) onAdminActionRefetch();
                    })
                    .catch((err) => showFeedback(err.message || "Erreur lors de la création de l'agent", "error"));
                }
              }}
              className="space-y-4 text-xs text-left"
            >
              <div className="space-y-1">
                <label className="block font-bold text-gray-500 uppercase">Nom Complet</label>
                <input 
                  type="text"
                  required
                  placeholder="Ex: Ahmed Ben Salem"
                  value={newAgent.fullName}
                  onChange={(e) => setNewAgent({ ...newAgent, fullName: e.target.value })}
                  className="w-full text-xs p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36] transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-gray-400 uppercase">Adresse mail / Login</label>
                <input 
                  type="email"
                  required
                  placeholder="Ex: ahmed@azed.info"
                  value={newAgent.email}
                  disabled={editingAgent !== null}
                  onChange={(e) => setNewAgent({ ...newAgent, email: e.target.value })}
                  className="w-full text-xs p-2 border border-gray-200 rounded-lg outline-hidden disabled:bg-slate-50 disabled:text-gray-450 focus:border-[#0F1E36] transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-gray-550 uppercase">Mot de Passe</label>
                <input 
                  type="text"
                  required
                  placeholder="Min 6 caractères recommandé"
                  value={newAgent.password}
                  onChange={(e) => setNewAgent({ ...newAgent, password: e.target.value })}
                  className="w-full text-xs p-2 border border-gray-200 rounded-lg outline-hidden font-mono focus:border-[#0F1E36] transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-gray-500 uppercase">Catégorie / Rôle d'Agent</label>
                <select
                  value={newAgent.agentType || (newAgent.commissionRate === 0.20 ? "professeur" : "assistant")}
                  onChange={(e) => {
                    const role = e.target.value as "assistant" | "professeur";
                    const rateVal = role === "professeur" ? 0.20 : 0.10;
                    setNewAgent({ 
                      ...newAgent, 
                      agentType: role,
                      commissionRate: rateVal,
                      rate: rateVal
                    });
                  }}
                  className="w-full text-xs p-2 border border-gray-200 rounded-lg outline-hidden bg-white focus:border-[#0F1E36] transition-colors font-bold text-gray-700"
                >
                  <option value="assistant">Assistant (10% commission)</option>
                  <option value="professeur">Professeur (20% commission)</option>
                </select>
              </div>

              <div className="pt-2 flex gap-1.5">
                <button 
                  type="submit"
                  className="flex-1 py-2 bg-[#10B981] hover:bg-[#0da673] text-white font-bold rounded-lg uppercase tracking-wider cursor-pointer text-center text-[10px]"
                >
                  {editingAgent ? "Enregistrer" : "Créer l'Agent"}
                </button>
                {editingAgent && (
                  <button 
                    type="button"
                    onClick={() => {
                      setEditingAgent(null);
                      setNewAgent({ fullName: "", email: "", password: "", city: "", highSchool: "", address: "", agentType: "assistant", commissionRate: 0.10, rate: 0.10 });
                    }}
                    className="px-3 py-2 bg-gray-150 hover:bg-gray-250 text-gray-700 font-bold rounded-lg cursor-pointer text-center text-[10px]"
                  >
                    Annuler
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* List of Agents */}
          <div className="lg:col-span-2 border border-[#E5E7EB] rounded-2xl p-6 bg-white shadow-xs space-y-4 text-left">
            <div>
              <h3 className="font-extrabold text-[#0F1E36] text-sm">Registre des Agents de Direction</h3>
              <p className="text-[11px] text-gray-400 mt-0.5">Ces agents disposent d'un accès séparé limité à la page de validation des reçus étudiants et des paniers.</p>
            </div>

            <div className="overflow-x-auto border border-slate-200/80 rounded-xl bg-white shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[10px] uppercase tracking-wider">
                    <th className="p-3.5 pl-4">Agent & Contact</th>
                    <th className="p-3.5">Catégorie / Taux</th>
                    <th className="p-3.5">Suivi des Commissions & Solde</th>
                    <th className="p-3.5 text-right pr-4">Actions & Payouts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150">
                  {users.filter(u => u.role === "agent").length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-slate-400 italic font-medium">
                        Aucun agent de direction enregistré actuellement. Utilisez le formulaire de gauche pour en créer un.
                      </td>
                    </tr>
                  ) : (
                    users.filter(u => u.role === "agent").map((ag) => {
                      const isProf =
                        String((ag as any).agentCategory || (ag as any).agentBadge || ag.agentType || (ag as any).category || "").toUpperCase().includes("PROF") ||
                        Number((ag as any).commissionRate ?? (ag as any).rate) === 0.20 ||
                        Number((ag as any).commissionRate ?? (ag as any).rate) === 20;
                      const agentRate = isProf ? 0.20 : 0.10;
                      const agentComms = commissions.filter(c => c.agentId === ag.id);
                      const totalEarned = agentComms.reduce((sum, c) => {
                        if (c.type === "DEDUCTION" || c.status === "rejected") {
                          return sum + (c.earnedCommission < 0 ? c.earnedCommission : -Math.abs(c.earnedCommission || 0));
                        }
                        const val = c.earnedCommission !== undefined && c.earnedCommission !== null
                          ? c.earnedCommission
                          : (c.amount ? c.amount * (c.rate ? c.rate / 100 : agentRate) : 0);
                        return sum + val;
                      }, 0);
                      const inscrCount = agentComms.filter(c => c.type !== "DEDUCTION").length;

                      const agentWithdrawals = withdrawals.filter(w => w.agentId === ag.id);
                      const approvedWithdrawals = agentWithdrawals
                        .filter(w => w.status === "approved")
                        .reduce((sum, w) => sum + w.amount, 0);
                      const pendingWithdrawals = agentWithdrawals
                        .filter(w => w.status === "pending")
                        .reduce((sum, w) => sum + w.amount, 0);

                      const totalDeducted = approvedWithdrawals + pendingWithdrawals;
                      const remainingCommission = Math.max(0, totalEarned - totalDeducted);
                      const isPasswordVisible = visibleAgentPasswords[ag.id] || false;

                      return (
                        <tr key={ag.id} className="hover:bg-slate-50/70 transition-colors">
                          {/* 1. AGENT & CONTACT */}
                          <td className="p-3.5 pl-4 align-top">
                            <div className="flex items-start gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-slate-100 text-[#0F1E36] flex items-center justify-center font-black text-xs shrink-0 uppercase border border-slate-200 mt-0.5 shadow-2xs">
                                {ag.fullName.charAt(0)}
                              </div>
                              <div className="space-y-1">
                                <span className="font-extrabold text-[#0F1E36] text-xs block">{ag.fullName}</span>
                                <span className="text-[11px] text-slate-500 font-mono block">{ag.email}</span>
                                
                                {/* Password reveal toggle */}
                                <div className="flex items-center gap-1.5 text-[10px] text-slate-500 pt-1">
                                  <span className="font-semibold text-slate-400">🔑 Mot de passe :</span>
                                  <span className="font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200/60 px-1.5 py-0.5 rounded text-[10px] tracking-wider">
                                    {isPasswordVisible ? (ag.password || "N/A") : "••••••••"}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setVisibleAgentPasswords(prev => ({ ...prev, [ag.id]: !prev[ag.id] }))}
                                    className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                                    title={isPasswordVisible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                                  >
                                    {isPasswordVisible ? <EyeOff size={13} /> : <Eye size={13} />}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* 2. CATEGORIE / TAUX */}
                          <td className="p-3.5 align-top">
                            <div className="space-y-1">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-extrabold rounded-lg border uppercase tracking-wider ${
                                isProf
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : "bg-indigo-50 text-indigo-800 border-indigo-200"
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${isProf ? "bg-emerald-500" : "bg-indigo-500"}`}></span>
                                {isProf ? "PROFESSEUR (20%)" : "ASSISTANT (10%)"}
                              </span>
                              <p className="text-[10px] text-slate-400 font-medium">Commission auto</p>
                            </div>
                          </td>

                          {/* 3. SUIVI DES COMMISSIONS (Structured KPI Cards) */}
                          <td className="p-3.5 align-top">
                            <div className="space-y-2.5">
                              {/* Mini KPI Cards Grid */}
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {/* Accumulé */}
                                <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5">
                                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Total Accumulé</span>
                                  <span className="text-xs font-black text-slate-800 font-mono block">
                                    {totalEarned.toFixed(2)} <span className="text-[9px] font-bold text-slate-400">DT</span>
                                  </span>
                                </div>

                                {/* Avances Déduites */}
                                <div className={`p-2 rounded-xl border space-y-0.5 ${
                                  totalDeducted > 0 
                                    ? "bg-rose-50/70 border-rose-200/80 text-rose-900" 
                                    : "bg-slate-50/60 border-slate-200/60 text-slate-400"
                                }`}>
                                  <span className="text-[9px] font-bold uppercase tracking-wider block opacity-75">Avances Déduites</span>
                                  <span className={`text-xs font-black font-mono block ${totalDeducted > 0 ? "text-rose-700" : "text-slate-400"}`}>
                                    {totalDeducted.toFixed(2)} <span className="text-[9px] font-bold opacity-60">DT</span>
                                  </span>
                                </div>

                                {/* Solde Disponible (Highlighted KPI) */}
                                <div className="p-2 rounded-xl bg-emerald-50/90 border border-emerald-200/90 space-y-0.5 shadow-2xs">
                                  <span className="text-[9px] font-bold text-emerald-800 uppercase tracking-wider block">Solde Disponible</span>
                                  <span className="text-xs font-black text-emerald-700 font-mono block">
                                    {remainingCommission.toFixed(2)} <span className="text-[9px] font-bold text-emerald-800">DT</span>
                                  </span>
                                </div>
                              </div>

                              {/* Secondary details */}
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] pt-1.5 border-t border-slate-100">
                                <div className="flex items-center gap-3">
                                  <span className="flex items-center gap-1 font-semibold text-slate-600">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                    En attente : <strong className="text-amber-700 font-mono font-bold">{pendingWithdrawals.toFixed(2)} DT</strong>
                                  </span>
                                  <span className="flex items-center gap-1 font-semibold text-slate-600">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                                    Déjà réglé : <strong className="text-blue-700 font-mono font-bold">{approvedWithdrawals.toFixed(2)} DT</strong>
                                  </span>
                                </div>
                                <span className="text-slate-500 font-semibold bg-slate-100 border border-slate-200/60 px-2 py-0.5 rounded-md text-[9.5px]">
                                  {inscrCount} inscription(s)
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* 4. ACTIONS & PAYOUTS */}
                          <td className="p-3.5 pr-4 align-top text-right">
                            <div className="flex justify-end items-center gap-1.5 flex-wrap">
                              {/* Pay action */}
                              {pendingWithdrawals > 0 ? (
                                <>
                                  <button
                                    onClick={() => {
                                      fetch("/api/admin/commissions/pay", {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ agentId: ag.id })
                                      })
                                        .then(res => {
                                          if (!res.ok) throw new Error("Erreur");
                                          return res.json();
                                        })
                                        .then((data) => {
                                          showFeedback(data.msg || `Commissions de ${ag.fullName} réglées avec succès !`);
                                          refreshData();
                                        })
                                        .catch(() => showFeedback("Erreur lors du règlement", "error"));
                                    }}
                                    className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-colors shadow-2xs flex items-center gap-1"
                                    title="Payer et valider toutes les demandes en attente de cet agent"
                                  >
                                    <Coins size={12} />
                                    <span>Payer tout ({pendingWithdrawals.toFixed(2)} DT)</span>
                                  </button>

                                  <button
                                    onClick={() => setSelectedAgentForWithdrawals(ag)}
                                    className="px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1 shadow-2xs"
                                    title="Examiner les demandes de retrait individuelles"
                                  >
                                    <Eye size={12} />
                                    <span>Détails</span>
                                  </button>
                                </>
                              ) : (
                                <button
                                  onClick={() => setSelectedAgentForWithdrawals(ag)}
                                  className="px-2 py-1 bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-[10px] font-medium cursor-pointer transition-colors flex items-center gap-1"
                                  title="Consulter l'historique des retraits de cet agent"
                                >
                                  <Eye size={12} />
                                  <span>Détails</span>
                                </button>
                              )}

                              {/* Reset action */}
                              {totalEarned > 0 && (
                                <button
                                  onClick={() => {
                                    askConfirmation(
                                      "Réinitialiser les commissions",
                                      `Voulez-vous vraiment réinitialiser et vider tout l'historique des commissions de l'agent "${ag.fullName}" ? Cette action est irréversible.`,
                                      () => {
                                        fetch("/api/admin/commissions/reset", {
                                          method: "POST",
                                          headers: { "Content-Type": "application/json" },
                                          body: JSON.stringify({ agentId: ag.id })
                                        })
                                          .then(res => {
                                            if (!res.ok) throw new Error("Erreur");
                                            return res.json();
                                          })
                                          .then(() => {
                                            showFeedback(`Commissions de ${ag.fullName} réinitialisées.`);
                                            refreshData();
                                          })
                                          .catch(() => showFeedback("Erreur lors de la réinitialisation", "error"));
                                      }
                                    );
                                  }}
                                  className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                                  title="Réinitialiser l'historique des gains de cet agent"
                                >
                                  <RefreshCw size={12} />
                                  <span>Reset</span>
                                </button>
                              )}

                              {/* Edit action */}
                              <button
                                onClick={() => {
                                  const isProf =
                                    String((ag as any).agentCategory || (ag as any).agentBadge || ag.agentType || (ag as any).category || "").toUpperCase().includes("PROF") ||
                                    Number((ag as any).commissionRate ?? (ag as any).rate) === 0.20 ||
                                    Number((ag as any).commissionRate ?? (ag as any).rate) === 20;
                                  const role = isProf ? "professeur" : "assistant";
                                  const rateVal = isProf ? 0.20 : 0.10;
                                  setEditingAgent(ag);
                                  setNewAgent({
                                    fullName: ag.fullName,
                                    email: ag.email,
                                    password: ag.password || "student123",
                                    city: ag.city || "",
                                    highSchool: ag.highSchool || "",
                                    address: ag.address || "",
                                    agentType: role,
                                    commissionRate: rateVal,
                                    rate: rateVal
                                  });
                                }}
                                className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1 shadow-2xs"
                                title="Modifier les détails de cet agent"
                              >
                                <Edit size={12} />
                                <span>Modifier</span>
                              </button>

                              {/* Delete action */}
                              <button
                                onClick={() => {
                                  askConfirmation(
                                    "Supprimer un agent",
                                    `Voulez-vous vraiment supprimer définitivement l'agent administratif "${ag.fullName}" ? Cet agent perdra immédiatement ses accès à l'espace de validation.`,
                                    () => {
                                      fetch(`/api/admin/users/${ag.id}`, {
                                        method: "DELETE"
                                      })
                                        .then((res) => {
                                          if (!res.ok) throw new Error("Erreur de suppression");
                                          return res.json();
                                        })
                                        .then(() => {
                                          showFeedback("Agent supprimé avec succès");
                                          setUsers((prev) => prev.filter((u) => u.id !== ag.id));
                                          setCommissions((prev) => prev.filter((c) => c.agentId !== ag.id));
                                          refreshData();
                                        })
                                        .catch((err) => {
                                          console.error("Agent delete error:", err);
                                          showFeedback("Erreur lors de la suppression de l'agent", "error");
                                        });
                                    }
                                  );
                                }}
                                className="p-1.5 text-rose-600 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-lg cursor-pointer transition-colors shadow-2xs"
                                title="Retirer ce compte définitivement"
                              >
                                <Trash2 size={13} />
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

          </div>



        </motion.div>
      )}

      {/* VIEWPORT 7: AGENT COMPREHENSIVE AUDIT LOGS HISTORY */}
      {activeSubTab === "audits" && (
        <motion.div
          key="audits"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="space-y-6"
        >
          
          {/* Audit Dashboard Overview Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-[#E5E7EB] rounded-2xl p-5 bg-white shadow-xs text-left">
              <span className="text-[10px] uppercase font-black text-gray-400 tracking-wider">Total Actions des Agents</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-[#0F1E36]">{auditLogs.length}</span>
                <span className="text-xs text-slate-500 font-semibold">actions consignées</span>
              </div>
            </div>
            <div className="border border-[#E5E7EB] rounded-2xl p-5 bg-white shadow-xs text-left">
              <span className="text-[10px] uppercase font-black text-green-700 tracking-wider">Approbations Validées</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-green-600">
                  {auditLogs.filter(l => l.action === "approved").length}
                </span>
                <span className="text-xs text-slate-500 font-semibold">reçus acceptés</span>
              </div>
            </div>
            <div className="border border-[#E5E7EB] rounded-2xl p-5 bg-white shadow-xs text-left">
              <span className="text-[10px] uppercase font-black text-red-700 tracking-wider">Rejets Consignés</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-red-600">
                  {auditLogs.filter(l => l.action === "rejected").length}
                </span>
                <span className="text-xs text-slate-500 font-semibold">reçus déclinés</span>
              </div>
            </div>
          </div>

          {/* Table Container & Filter Control Panel */}
          <div className="border border-[#E5E7EB] rounded-2xl overflow-hidden bg-white shadow-xs">
            
            {/* Header / Controls */}
            <div className="p-6 bg-slate-50 border-b border-[#E5E7EB] flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="space-y-1 text-left">
                <div className="flex items-center gap-2">
                  <History size={16} className="text-violet-600" />
                  <h3 className="text-[#0F1E36] font-black text-sm tracking-tight m-0">
                    Registre complet de traçabilité des validations
                  </h3>
                </div>
                <p className="text-[11px] text-gray-450 max-w-xl leading-relaxed">
                  Consultez en temps réel l'historique complet des actions effectuées par vos agents administratifs. Chaque approbation ou rejet de paiement est daté et signé électroniquement.
                </p>
              </div>

              {/* Real-time search/filters */}
              <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                <div className="relative flex-1 md:flex-initial min-w-[200px]">
                  <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Chercher élève, e-mail, agent..."
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    className="w-full text-xs pl-8 pr-3 py-1.5 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36] transition-colors bg-white text-[#1F2937]"
                  />
                </div>

                <div className="min-w-[210px]">
                  <MultiSelectCheckboxFilter
                    id="admin-audit-filter-agent"
                    label="Agent validateur"
                    placeholder="Tous les agents"
                    options={Array.from(new Set(auditLogs.map((l) => l.agentId))).map((id) => {
                      const agentName = auditLogs.find((l) => l.agentId === id)?.agentName || id;
                      return {
                        value: id,
                        label: agentName,
                        count: auditLogs.filter((l) => l.agentId === id).length
                      };
                    })}
                    selectedValues={auditAgentFilter}
                    onChange={setAuditAgentFilter}
                  />
                </div>
              </div>
            </div>

            {/* Audit Log Table */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs text-[#1F2937]">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-gray-400 font-bold uppercase text-[9px]">
                    <th className="p-4 whitespace-nowrap">Date & heure</th>
                    <th className="p-4 whitespace-nowrap">Agent validateur</th>
                    <th className="p-4 whitespace-nowrap">Lycéen / Éléve ciblé</th>
                    <th className="p-4 whitespace-nowrap">Montant & Méthode</th>
                    <th className="p-4 whitespace-nowrap">Action consignée</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {(() => {
                    const filtered = auditLogs.filter((log) => {
                      const matchesSearch = 
                        log.studentName.toLowerCase().includes(auditSearch.toLowerCase()) ||
                        log.studentEmail.toLowerCase().includes(auditSearch.toLowerCase()) ||
                        log.agentName.toLowerCase().includes(auditSearch.toLowerCase()) ||
                        log.paymentMethod.toLowerCase().includes(auditSearch.toLowerCase());
                      
                      const matchesAgent = auditAgentFilter.length === 0 || auditAgentFilter.includes(log.agentId);

                      return matchesSearch && matchesAgent;
                    });

                    if (filtered.length === 0) {
                      return (
                        <tr>
                          <td colSpan={5} className="p-12 text-center text-gray-400 font-medium italic">
                            Aucune transaction ou action correspondante dans l'historique d'audit.
                          </td>
                        </tr>
                      );
                    }

                    return filtered.map((log, index) => {
                      return (
                        <tr key={log.id ? `${log.id}-${index}` : `log-${index}`} className="hover:bg-slate-50/40 transition-colors">
                          <td className="p-4 font-mono text-[11px] text-gray-550 font-semibold">
                            {new Date(log.timestamp).toLocaleString("fr-FR")}
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center font-bold text-[9px] uppercase border border-violet-200">
                                {log.agentName.charAt(0)}
                              </div>
                              <div className="text-left">
                                <span className="font-bold text-gray-800 block leading-tight">{log.agentName}</span>
                                <span className="text-[9px] text-gray-400 font-mono block">ID: {log.agentId}</span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="space-y-0.5 text-left">
                              {(() => {
                                const matchedUser = users.find(u => 
                                  (u.email && log.studentEmail && u.email.toLowerCase() === log.studentEmail.toLowerCase()) ||
                                  (u.fullName && log.studentName && u.fullName.toLowerCase() === log.studentName.toLowerCase()) ||
                                  u.id === log.receiptId
                                );
                                const grade = matchedUser?.grade || (log as any).grade || '';
                                const section = matchedUser?.section || (log as any).section || '';
                                const isRE = isEligibleForRE(grade, section);

                                return (
                                  <>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="font-bold text-gray-900">{log.studentName}</p>
                                      {isRE && (
                                        <span className="px-1.5 py-0.2 bg-red-100 text-red-700 font-extrabold text-[9px] rounded uppercase">
                                          RE -20%
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[10px] text-gray-450 font-mono">{log.studentEmail}</p>
                                    {grade && (
                                      <p className="text-[10px] text-slate-500 font-medium">
                                        {grade} {section ? `• ${section}` : ''}
                                      </p>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="space-y-0.5 text-left">
                              <p className="font-extrabold text-[#0F1E36]">{log.amount} DT</p>
                              <span className="text-[9px] uppercase font-bold text-violet-600 bg-violet-50 inline-block px-1.5 py-0.2 rounded border border-violet-100">
                                {log.paymentMethod}
                              </span>
                            </div>
                          </td>
                          <td className="p-4 whitespace-nowrap">
                            {log.action === "approved" ? (
                              <span className="text-[10px] font-bold text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 rounded inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-green-600 animate-pulse" />
                                Approbation validée
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                                Rejet consigné
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>

          </div>

        </motion.div>
      )}

      {/* VIEWPORT 10: PREMIUM PACKS & OFFERS MANAGEMENT */}
      {activeSubTab === "packs" && (
        <motion.div
          key="packs"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="grid grid-cols-1 lg:grid-cols-3 gap-6"
        >
          {/* Creation Form Column */}
          <div className="lg:col-span-1 border border-[#E5E7EB] rounded-2xl p-6 bg-white shadow-xs space-y-5 text-left text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600 bg-violet-50 px-2 py-0.5 rounded">
                PANEL DE CONTRÔLE
              </span>
              <h3 className="font-extrabold text-[#0F1E36] text-base mt-2 flex items-center gap-1.5">
                <Layers size={18} className="text-violet-600" />
                Créer un Pack Premium
              </h3>
              <p className="text-[11px] text-gray-500 mt-1 leading-normal">
                Ajoutez une nouvelle offre d'abonnement ou un forfait d'accès premium au catalogue visible par les élèves.
              </p>
            </div>

            <form onSubmit={handleCreatePack} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Nom de l'offre / du Pack *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Forfait Intégral Bac Info (Trimestre 1 & 2)"
                  value={newPack.title}
                  onChange={(e) => setNewPack({ ...newPack, title: e.target.value })}
                  className="w-full text-xs font-semibold px-3 py-2 border border-gray-250 rounded-xl bg-gray-50/50 focus:bg-white transition-all focus:ring-1 focus:ring-violet-500 outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    Tarif Promo / Actuel (DT) *
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="Ex: 60"
                    value={newPack.price}
                    onChange={(e) => setNewPack({ ...newPack, price: e.target.value })}
                    className="w-full text-xs font-semibold px-3 py-2 border border-gray-250 rounded-xl bg-gray-50/50 focus:bg-white transition-all focus:ring-1 focus:ring-violet-500 outline-hidden"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    Prix d'origine barré (DT)
                  </label>
                  <input
                    type="number"
                    placeholder="Ex: 80 (optionnel)"
                    value={newPack.oldPrice || ""}
                    onChange={(e) => setNewPack({ ...newPack, oldPrice: e.target.value })}
                    className="w-full text-xs font-semibold px-3 py-2 border border-gray-250 rounded-xl bg-gray-50/50 focus:bg-white transition-all focus:ring-1 focus:ring-violet-500 outline-hidden"
                  />
                </div>
              </div>

              <div className="p-3 bg-violet-50/60 border border-violet-200/80 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-gray-800 text-xs flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newPack.showPromoBadge}
                      onChange={(e) => setNewPack({ ...newPack, showPromoBadge: e.target.checked })}
                      className="rounded text-violet-600 focus:ring-violet-500 w-4 h-4"
                    />
                    <span>Afficher le badge de promotion</span>
                  </label>
                  <span className="text-[10px] bg-violet-100 text-violet-800 px-2 py-0.5 rounded font-extrabold uppercase">Marketing</span>
                </div>

                {newPack.showPromoBadge && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold text-gray-600 uppercase">Type de badge</label>
                      <select
                        value={newPack.promoBadgeType}
                        onChange={(e) => setNewPack({ ...newPack, promoBadgeType: e.target.value as "auto" | "custom" })}
                        className="w-full text-xs bg-white border border-gray-200 rounded-lg p-2 font-semibold"
                      >
                        <option value="auto">⚡ Remise % automatique</option>
                        <option value="custom">✍️ Texte personnalisé</option>
                      </select>
                    </div>
                    {newPack.promoBadgeType === "custom" && (
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-gray-600 uppercase">Libellé du badge</label>
                        <input
                          type="text"
                          placeholder="Ex: PROMO SPÉCIALE, -30 DT..."
                          value={newPack.promoBadge || ""}
                          onChange={(e) => setNewPack({ ...newPack, promoBadge: e.target.value })}
                          className="w-full text-xs bg-white border border-gray-200 rounded-lg p-2 font-semibold"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Catégorie de l'offre
                </label>
                <select
                  value={newPack.category}
                  onChange={(e) => setNewPack({ ...newPack, category: e.target.value as any })}
                  className="w-full text-xs font-semibold px-3 py-2 border border-gray-250 rounded-xl bg-gray-50/50 focus:bg-white transition-all focus:ring-1 focus:ring-violet-500 outline-hidden"
                >
                  <option value="Full Access">🏆 Accès Illimité / Premium Global</option>
                  <option value="Pack PDF">📚 Collection de documents / Livres PDF</option>
                  <option value="Cours Video">🎥 Cours Vidéos et Séances enregistrées</option>
                  <option value="Hardware">💻 Matériel informatique ou kits TP</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Sélecteur d'Icône du Pack *
                </label>
                <div className="grid grid-cols-5 gap-1.5 p-2 bg-gray-50 rounded-xl border border-gray-250">
                  {["Award", "Gift", "Zap", "Shield", "Sparkles", "Layers", "BookOpen", "Video", "Terminal", "Activity"].map((iconName) => (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setNewPack({ ...newPack, icon: iconName })}
                      className={`flex flex-col items-center justify-center p-2 rounded-lg border transition-all cursor-pointer ${
                        newPack.icon === iconName 
                          ? "bg-violet-600 text-white border-violet-600 shadow-xs" 
                          : "bg-white text-gray-650 hover:bg-gray-100 border-gray-200"
                      }`}
                      title={iconName}
                    >
                      {renderPackIcon(iconName, 16)}
                      <span className="text-[8px] mt-1 font-semibold truncate max-w-full">{iconName}</span>
                    </button>
                  ))}
                </div>
              </div>

              <ImagePickerInput
                label="Visuel du Pack (Optionnel)"
                value={newPack.image}
                onChange={(val) => setNewPack({ ...newPack, image: val })}
                placeholder="https://images.unsplash.com/photo-..."
                quickTemplates={[
                  { name: "Gold Premium", url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80" },
                  { name: "Scolaire PDF", url: "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=400&q=80" },
                  { name: "Classes Vidéo", url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=400&q=80" }
                ]}
              />

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Description & Contenu du pack *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Quelles fonctionnalités ou documents cet achat déverrouille-t-il ?"
                  value={newPack.description}
                  onChange={(e) => setNewPack({ ...newPack, description: e.target.value })}
                  className="w-full text-xs bg-gray-50/50 rounded-xl border border-gray-250 p-2.5 focus:bg-white transition-all focus:ring-1 focus:ring-violet-500 outline-hidden leading-relaxed"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-violet-650 hover:bg-violet-755 text-white font-extrabold rounded-xl uppercase tracking-wider cursor-pointer text-center transition-all shadow-xs active:scale-95 duration-100"
              >
                🚀 Publier l'Offre Premium
              </button>
            </form>
          </div>

          {/* Existing Packs Directory Column */}
          <div className="lg:col-span-2 border border-[#E5E7EB] rounded-2xl p-6 bg-white shadow-xs space-y-5 text-left">
            <div>
              <h3 className="font-extrabold text-[#0F1E36] text-base flex items-center gap-1.5">
                🎯 Offres de Forfaits Actives
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Ces offres apparaissent actuellement au niveau de l'Espace Shop des élèves pour achat par versement D17 ou RIB.
              </p>
            </div>

            {/* Statistical overview card */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-150 p-4 rounded-xl text-xs">
              <div className="space-y-0.5">
                <span className="text-gray-400 font-semibold block uppercase text-[9px] tracking-wider">Nombre total d'offres</span>
                <span className="text-lg font-bold text-[#0F1E36]">{products.length} Forfaits</span>
              </div>
              <div className="space-y-0.5">
                <span className="text-gray-400 font-semibold block uppercase text-[9px] tracking-wider">Gamme de Prix</span>
                <span className="text-lg font-bold text-violet-650">
                  {products.length > 0 ? Math.min(...products.map(p => p.price)) : 0} DT - {products.length > 0 ? Math.max(...products.map(p => p.price)) : 0} DT
                </span>
              </div>
              <div className="space-y-0.5">
                <span className="text-gray-400 font-semibold block uppercase text-[9px] tracking-wider">Catégories d'Accès</span>
                <span className="text-lg font-bold text-emerald-600">
                  {Array.from(new Set(products.map(p => p.category))).length} Types
                </span>
              </div>
            </div>

            {/* Grid List */}
            {products.length === 0 ? (
              <div className="p-16 text-center border border-dashed border-[#E5E7EB] rounded-2xl max-w-sm mx-auto bg-gray-50/50">
                <Layers size={32} className="text-gray-300 mx-auto mb-3" />
                <p className="font-extrabold text-sm text-gray-800">Aucun produit premium</p>
                <p className="text-xs text-gray-500 mt-1">Utilisez l'échantillonneur de gauche pour éditer votre première offre premium.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[600px] overflow-y-auto pr-1">
                {products.map((p) => {
                  const badgeLabel = getPromoBadgeLabel(p);
                  return (
                    <div
                      key={p.id}
                      className="p-4 border border-[#E5E7EB] rounded-xl bg-white flex flex-col justify-between hover:border-violet-500 transition-all text-xs shadow-xs hover:shadow-sm"
                    >
                      <div className="space-y-3">
                        <div className="relative">
                          <img
                            src={p.image || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80"}
                            alt={p.title}
                            className="w-full h-28 object-cover rounded-lg border border-gray-150 shadow-xs"
                          />
                          <span className="absolute top-2.5 left-2.5 bg-[#0F1E36] text-white text-[9px] font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider select-none">
                            {p.category}
                          </span>
                          {badgeLabel && (
                            <span className="absolute top-2.5 right-2.5 bg-rose-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-xs animate-pulse">
                              {badgeLabel}
                            </span>
                          )}
                        </div>
                        
                        <div className="text-left space-y-1">
                          <div className="flex justify-between items-start gap-2">
                            <h4 className="font-extrabold text-gray-900 text-sm leading-tight line-clamp-1 flex items-center gap-1.5">
                              {renderPackIcon(p.icon, 14, "text-violet-600 shrink-0")}
                              {p.title}
                            </h4>
                            <div className="flex items-center gap-1 shrink-0">
                              {p.oldPrice && p.oldPrice > p.price && (
                                <span className="line-through text-gray-400 font-normal text-xs">{p.oldPrice} DT</span>
                              )}
                              <span className="text-violet-750 bg-violet-50 border border-violet-150 rounded-lg px-2 py-0.5 font-black text-xs">
                                {p.price} DT
                              </span>
                            </div>
                          </div>
                          <p className="text-[11px] text-gray-550 leading-relaxed font-semibold line-clamp-3">
                            {p.description}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 pt-3.5 border-t border-[#E5E7EB] flex items-center justify-between">
                        <span className="text-[9px] text-gray-400 font-mono">ID: {p.id}</span>
                        <button
                          onClick={() => handleDeletePack(p.id)}
                          className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors border border-rose-100 text-[10px]"
                        >
                          <Trash2 size={11} />
                          <span>Retirer l'offre</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* VIEWPORT: SIGN-UP OFFERS & 4 FORMULES CAMPAIGNS */}
      {activeSubTab === "signup-offers" && (
        <motion.div
          key="signup-offers"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ duration: 0.2 }}
          className="space-y-6"
        >
          <AdminCampaignsView />
        </motion.div>
      )}

      {/* VIEWPORT 11: DESIGN & BRANDING CUSTOMIZATION */}
      {activeSubTab === "branding" && (
        <motion.div
          key="branding"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ duration: 0.2 }}
          className="bg-white border border-[#E5E7EB] rounded-2xl p-6 md:p-8 space-y-8 shadow-sm text-left"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-150 pb-5">
            <div>
              <h2 className="text-lg font-black text-[#0F1E36] tracking-tight flex items-center gap-2">
                <Palette className="text-violet-600" size={22} />
                Personnalisation & Design de la Plateforme
              </h2>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                Modifiez les logos, les couleurs principales, les icônes ainsi que les illustrations de la page d'accueil de la plateforme d'apprentissage.
              </p>
            </div>
            
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(new CustomEvent("open-identity-modal"));
                }}
                className="px-4 py-2 bg-[#0F1E36] hover:bg-[#15294a] text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <span>🏢</span> Paramètres de l'Identité
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onSaveBranding) {
                    onSaveBranding({
                      logoUrl: "",
                      logoText: "A-Zed Info",
                      primaryColor: "#0F1E36",
                      secondaryColor: "#10B981",
                      heroImageUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=500",
                      studentImageUrl: "https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&q=80&w=400",
                      platformIcon: ""
                    }).then((ok) => {
                      if (ok) {
                        alert("Le design a été réinitialisé aux valeurs d'usine !");
                        onAdminActionRefetch();
                      }
                    });
                  }
                }}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Réinitialiser
              </button>
            </div>
          </div>

          <div className="mb-6">
            <DesignBrandingAdmin />
          </div>

          <BrandingForm
            logoUrl={logoUrl}
            logoText={logoText}
            primaryColor={primaryColor}
            secondaryColor={secondaryColor}
            heroImageUrl={heroImageUrl}
            studentImageUrl={studentImageUrl}
            loginImageUrl={loginImageUrl}
            registerImageUrl={registerImageUrl}
            platformIcon={platformIcon}
            landingHeroTitle={landingHeroTitle}
            landingHeroHighlight={landingHeroHighlight}
            landingHeroSubtext={landingHeroSubtext}
            overlayAlAdmisText={overlayAlAdmisText}
            overlayAlAdmisBg={overlayAlAdmisBg}
            overlayAlAdmisTextColor={overlayAlAdmisTextColor}
            overlayKhaliaAlaynaText={overlayKhaliaAlaynaText}
            overlayKhaliaAlaynaBg={overlayKhaliaAlaynaBg}
            overlayKhaliaAlaynaTextColor={overlayKhaliaAlaynaTextColor}
            overlayPlatformActiveHeader={overlayPlatformActiveHeader}
            overlayPlatformActiveSubtext={overlayPlatformActiveSubtext}
            overlayPlatformActiveIcon={overlayPlatformActiveIcon}
            overlayPlatformActiveBg={overlayPlatformActiveBg}
            overlayPlatformActiveTextColor={overlayPlatformActiveTextColor}
            headingFont={headingFont}
            bodyFont={bodyFont}
            teacherAvatar={teacherAvatar}
            authHeroImageConfig={authHeroImageConfig}
            onSave={async (newConfig) => {
              if (onSaveBranding) {
                const ok = await onSaveBranding(newConfig);
                if (ok) {
                  onAdminActionRefetch();
                  return true;
                }
              }
              return false;
            }}
          />
        </motion.div>
      )}

      {/* VIEWPORT: MEDIA ICONS & GIFS MANAGEMENT */}
      {activeSubTab === "media-icons" && (
        <motion.div
          key="media-icons"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ duration: 0.2 }}
          className="space-y-6"
        >
          <MediaIconsManager />
        </motion.div>
      )}

      {/* VIEWPORT 12: CMS UPDATES MANAGEMENT */}
      {activeSubTab === "updates" && (
        <motion.div
          key="updates"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ duration: 0.2 }}
          className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-6"
        >
          <div className="border-b border-gray-150 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded">
                Console CMS
              </span>
              <h2 className="text-[#0F1E36] font-extrabold text-xl mt-1 flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-600 shrink-0 shadow-xs">
                  <RefreshCw className="w-4 h-4" />
                </span>
                <span>Mises à jour & Configuration du Contenu</span>
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Gérez la structure, la typographie, les visuels et les textes de la page d'accueil et de l'espace élève.
              </p>
            </div>

            {/* Toggle between CmsManager and UpdatesDashboard */}
            <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200">
              <button
                type="button"
                onClick={() => setCmsMode("manager")}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                  cmsMode === "manager" 
                    ? "bg-white text-blue-600 shadow-xs" 
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                Moteur CmsManager
              </button>
              <button
                type="button"
                onClick={() => setCmsMode("standard")}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                  cmsMode === "standard" 
                    ? "bg-white text-blue-600 shadow-xs" 
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                Tableau complet
              </button>
            </div>
          </div>

          {cmsMode === "manager" ? (
            <CmsManager onSaved={onAdminActionRefetch} />
          ) : (
            <UpdatesDashboard onConfigSaved={onAdminActionRefetch} />
          )}
        </motion.div>
      )}

      {/* VIEWPORT: DEMOS & EXTRAITS VIDEO MANAGER */}
      {(activeSubTab === "demos" || activeSubTab === "videos_demo" || activeSubTab === "demo-videos" || (activeSubTab as string) === "videos") && (
        <motion.div
          key="demos-manager-page"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="space-y-6 text-left"
        >
          <AdminDemoVideosManager onSuccessToast={(msg) => showFeedback(msg)} />
        </motion.div>
      )}

      {/* VIEWPORT: PROFIL & SÉCURITÉ ADMIN */}
      {(activeSubTab === "profil-securite" || activeSubTab === "profile" || (activeSubTab as string) === "profil") && (
        <motion.div
          key="profil-securite-page"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          <AdminProfileSecurityView
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            onAdminActionRefetch={onAdminActionRefetch}
          />
        </motion.div>
      )}
    </AnimatePresence>

      {/* CUSTOM STATE CONFIRMATION OVERLAY */}
      {confirmModal && (
        <div className="fixed inset-0 z-[99] flex items-center justify-center bg-[#0F1E36]/50 backdrop-blur-xs p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-150 space-y-4 text-left">
            <h3 className="text-sm font-extrabold text-[#0F1E36] flex items-center gap-1.5">
              ⚠️ Confirmation requise
            </h3>
            
            <p className="text-xs text-gray-650 leading-relaxed font-semibold">
              {confirmModal.message}
            </p>

            <div className="flex justify-end gap-2 pt-1.5">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-bold cursor-pointer transition-colors"
              >
                Annuler
              </button>
              
              <button
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal(null);
                }}
                className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-xs"
              >
                Confirmer l'action
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AGENT WITHDRAWALS DETAIL MODAL */}
      {selectedAgentForWithdrawals && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0F1E36]/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 flex flex-col max-h-[85vh] text-left">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-black text-sm uppercase">
                  {selectedAgentForWithdrawals.fullName.charAt(0)}
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#0F1E36]">
                    Demandes d'Avances & Retraits — {selectedAgentForWithdrawals.fullName}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {selectedAgentForWithdrawals.email}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedAgentForWithdrawals(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="py-4 space-y-4 overflow-y-auto flex-1 pr-1">
              {(() => {
                const agentComms = commissions.filter(c => c.agentId === selectedAgentForWithdrawals.id);
                const totalEarned = agentComms.reduce((sum, c) => sum + c.earnedCommission, 0);
                const agentWiths = withdrawals.filter(w => w.agentId === selectedAgentForWithdrawals.id);
                
                const pendingWiths = agentWiths.filter(w => w.status === "pending" || w.status === "EN_ATTENTE");
                const totalPendingAmt = pendingWiths.reduce((sum, w) => sum + w.amount, 0);

                const approvedWiths = agentWiths.filter(w => w.status === "approved" || w.status === "paid" || w.status === "APPROUVE" || w.status === "PAYE");
                const totalApprovedAmt = approvedWiths.reduce((sum, w) => sum + w.amount, 0);

                const remaining = Math.max(0, totalEarned - (totalApprovedAmt + totalPendingAmt));

                return (
                  <div className="space-y-4">
                    {/* KPI Recap */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-0.5">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Total Accumulé</span>
                        <span className="text-xs font-black text-slate-800 font-mono">{totalEarned.toFixed(2)} DT</span>
                      </div>
                      <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-0.5">
                        <span className="text-[9px] font-bold text-amber-700 uppercase tracking-wider block">En Attente</span>
                        <span className="text-xs font-black text-amber-800 font-mono">{totalPendingAmt.toFixed(2)} DT</span>
                      </div>
                      <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl space-y-0.5">
                        <span className="text-[9px] font-bold text-blue-700 uppercase tracking-wider block">Déjà Réglé</span>
                        <span className="text-xs font-black text-blue-800 font-mono">{totalApprovedAmt.toFixed(2)} DT</span>
                      </div>
                      <div className="p-3 bg-emerald-50/90 border border-emerald-200/90 rounded-xl space-y-0.5">
                        <span className="text-[9px] font-bold text-emerald-800 uppercase tracking-wider block">Solde Restant</span>
                        <span className="text-xs font-black text-emerald-700 font-mono">{remaining.toFixed(2)} DT</span>
                      </div>
                    </div>

                    {/* Bulk Pay banner */}
                    {totalPendingAmt > 0 && (
                      <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3">
                        <div>
                          <h4 className="text-xs font-extrabold text-emerald-950">
                            ⚡ Règlement global disponible
                          </h4>
                          <p className="text-[10px] text-emerald-700 font-medium">
                            Approuver et régler toutes les demandes en attente ({pendingWiths.length} demande(s) pour un total de {totalPendingAmt.toFixed(2)} DT).
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            fetch("/api/admin/commissions/pay", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ agentId: selectedAgentForWithdrawals.id })
                            })
                              .then(res => {
                                if (!res.ok) throw new Error();
                                return res.json();
                              })
                              .then((data) => {
                                showFeedback(data.msg || "Toutes les demandes ont été approuvées et réglées !");
                                refreshData();
                              })
                              .catch(() => showFeedback("Erreur lors du règlement global", "error"));
                          }}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs cursor-pointer shrink-0 flex items-center gap-1.5"
                        >
                          <Coins size={14} />
                          <span>Tout Payer ({totalPendingAmt.toFixed(2)} DT)</span>
                        </button>
                      </div>
                    )}

                    {/* Table */}
                    <div className="border border-slate-200/80 rounded-xl overflow-hidden bg-white">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[10px] uppercase tracking-wider">
                            <th className="p-3 pl-4">Date & Heure</th>
                            <th className="p-3">Montant</th>
                            <th className="p-3 text-center">Statut</th>
                            <th className="p-3 text-right pr-4">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-150">
                          {agentWiths.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="p-6 text-center text-slate-400 italic font-medium">
                                Aucune demande d'avance enregistrée pour cet agent.
                              </td>
                            </tr>
                          ) : (
                            agentWiths.map((w) => {
                              const isPending = w.status === "pending" || w.status === "EN_ATTENTE";
                              const isApproved = w.status === "approved" || w.status === "paid" || w.status === "APPROUVE" || w.status === "PAYE";
                              const isRejected = w.status === "rejected" || w.status === "REJETE";

                              return (
                                <tr key={w.id} className="hover:bg-slate-50/60 transition-colors">
                                  <td className="p-3 pl-4 font-mono text-[11px] text-slate-600">
                                    {w.requestDate}
                                  </td>
                                  <td className="p-3 font-mono font-black text-slate-900 text-xs">
                                    {w.amount.toFixed(2)} TND
                                  </td>
                                  <td className="p-3 text-center">
                                    <span className={`inline-block px-2.5 py-0.5 text-[10px] font-extrabold rounded-full border uppercase ${
                                      isApproved
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : isRejected
                                        ? "bg-rose-50 text-rose-700 border-rose-200"
                                        : "bg-amber-50 text-amber-700 border-amber-200 animate-pulse"
                                    }`}>
                                      {isApproved ? "Approuvé" : isRejected ? "Refusé" : "En attente"}
                                    </span>
                                  </td>
                                  <td className="p-3 pr-4 text-right">
                                    {isPending ? (
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          onClick={() => handleWithdrawalAction(w.id, "approved")}
                                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold cursor-pointer transition-colors shadow-2xs"
                                          title="Approuver cette demande spécifique"
                                        >
                                          Approuver
                                        </button>
                                        <button
                                          onClick={() => handleWithdrawalAction(w.id, "rejected")}
                                          className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-[10px] font-bold cursor-pointer transition-colors"
                                          title="Refuser cette demande spécifique"
                                        >
                                          Refuser
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-[10px] text-slate-400 font-semibold italic">Traitée</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-100 flex justify-end shrink-0">
              <button
                onClick={() => setSelectedAgentForWithdrawals(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT USER PROFILE MODAL - DISABLED AS WE NOW USE A DEDICATED COMFORTABLE PAGE */}
      {false && editingUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0F1E36]/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-150 flex flex-col max-h-[90vh] text-left my-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 shrink-0">
              <h3 className="text-sm font-extrabold text-[#0F1E36] flex items-center gap-1.5">
                ✏️ Modifier le Profil Utilisateur
              </h3>
              <button 
                onClick={() => setEditingUser(null)}
                className="text-gray-400 hover:text-gray-650 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={(e) => {
              e.preventDefault();
              fetch("/api/admin/users/status", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  userId: editingUser.id,
                  ...editUserForm
                })
              })
                .then(res => {
                  if (!res.ok) throw new Error();
                  return res.json();
                })
                .then(() => {
                  showFeedback("Profil utilisateur modifié avec succès !");
                  setEditingUser(null);
                  refreshData();
                })
                .catch(() => showFeedback("Erreur lors de la mise à jour", "error"));
            }} className="flex flex-col flex-1 overflow-hidden min-h-0 text-xs mt-3">
              <div className="space-y-3.5 overflow-y-auto pr-1 flex-1 py-1">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block font-bold text-gray-500 uppercase text-[10px]">Nom Complet</label>
                    <input 
                      type="text" 
                      required 
                      value={editUserForm.fullName || ""} 
                      onChange={e => setEditUserForm({ ...editUserForm, fullName: e.target.value })}
                      className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-gray-500 uppercase text-[10px]">E-mail / Login</label>
                    <input 
                      type="email" 
                      required 
                      value={editUserForm.email || ""} 
                      onChange={e => setEditUserForm({ ...editUserForm, email: e.target.value })}
                      className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block font-bold text-gray-500 uppercase text-[10px]">Mot de Passe</label>
                    <input 
                      type="text" 
                      required 
                      value={editUserForm.password || ""} 
                      onChange={e => setEditUserForm({ ...editUserForm, password: e.target.value })}
                      className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36] font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-gray-500 uppercase text-[10px]">Rôle</label>
                    <select 
                      value={editUserForm.role || "student"} 
                      onChange={e => setEditUserForm({ ...editUserForm, role: e.target.value as any })}
                      className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                    >
                      <option value="student">Élève (Student)</option>
                      <option value="agent">Agent de direction</option>
                      <option value="admin">Administrateur</option>
                    </select>
                  </div>
                </div>

                {editUserForm.role === "student" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block font-bold text-gray-500 uppercase text-[10px]">NIVEAU SCOLAIRE</label>
                        <select 
                          value={
                            editUserForm.grade === "1er" || editUserForm.grade === "1ère" || editUserForm.grade === "1ère année" || editUserForm.grade === "1ère Année" ? "1ère" :
                            editUserForm.grade === "2ème" || editUserForm.grade === "2ème année" || editUserForm.grade === "2ème Année" ? "2ème" :
                            editUserForm.grade === "3ème" || editUserForm.grade === "3ème année" || editUserForm.grade === "3ème Année" ? "3ème" :
                            editUserForm.grade === "4ème" || editUserForm.grade === "4ème année" || editUserForm.grade === "4ème Année" || editUserForm.grade === "4ème Année (Bac)" ? "4ème" :
                            editUserForm.grade || ""
                          } 
                          onChange={e => setEditUserForm({ ...editUserForm, grade: e.target.value })}
                          className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                        >
                          <option value="1ère">1ère</option>
                          <option value="2ème">2ème</option>
                          <option value="3ème">3ème</option>
                          <option value="4ème">4ème</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block font-bold text-gray-500 uppercase text-[10px]">Section / Filière</label>
                        <select 
                          value={editUserForm.section || ""} 
                          onChange={e => setEditUserForm({ ...editUserForm, section: e.target.value })}
                          className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                        >
                          {SECTIONS_OPTIONS.map((sec) => (
                            <option key={sec} value={sec}>{sec}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-gray-500 uppercase text-[10px]">Groupe d'étude (A-Z)</label>
                        <select 
                          value={editUserForm.groupe_etude || editUserForm.studyGroup || ""} 
                          onChange={e => setEditUserForm({ ...editUserForm, groupe_etude: e.target.value, studyGroup: e.target.value })}
                          className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36] font-bold text-[#0F1E36]"
                        >
                          <option value="">Non assigné</option>
                          {STUDY_GROUPS.map(letter => (
                            <option key={letter} value={letter}>Groupe {letter}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block font-bold text-gray-500 uppercase text-[10px]">Téléphone</label>
                        <input 
                          type="text" 
                          value={editUserForm.phone || ""} 
                          onChange={e => setEditUserForm({ ...editUserForm, phone: e.target.value })}
                          className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block font-bold text-gray-500 uppercase text-[10px]">Type d'abonnement</label>
                        <select 
                          value={editUserForm.accountType || "freemium"} 
                          onChange={e => setEditUserForm({ ...editUserForm, accountType: e.target.value as any })}
                          className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                        >
                          <option value="freemium">Freemium (Gratuit)</option>
                          <option value="premium">Premium (Abonné)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block font-bold text-gray-500 uppercase text-[10px]">Ville / Région</label>
                        <input 
                          type="text" 
                          value={editUserForm.city || ""} 
                          onChange={e => setEditUserForm({ ...editUserForm, city: e.target.value })}
                          className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block font-bold text-gray-500 uppercase text-[10px]">Lycée d'origine</label>
                        <input 
                          type="text" 
                          value={editUserForm.highSchool || ""} 
                          onChange={e => setEditUserForm({ ...editUserForm, highSchool: e.target.value })}
                          className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="grid grid-cols-2 gap-3 pt-1 border-t border-gray-100">
                  <div className="space-y-1">
                    <label className="block font-bold text-gray-500 uppercase text-[10px]">Statut du Compte</label>
                    <select 
                      value={editUserForm.status || "pending"} 
                      onChange={e => setEditUserForm({ ...editUserForm, status: e.target.value as any })}
                      className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                    >
                      <option value="pending">En Attente (Hold)</option>
                      <option value="active">Actif (Validé)</option>
                      <option value="disabled">Bloqué / Suspendu</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-gray-500 uppercase text-[10px]">Vérifié par Admin/Agent</label>
                    <select 
                      value={editUserForm.verified ? "true" : "false"} 
                      onChange={e => setEditUserForm({ ...editUserForm, verified: e.target.value === "true" })}
                      className="w-full p-2 border border-gray-200 rounded-lg outline-hidden focus:border-[#0F1E36]"
                    >
                      <option value="false">Non Vérifié ❌</option>
                      <option value="true">Vérifié et Approuvé de Suite ✅</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 shrink-0 mt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-bold cursor-pointer transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg font-bold cursor-pointer transition-colors shadow-xs"
                >
                  Sauvegarder et appliquer toutes les modifications
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE DE CONFIRMATION DE SUPPRESSION D'ÉLÈVE */}
      <DeleteConfirmModal
        isOpen={!!studentToDelete}
        studentName={studentToDelete?.fullName || ""}
        isDeleting={isDeletingStudent}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeletingStudent) {
            setStudentToDelete(null);
          }
        }}
      />

    </div>
  );
}

