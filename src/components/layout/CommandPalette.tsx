"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type SearchItem = {
  id: string;
  title: string;
  subtitle?: string | null;
  href: string;
};

type SearchResponse = {
  tasks: Array<{ id: string; title: string; status: string; priority: string; assigneeName: string | null }>;
  epics: Array<{ id: string; title: string }>;
  milestones: Array<{ id: string; title: string }>;
  users: Array<{ id: string; name: string }>;
};

type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  teamSlug: string;
  basePath: string;
  canEdit: boolean;
  canSeeSettings: boolean;
};

const defaultResponse: SearchResponse = {
  tasks: [],
  epics: [],
  milestones: [],
  users: [],
};

export function CommandPalette({
  open,
  onOpenChange,
  projectId,
  teamSlug,
  basePath,
  canEdit,
  canSeeSettings,
}: CommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResponse>(defaultResponse);
  const [isLoading, setIsLoading] = useState(false);

  const navigationItems = useMemo(() => {
    if (!basePath) return [];
    const items: SearchItem[] = [
      { id: "nav-dashboard", title: "Dashboard", href: `${basePath}/dashboard` },
      { id: "nav-board", title: "Board", href: `${basePath}/board` },
      { id: "nav-list", title: "List", href: `${basePath}/list` },
      { id: "nav-timeline", title: "Timeline", href: `${basePath}/timeline` },
      { id: "nav-sprints", title: "Sprints", href: `${basePath}/sprints` },
      { id: "nav-notes", title: "Notes", href: `${basePath}/notes` },
      { id: "nav-gdd", title: "GDD", href: `${basePath}/gdd` },
    ];
    if (canSeeSettings) {
      items.push({ id: "nav-settings", title: "Settings", href: `${basePath}/settings` });
    }
    if (canEdit) {
      items.unshift({
        id: "nav-create-task",
        title: "Create task",
        subtitle: "New task in this project",
        href: `${basePath}/tasks/new`,
      });
    }
    return items;
  }, [basePath, canEdit, canSeeSettings]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults(defaultResponse);
      setIsLoading(false);
      return;
    }
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (!projectId) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(defaultResponse);
      setIsLoading(false);
      return;
    }
    const controller = new AbortController();
    setIsLoading(true);
    const timeout = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/projects/${projectId}/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          setResults(defaultResponse);
          setIsLoading(false);
          return;
        }
        const data = (await response.json()) as SearchResponse;
        setResults(data);
      } catch {
        if (!controller.signal.aborted) {
          setResults(defaultResponse);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 200);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [open, projectId, query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  const taskItems: SearchItem[] = results.tasks.map((task) => ({
    id: `task-${task.id}`,
    title: task.title,
    subtitle: `${task.status} · ${task.priority}${task.assigneeName ? ` · ${task.assigneeName}` : ""}`,
    href: `/team/${teamSlug}/project/${projectId}/task/${task.id}`,
  }));
  const epicItems: SearchItem[] = results.epics.map((epic) => ({
    id: `epic-${epic.id}`,
    title: epic.title,
    subtitle: "Epic",
    href: `${basePath}/board`,
  }));
  const milestoneItems: SearchItem[] = results.milestones.map((milestone) => ({
    id: `milestone-${milestone.id}`,
    title: milestone.title,
    subtitle: "Milestone",
    href: `${basePath}/sprints`,
  }));
  const userItems: SearchItem[] = results.users.map((user) => ({
    id: `user-${user.id}`,
    title: user.name,
    subtitle: "Teammate",
    href: `${basePath}/list?assignee=${user.id}`,
  }));

  const hasQuery = query.trim().length > 0;
  const hasResults =
    taskItems.length || epicItems.length || milestoneItems.length || userItems.length;

  const handleNavigate = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 py-16"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-border bg-panel/95 shadow-[0_30px_80px_-50px_rgba(0,0,0,0.9)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="border-b border-border px-4 py-3">
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search tasks, epics, milestones, people"
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
          />
          <div className="mt-1 text-[10px] uppercase tracking-[0.3em] text-muted">
            Cmd/Ctrl + K to open
          </div>
        </div>
        <div className="max-h-[60vh] overflow-auto p-4 text-sm text-muted">
          {!hasQuery && (
            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-[0.3em] text-muted">
                Navigation
              </div>
              <div className="grid gap-2">
                {navigationItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.href)}
                    className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-left text-foreground hover:border-accent-2 hover:text-accent-2"
                  >
                    <span>{item.title}</span>
                    {item.subtitle && (
                      <span className="text-xs text-muted">{item.subtitle}</span>
                    )}
                  </button>
                ))}
                {!navigationItems.length && (
                  <div className="panel-soft px-3 py-2 text-xs text-muted">
                    Select a project to see navigation.
                  </div>
                )}
              </div>
            </div>
          )}

          {hasQuery && (
            <div className="space-y-4">
              {!projectId && (
                <div className="panel-soft px-3 py-2 text-xs text-muted">
                  Select a project to search.
                </div>
              )}
              {projectId && isLoading && (
                <div className="panel-soft px-3 py-2 text-xs text-muted">
                  Searching...
                </div>
              )}
              {projectId && !isLoading && !hasResults && (
                <div className="panel-soft px-3 py-2 text-xs text-muted">
                  No results for "{query}".
                </div>
              )}
              {taskItems.length > 0 && (
                <ResultSection
                  title="Tasks"
                  items={taskItems}
                  onSelect={handleNavigate}
                />
              )}
              {epicItems.length > 0 && (
                <ResultSection
                  title="Epics"
                  items={epicItems}
                  onSelect={handleNavigate}
                />
              )}
              {milestoneItems.length > 0 && (
                <ResultSection
                  title="Milestones"
                  items={milestoneItems}
                  onSelect={handleNavigate}
                />
              )}
              {userItems.length > 0 && (
                <ResultSection
                  title="People"
                  items={userItems}
                  onSelect={handleNavigate}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ResultSection({
  title,
  items,
  onSelect,
}: {
  title: string;
  items: SearchItem[];
  onSelect: (href: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="text-[10px] uppercase tracking-[0.3em] text-muted">
        {title}
      </div>
      <div className="grid gap-2">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.href)}
            className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-left text-foreground hover:border-accent-2 hover:text-accent-2"
          >
            <span>{item.title}</span>
            {item.subtitle && (
              <span className="text-xs text-muted">{item.subtitle}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
