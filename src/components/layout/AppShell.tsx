"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";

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
  { label: "Settings", slug: "settings" },
];

export function AppShell({ children }: AppShellProps) {
  const params = useParams<{
    teamSlug?: string;
    projectId?: string;
  }>();
  const pathname = usePathname();

  const normalize = (value: string | undefined, fallback: string) => {
    if (!value || value === "undefined" || value === "null") {
      return fallback;
    }
    return value;
  };

  const teamSlug = normalize(params.teamSlug, "demo");
  const projectId = normalize(params.projectId, "demo");
  const basePath = `/team/${teamSlug}/project/${projectId}`;

  return (
    <div className="min-h-screen text-foreground">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 flex-col gap-6 border-r border-border bg-panel/90 p-6 lg:flex">
          <div className="space-y-2">
            <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
              Workspace
            </div>
            <div className="accent-title text-lg font-semibold">Studio Quest</div>
            <div className="text-xs text-muted">{teamSlug}</div>
          </div>
          <nav className="flex flex-1 flex-col gap-2 text-sm">
            {navItems.map((item) => {
              const isActive = pathname?.includes(`/${item.slug}`);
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
            Demo mode: auth stubbed, data static.
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-panel/90 px-6 py-4">
            <div>
              <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
                Project
              </div>
              <div className="accent-title text-lg font-semibold">Skyline Drift</div>
            </div>
            <div className="flex flex-1 items-center gap-3 sm:flex-none">
              <div className="relative flex-1 sm:w-64">
                <input
                  className="w-full rounded-full border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
                  placeholder="Search tasks, epics, people"
                />
              </div>
              <Link
                href={`${basePath}/tasks/new`}
                className="rounded-full bg-accent px-4 py-2 text-sm text-black hover:bg-accent-2"
              >
                Create task
              </Link>
            </div>
          </header>
          <main className="flex-1 overflow-auto px-6 py-6">{children}</main>
        </div>
      </div>
    </div>
  );
}

