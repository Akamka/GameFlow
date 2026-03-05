"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { NotificationBell } from "@/components/layout/NotificationBell";

type AppShellProps = {
  children: React.ReactNode;
};

const navItems = [
  { label: "Dashboard", slug: "dashboard" },
  { label: "Board", slug: "board" },
  { label: "List", slug: "list" },
  { label: "Timeline", slug: "timeline" },
  { label: "Sprints", slug: "sprints" },
  { label: "Notes", slug: "notes" },
  { label: "GDD", slug: "gdd" },
  { label: "Settings", slug: "settings" },
];

export function AppShell({ children }: AppShellProps) {
  const params = useParams<{
    teamSlug?: string;
    projectId?: string;
  }>();
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);
  const [teamName, setTeamName] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const socketRef = useRef<import("socket.io-client").Socket | null>(null);
  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  };

  const normalize = (value: string | undefined, fallback: string) => {
    if (!value || value === "undefined" || value === "null") {
      return fallback;
    }
    return value;
  };

  const teamSlug = normalize(params.teamSlug, "");
  const projectId = normalize(params.projectId, "");
  const basePath = teamSlug && projectId
    ? `/team/${teamSlug}/project/${projectId}`
    : "";
  const canEdit = role ? role !== "VIEWER" : false;
  const canSeeSettings = role ? role !== "VIEWER" : false;
  const effectiveRole = projectId ? role : null;
  const effectiveTeamName = projectId ? teamName : null;
  const effectiveProjectName = projectId ? projectName : null;
  const navItemsVisible = useMemo(() => {
    if (role === "VIEWER" || role === null) {
      return navItems.filter((item) => item.slug !== "settings");
    }
    return navItems;
  }, [role]);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    const loadRole = async () => {
      try {
        const response = await fetch(`/api/projects/${projectId}/role`);
        if (!response.ok) {
          if (active) {
            setRole(null);
            setUserId(null);
          }
          return;
        }
        const data = await response.json();
        if (active) {
          setRole(data?.role ?? null);
          setUserId(data?.userId ?? null);
        }
      } catch {
        if (active) {
          setRole(null);
          setUserId(null);
        }
      }
    };
    loadRole();
    return () => {
      active = false;
    };
  }, [projectId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      setPaletteOpen(true);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!projectId || !userId) return;
    let mounted = true;
    const connect = async () => {
      const { io } = await import("socket.io-client");
      const socket = io({
        path: "/api/socket",
        query: { projectId, userId },
      });
      socketRef.current = socket;
      const refresh = () => {
        if (mounted) router.refresh();
      };
      socket.on("task.updated", refresh);
      socket.on("task.created", refresh);
      socket.on("comment.created", refresh);
    };
    connect();
    return () => {
      mounted = false;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [projectId, router, userId]);

  const handleSearchSubmit = () => {
    const trimmed = searchValue.trim();
    if (!trimmed || !basePath) return;
    router.push(`${basePath}/list?q=${encodeURIComponent(trimmed)}`);
  };

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    const loadMeta = async () => {
      try {
        const response = await fetch(`/api/projects/${projectId}/meta`);
        if (!response.ok) {
          if (active) {
            setTeamName(null);
            setProjectName(null);
          }
          return;
        }
        const data = await response.json();
        if (active) {
          setTeamName(data?.data?.teamName ?? null);
          setProjectName(data?.data?.projectName ?? null);
        }
      } catch {
        if (active) {
          setTeamName(null);
          setProjectName(null);
        }
      }
    };
    loadMeta();
    return () => {
      active = false;
    };
  }, [projectId]);

  return (
    <div className="min-h-screen text-foreground">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 flex-col gap-6 border-r border-border bg-panel/90 p-6 lg:flex">
          <div className="space-y-2">
            <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
              Workspace
            </div>
            <div className="accent-title text-lg font-semibold">
              {effectiveTeamName ?? teamSlug ?? "Workspace"}
            </div>
            <div className="text-xs text-muted">
              {teamSlug ? `/${teamSlug}` : "Select a project"}
            </div>
          </div>
          <nav className="flex flex-1 flex-col gap-2 text-sm">
            {navItemsVisible.map((item) => {
              const isActive = pathname?.includes(`/${item.slug}`);
              if (!basePath) {
                return (
                  <div
                    key={item.slug}
                    className="rounded-2xl px-3 py-2 text-muted"
                  >
                    {item.label}
                  </div>
                );
              }
              return (
                <Link
                  key={item.slug}
                  className={`rounded-2xl px-3 py-2 transition ${
                    isActive
                      ? "bg-[rgba(245,242,236,0.12)] text-foreground shadow-[0_10px_24px_-16px_rgba(0,0,0,0.7)]"
                      : "text-muted hover:bg-[rgba(245,242,236,0.08)] hover:text-foreground"
                  }`}
                  href={`${basePath}/${item.slug}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="panel-soft p-4 text-xs ink-soft">
            Access controlled by team roles.
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-panel/90 px-6 py-4">
            <div>
              <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
                Project
              </div>
              <div className="accent-title text-lg font-semibold">
              {effectiveProjectName ?? (projectId ? "Project" : "Select a project")}
              </div>
            </div>
            <div className="flex flex-1 items-center gap-3 sm:flex-none">
              <div className="relative flex-1 sm:w-64">
                <input
                  className="w-full rounded-full border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
                  placeholder="Search tasks, epics, people (Ctrl+K)"
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      handleSearchSubmit();
                    }
                  }}
                />
              </div>
              {effectiveRole === "VIEWER" && (
                <span className="chip">View only</span>
              )}
              <NotificationBell
                userId={userId}
                projectId={projectId}
                teamSlug={teamSlug}
                basePath={basePath}
              />
              <Link
                href="/select"
                className="rounded-full border border-border px-4 py-2 text-sm text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                Switch
              </Link>
              {canEdit && basePath && (
                <Link
                  href={`${basePath}/tasks/new`}
                  className="rounded-full bg-accent px-4 py-2 text-sm text-black hover:bg-accent-2"
                >
                  Create task
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full border border-border px-4 py-2 text-sm text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                Sign out
              </button>
            </div>
          </header>
          <main className="flex-1 overflow-auto px-6 py-6">{children}</main>
        </div>
      </div>
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        projectId={projectId}
        teamSlug={teamSlug}
        basePath={basePath}
        canEdit={canEdit}
        canSeeSettings={canSeeSettings}
      />
    </div>
  );
}

