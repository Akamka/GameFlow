import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { NotificationType, TaskPriority, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";
import { getSessionUser } from "@/lib/auth";
import {
  getTasksForProject,
  getUsersForProject,
  normalizeParam,
  resolveProjectId,
} from "@/lib/data";
import { getRoleForProject, hasRole, requireProjectRole } from "@/lib/rbac";
import { TaskFilters } from "@/components/filters/TaskFilters";
import { createNotification, emitProjectEvent } from "@/lib/notifications";

const columns = [
  "Title",
  "Epic",
  "Assignee",
  "Status",
  "Priority",
  "Due",
  "Progress",
  "Updated",
];

function formatDate(date: Date | null) {
  if (!date) return "--";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default async function ListPage({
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
  const statusFilter = Array.isArray(filters.status)
    ? filters.status[0]
    : filters.status;
  const priorityFilter = Array.isArray(filters.priority)
    ? filters.priority[0]
    : filters.priority;
  const assigneeFilter = Array.isArray(filters.assignee)
    ? filters.assignee[0]
    : filters.assignee;
  const dueFilter = Array.isArray(filters.due) ? filters.due[0] : filters.due;
  const query = Array.isArray(filters.q) ? filters.q[0] : filters.q;
  const queryText = query?.toString().trim().toLowerCase() ?? "";
  const now = new Date();

  const visibleTasks = tasks.filter((task) => {
    if (queryText && !task.title.toLowerCase().includes(queryText)) {
      return false;
    }
    if (statusFilter && statusFilter !== "ALL" && task.status !== statusFilter) {
      return false;
    }
    if (
      priorityFilter &&
      priorityFilter !== "ALL" &&
      task.priority !== priorityFilter
    ) {
      return false;
    }
    if (
      assigneeFilter &&
      assigneeFilter !== "ALL" &&
      task.assigneeId !== assigneeFilter
    ) {
      return false;
    }
    if (dueFilter && dueFilter !== "ALL") {
      if (dueFilter === "none") {
        return !task.dueDate;
      }
      if (!task.dueDate) {
        return false;
      }
      const diffDays =
        (task.dueDate.getTime() - now.getTime()) / 86400000;
      if (dueFilter === "overdue" && diffDays >= 0) {
        return false;
      }
      if (dueFilter === "3d" && (diffDays < 0 || diffDays > 3)) {
        return false;
      }
    }
    return true;
  });

  async function updateTaskInline(formData: FormData) {
    "use server";

    const auth = await requireProjectRole(resolvedProjectId, "MEMBER");
    if (!auth.ok) return;
    const actorName = auth.user?.name ?? "Teammate";
    const actorRole = auth.role ?? "MEMBER";

    const taskId = String(formData.get("taskId") ?? "");
    if (!taskId) return;

    const status = String(formData.get("status") ?? "");
    const priority = String(formData.get("priority") ?? "");
    const dueDate = String(formData.get("dueDate") ?? "");
    const assigneeId = String(formData.get("assigneeId") ?? "");

    const taskBefore = await prisma.task.findUnique({ where: { id: taskId } });
    if (!taskBefore) return;

    const updated = await prisma.task.update({
      where: { id: taskId },
      data: {
        status: status ? (status as TaskStatus) : undefined,
        priority: priority ? (priority as TaskPriority) : undefined,
        dueDate: dueDate ? new Date(dueDate) : null,
        assigneeId: assigneeId || null,
      },
    });
    if (taskBefore.assigneeId !== updated.assigneeId && updated.assigneeId) {
      await createNotification({
        userId: updated.assigneeId,
        type: NotificationType.ASSIGNED,
        payload: {
          projectId: taskBefore.projectId,
          taskId: taskBefore.id,
          title: taskBefore.title,
          actorName,
          actorRole,
        },
      });
    }
    if (taskBefore.status !== updated.status && updated.assigneeId) {
      await createNotification({
        userId: updated.assigneeId,
        type: NotificationType.STATUS_CHANGE,
        payload: {
          projectId: taskBefore.projectId,
          taskId: taskBefore.id,
          title: taskBefore.title,
          status: updated.status,
          actorName,
          actorRole,
        },
      });
    }
    if (
      taskBefore.status !== updated.status &&
      updated.status === "BLOCKED" &&
      updated.assigneeId
    ) {
      await createNotification({
        userId: updated.assigneeId,
        type: NotificationType.BLOCKED,
        payload: {
          projectId: taskBefore.projectId,
          taskId: taskBefore.id,
          title: taskBefore.title,
          actorName,
          actorRole,
        },
      });
    }
    await logActivity({
      projectId: taskBefore.projectId,
      action: "task.updated",
      entityId: taskId,
      after: { status, priority, dueDate: dueDate || null, assigneeId },
    });

    emitProjectEvent(taskBefore.projectId, "task.updated", {
      id: taskId,
      status: updated.status,
    });

    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/list`);
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/board`);
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/dashboard`);
    redirect(`/team/${safeTeamSlug}/project/${safeProjectId}/list`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="accent-title text-xl font-semibold">Task list</h1>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="chip">View: All tasks</span>
          <span className="chip">Group: None</span>
          <span className="chip">
            {visibleTasks.length} / {tasks.length}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="mono text-xs uppercase tracking-[0.3em] text-muted">
          Quick views
        </span>
        <Link
          className="chip hover:border-accent-3"
          href={`/team/${safeTeamSlug}/project/${safeProjectId}/list?due=3d`}
        >
          Due soon
        </Link>
        <Link
          className="chip hover:border-accent-3"
          href={`/team/${safeTeamSlug}/project/${safeProjectId}/list?due=overdue`}
        >
          Overdue
        </Link>
        <Link
          className="chip hover:border-accent-3"
          href={`/team/${safeTeamSlug}/project/${safeProjectId}/list?priority=P0`}
        >
          P0 focus
        </Link>
        {currentUser ? (
          <Link
            className="chip hover:border-accent-3"
            href={`/team/${safeTeamSlug}/project/${safeProjectId}/list?assignee=${currentUser.id}`}
          >
            My tasks
          </Link>
        ) : null}
      </div>
      <TaskFilters
        actionUrl={`/team/${safeTeamSlug}/project/${safeProjectId}/list`}
        query={queryText}
        status={statusFilter}
        priority={priorityFilter}
        assignee={assigneeFilter}
        due={dueFilter}
        showSearch
        showStatus
        showPriority
        showAssignee
        showDue
        assignees={users.map((user) => ({ value: user.id, label: user.name }))}
      />
      {visibleTasks.length === 0 ? (
        <div className="panel p-8 text-center">
          <div className="accent-title text-lg font-semibold">
            No tasks match the filters
          </div>
          <p className="mt-2 text-sm text-muted">
            Adjust filters or create a new task.
          </p>
          <Link
            className="mt-4 inline-flex items-center justify-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
            href={`/team/${safeTeamSlug}/project/${safeProjectId}/tasks/new`}
          >
            Create task
          </Link>
        </div>
      ) : (
        <div className="panel overflow-auto">
          <table className="min-w-full text-sm">
            <thead className="sticky top-0 z-10 bg-[rgba(245,242,236,0.08)] text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column}
                    className={`px-4 py-3 ${
                      column === "Title"
                        ? "sticky left-0 z-20 bg-[rgba(245,242,236,0.08)]"
                        : ""
                    }`}
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
            {visibleTasks.map((task) => (
                <tr key={task.id} className="hover:bg-[rgba(245,242,236,0.06)]">
                  <td className="sticky left-0 bg-[rgba(21,26,40,0.95)] px-4 py-3 font-medium">
                    <Link
                      href={`/team/${safeTeamSlug}/project/${safeProjectId}/task/${task.id}`}
                      className="hover:text-accent-2"
                    >
                      {task.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {task.epic?.name ?? "--"}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      name="assigneeId"
                      form={`task-${task.id}`}
                      defaultValue={task.assignee?.id ?? ""}
                      disabled={!canEdit}
                      className="select-dark rounded-lg border border-border px-2 py-1 text-xs text-foreground outline-none focus:border-accent-2"
                    >
                      <option value="">Unassigned</option>
                      {users.map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      name="status"
                      form={`task-${task.id}`}
                      defaultValue={task.status}
                      disabled={!canEdit}
                      className="select-dark rounded-lg border border-border px-2 py-1 text-xs text-foreground outline-none focus:border-accent-2"
                    >
                      {Object.values(TaskStatus).map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      name="priority"
                      form={`task-${task.id}`}
                      defaultValue={task.priority}
                      disabled={!canEdit}
                      className="select-dark rounded-lg border border-border px-2 py-1 text-xs text-foreground outline-none focus:border-accent-2"
                    >
                      {Object.values(TaskPriority).map((priority) => (
                        <option key={priority} value={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="date"
                      name="dueDate"
                      form={`task-${task.id}`}
                      defaultValue={task.dueDate?.toISOString().slice(0, 10) ?? ""}
                      disabled={!canEdit}
                      className="rounded-lg border border-border bg-[rgba(245,242,236,0.06)] px-2 py-1 text-xs text-foreground outline-none focus:border-accent-2"
                    />
                  </td>
                  <td className="px-4 py-3">
                    {task.progressMode === "MANUAL"
                      ? `${task.progressManual}%`
                      : "Auto"}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    <form
                      id={`task-${task.id}`}
                      action={updateTaskInline}
                      className="flex items-center gap-2"
                    >
                      <input type="hidden" name="taskId" value={task.id} />
                      <span>{formatDate(task.updatedAt)}</span>
                      {canEdit && (
                        <button
                          type="submit"
                          className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-black hover:bg-accent-2"
                        >
                          Save
                        </button>
                      )}
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

