"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { NotificationType } from "@prisma/client";

type NotificationItem = {
  id: string;
  type: NotificationType;
  readAt: string | null;
  createdAt: string;
  payload: Record<string, unknown>;
};

type NotificationBellProps = {
  userId: string | null;
  projectId: string;
  teamSlug: string;
  basePath: string;
};

const typeLabels: Record<NotificationType, string> = {
  ASSIGNED: "Assigned to you",
  DUE_SOON: "Due soon",
  OVERDUE: "Overdue",
  MENTION: "Mention",
  STATUS_CHANGE: "Status changed",
  BLOCKED: "Blocked",
  SPRINT_START: "Sprint starts",
  SPRINT_END: "Sprint ends",
};

export function NotificationBell({
  userId,
  projectId,
  teamSlug,
  basePath,
}: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    typeof window === "undefined"
      ? "unsupported"
      : "Notification" in window
        ? Notification.permission
        : "unsupported"
  );
  const containerRef = useRef<HTMLDivElement | null>(null);

  const loadNotifications = async () => {
    const response = await fetch("/api/notifications");
    if (!response.ok) return;
    const data = await response.json();
    setItems(data.notifications ?? []);
    setUnreadCount(data.unreadCount ?? 0);
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    if (!userId || !projectId) return;
    let socket: import("socket.io-client").Socket | null = null;
    let mounted = true;
    const connect = async () => {
      const { io } = await import("socket.io-client");
      socket = io({
        path: "/api/socket",
        query: { userId, projectId },
      });
      socket.on("notification.created", (payload) => {
        if (!mounted) return;
        const next = payload?.notification as NotificationItem | undefined;
        if (!next) return;
        setItems((prev) => [next, ...prev].slice(0, 20));
        setUnreadCount((prev) => prev + 1);
        maybeShowDesktopNotification(next);
      });
    };
    connect();
    return () => {
      mounted = false;
      socket?.disconnect();
    };
  }, [projectId, userId]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (event: MouseEvent) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("click", handleClick);
    return () => window.removeEventListener("click", handleClick);
  }, [open]);

  const requestPermission = async () => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
  };

  const formatDueDate = (value: unknown) => {
    if (typeof value !== "string") return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const maybeShowDesktopNotification = (item: NotificationItem) => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    const payload = item.payload ?? {};
    const title =
      typeof payload.title === "string" ? payload.title : "Untitled task";
    const actorName =
      typeof payload.actorName === "string" ? payload.actorName : "Teammate";
    const actorRole =
      typeof payload.actorRole === "string" ? payload.actorRole : "Member";
    const dueDate = formatDueDate(payload.dueDate);
    let body = "";
    if (item.type === "ASSIGNED") {
      body = `${actorName} (${actorRole}) assigned you the task “${title}”.`;
    } else if (item.type === "DUE_SOON") {
      body = `Task “${title}” is due soon${dueDate ? ` on ${dueDate}` : ""}.`;
    } else if (item.type === "OVERDUE") {
      body = `Task “${title}” is overdue${dueDate ? ` since ${dueDate}` : ""}.`;
    } else if (item.type === "MENTION") {
      body = `${actorName} (${actorRole}) mentioned you on “${title}”.`;
    } else if (item.type === "STATUS_CHANGE") {
      const status = typeof payload.status === "string" ? payload.status : null;
      body = `${actorName} (${actorRole}) changed status of “${title}”${status ? ` to ${status}` : ""}.`;
    } else if (item.type === "BLOCKED") {
      body = `${actorName} (${actorRole}) marked “${title}” as blocked.`;
    } else {
      body = `${typeLabels[item.type] ?? "Notification"}: “${title}”.`;
    }
    new Notification("GameFlow", { body, tag: item.id });
  };

  const markAllRead = async () => {
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((item) => ({ ...item, readAt: item.readAt ?? now }))
    );
    setUnreadCount(0);
  };

  const markRead = async (id: string) => {
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, readAt: item.readAt ?? new Date().toISOString() } : item
      )
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const deleteNotification = async (id: string) => {
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, remove: true }),
    });
    setItems((prev) => prev.filter((item) => item.id !== id));
    setUnreadCount((prev) =>
      items.find((item) => item.id === id && !item.readAt)
        ? Math.max(0, prev - 1)
        : prev
    );
  };

  const goToNotification = (item: NotificationItem) => {
    const payload = item.payload ?? {};
    const taskId = typeof payload.taskId === "string" ? payload.taskId : null;
    const project = typeof payload.projectId === "string" ? payload.projectId : projectId;
    if (taskId && teamSlug && project) {
      router.push(`/team/${teamSlug}/project/${project}/task/${taskId}`);
    } else if (basePath) {
      router.push(`${basePath}/list`);
    }
  };

  const formatMessage = (item: NotificationItem) => {
    const payload = item.payload ?? {};
    const title =
      typeof payload.title === "string" ? payload.title : "Untitled task";
    const actorName =
      typeof payload.actorName === "string" ? payload.actorName : "Teammate";
    const actorRole =
      typeof payload.actorRole === "string" ? payload.actorRole : "Member";
    const dueDate = formatDueDate(payload.dueDate);
    if (item.type === "ASSIGNED") {
      return `${actorName} (${actorRole}) assigned you “${title}”.`;
    }
    if (item.type === "DUE_SOON") {
      return `Due soon: “${title}”${dueDate ? ` on ${dueDate}` : ""}.`;
    }
    if (item.type === "OVERDUE") {
      return `Overdue: “${title}”${dueDate ? ` since ${dueDate}` : ""}.`;
    }
    if (item.type === "MENTION") {
      return `${actorName} (${actorRole}) mentioned you on “${title}”.`;
    }
    if (item.type === "BLOCKED") {
      return `${actorName} (${actorRole}) blocked “${title}”.`;
    }
    if (item.type === "STATUS_CHANGE") {
      const status = typeof payload.status === "string" ? payload.status : null;
      return `${actorName} (${actorRole}) changed status of “${title}”${status ? ` to ${status}` : ""}.`;
    }
    return typeLabels[item.type] ?? "Notification";
  };

  return (
    <div className="relative z-40" ref={containerRef}>
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications();
        }}
        className="relative rounded-full border border-border px-3 py-2 text-sm text-foreground hover:border-accent-2 hover:text-accent-2"
        aria-label="Notifications"
      >
        Bell
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 rounded-full bg-accent px-1.5 text-[10px] font-semibold text-black">
            {unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-3 w-80 rounded-2xl border border-border bg-panel/95 p-3 text-xs text-muted shadow-[0_20px_50px_-30px_rgba(0,0,0,0.7)] z-50">
          <div className="flex items-center justify-between">
            <div className="text-[10px] uppercase tracking-[0.3em] text-muted">
              Notifications
            </div>
            <button
              type="button"
              onClick={markAllRead}
              className="rounded-full border border-border px-2 py-1 text-[10px] text-foreground hover:border-accent-2 hover:text-accent-2"
            >
              Mark all read
            </button>
          </div>
          {permission === "default" && (
            <button
              type="button"
              onClick={requestPermission}
              className="mt-2 w-full rounded-full border border-border px-3 py-2 text-[10px] text-foreground hover:border-accent-2 hover:text-accent-2"
            >
              Enable desktop notifications
            </button>
          )}
          {permission === "denied" && (
            <div className="mt-2 text-[10px] text-muted">
              Desktop notifications are blocked in your browser.
            </div>
          )}
          <div className="mt-3 space-y-2">
            {items.length === 0 && (
              <div className="panel-soft px-3 py-2 text-xs text-muted">
                No notifications yet.
              </div>
            )}
            {items.map((item) => (
              <div
                key={item.id}
                className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                  item.readAt
                    ? "border-border text-muted"
                    : "border-accent-2 text-foreground"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    markRead(item.id);
                    goToNotification(item);
                  }}
                  className="flex-1 text-left"
                >
                  <div className="font-medium">{formatMessage(item)}</div>
                  <div className="mt-1 text-[10px] text-muted">
                    {new Date(item.createdAt).toLocaleString("en-US")}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => deleteNotification(item.id)}
                  className="rounded-full border border-border px-2 py-1 text-[10px] text-muted hover:border-rose-300 hover:text-rose-200"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
