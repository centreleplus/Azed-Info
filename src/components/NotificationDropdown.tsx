import React from "react";
import NotificationsDropdown, {
  NotificationCenter,
  NotificationCenterVariant,
  StudentNotification
} from "./NotificationsDropdown";
import { useNotifications } from "../context/NotificationContext";

export { NotificationCenter };
export type { StudentNotification, NotificationCenterVariant };

interface NotificationDropdownProps {
  isOpen?: boolean;
  onClose?: () => void;
  variant?: NotificationCenterVariant;
  notifications?: StudentNotification[];
  loading?: boolean;
  error?: string | null;
  onRefresh?: () => void | Promise<void>;
  onMarkAsRead?: (id: string) => void;
  onMarkAllAsRead?: () => void;
  onDeleteOne?: (id: string) => void;
  onClearAll?: () => void;
  onNavigate?: (path: string) => void;
}

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({
  isOpen = true,
  onClose = () => {},
  variant = "student" as NotificationCenterVariant,
  notifications,
  loading,
  error,
  onRefresh,
  onMarkAsRead,
  onMarkAllAsRead,
  onDeleteOne,
  onClearAll,
  onNavigate
}) => {
  const ctx = useNotifications();

  return (
    <NotificationsDropdown
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      notifications={notifications ?? ctx.notifications}
      loading={loading ?? ctx.loading}
      error={error}
      onRefresh={onRefresh ?? ctx.refreshNotifications}
      onMarkAsRead={onMarkAsRead ?? ctx.markAsRead}
      onMarkAllAsRead={onMarkAllAsRead ?? ctx.markAllAsRead}
      onDeleteOne={onDeleteOne ?? ctx.deleteNotification}
      onClearAll={onClearAll ?? ctx.clearAll}
      onNavigate={onNavigate}
    />
  );
};

export default NotificationDropdown;
