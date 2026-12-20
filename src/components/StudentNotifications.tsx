import React from "react";
import NotificationsDropdown, {
  NotificationCenter,
  StudentNotification
} from "./NotificationsDropdown";
import { useNotifications } from "../context/NotificationContext";

export { NotificationCenter };
export type { StudentNotification };

interface StudentNotificationsProps {
  isOpen?: boolean;
  onClose?: () => void;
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

export const StudentNotifications: React.FC<StudentNotificationsProps> = ({
  isOpen = true,
  onClose = () => {},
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
      variant="student"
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

export default StudentNotifications;
