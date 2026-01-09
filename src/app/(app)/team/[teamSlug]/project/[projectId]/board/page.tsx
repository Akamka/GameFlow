import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import {
  getTasksForProject,
  getUsersForProject,
  normalizeParam,
  resolveProjectId,
} from "@/lib/data";
import { getRoleForProject, hasRole } from "@/lib/rbac";
import { TaskFilters } from "@/components/filters/TaskFilters";
import { BoardView } from "@/components/board/BoardView";

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string; teamSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId, teamSlug } = await params;
  const filters = await searchParams;
  const safeProjectId = normalizeParam(projectId, "");
  const safeTeamSlug = normalizeParam(teamSlug, "");
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    redirect("/login");
  }
  if (!safeProjectId || !safeTeamSlug) {
    redirect("/select");
  }
  const resolvedProjectId = await resolveProjectId(safeProjectId);
  if (!resolvedProjectId) {
    return null;
  }
  const role = await getRoleForProject(sessionUser.id, resolvedProjectId);
  if (!role) {
    return (
      <div className="panel p-6 text-sm text-muted">
        You do not have access to this project.
      </div>
    );
  }
  const canEdit = hasRole(role, "MEMBER");
  const tasks = await getTasksForProject(safeProjectId);
  const users = await getUsersForProject(safeProjectId);
  const currentUser = sessionUser;
  const assigneeFilter = Array.isArray(filters.assignee)
    ? filters.assignee[0]
    : filters.assignee;
  const priorityFilter = Array.isArray(filters.priority)
    ? filters.priority[0]
    : filters.priority;
  const statusFilter = Array.isArray(filters.status)
    ? filters.status[0]
    : filters.status;

  const initials = (name?: string | null) => {
    if (!name) return "--";
    const parts = name.trim().split(/\s+/);
    const first = parts[0]?.[0] ?? "";
    const second = parts[1]?.[0] ?? "";
    return (first + second).toUpperCase();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="accent-title text-xl font-semibold">Kanban board</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="mono text-xs uppercase tracking-[0.3em] text-muted">
          Quick views
        </span>
        {currentUser ? (
          <Link
            className="chip hover:border-accent-3"
            href={`/team/${safeTeamSlug}/project/${safeProjectId}/board?assignee=${currentUser.id}`}
          >
            My tasks
          </Link>
        ) : null}
        <Link
          className="chip hover:border-accent-3"
          href={`/team/${safeTeamSlug}/project/${safeProjectId}/board?priority=P0`}
        >
          P0 focus
        </Link>
      </div>
      <TaskFilters
        actionUrl={`/team/${safeTeamSlug}/project/${safeProjectId}/board`}
        status={statusFilter}
        priority={priorityFilter}
        assignee={assigneeFilter}
        showStatus
        showPriority
        showAssignee
        assignees={users.map((user) => ({ value: user.id, label: user.name }))}
      />
      <BoardView
        tasks={tasks.map((task) => ({
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          assigneeId: task.assigneeId,
          assigneeName: task.assignee?.name ?? null,
        }))}
        teamSlug={safeTeamSlug}
        projectId={safeProjectId}
        statusFilter={statusFilter}
        priorityFilter={priorityFilter}
        assigneeFilter={assigneeFilter}
        canEdit={canEdit}
      />
    </div>
  );
}

