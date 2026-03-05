import { redirect } from "next/navigation";
import { NotificationType, TaskPriority, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";
import { getSessionUser } from "@/lib/auth";
import {
  getMilestonesForProject,
  getSprintsForProject,
  getUsersForProject,
  normalizeParam,
  resolveProjectId,
} from "@/lib/data";
import { getRoleForProject, hasRole, requireProjectRole } from "@/lib/rbac";
import { createNotification, emitProjectEvent } from "@/lib/notifications";

const priorities = [
  { label: "P0", value: TaskPriority.P0 },
  { label: "P1", value: TaskPriority.P1 },
  { label: "P2", value: TaskPriority.P2 },
  { label: "P3", value: TaskPriority.P3 },
];

const statuses = [
  { label: "Backlog", value: TaskStatus.BACKLOG },
  { label: "Todo", value: TaskStatus.TODO },
  { label: "In Progress", value: TaskStatus.IN_PROGRESS },
  { label: "Review", value: TaskStatus.REVIEW },
  { label: "Done", value: TaskStatus.DONE },
  { label: "Blocked", value: TaskStatus.BLOCKED },
];

export default async function NewTaskPage({
  params,
}: {
  params: Promise<{ projectId: string; teamSlug: string }>;
}) {
  const { projectId, teamSlug } = await params;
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
  const canEdit = hasRole(role, "MEMBER");
  const users = await getUsersForProject(safeProjectId);
  const sprints = await getSprintsForProject(safeProjectId);
  const milestones = await getMilestonesForProject(safeProjectId);

  async function createTask(formData: FormData) {
    "use server";

    const auth = await requireProjectRole(resolvedProjectId, "MEMBER");
    if (!auth.ok) return;

    const title = String(formData.get("title") ?? "").trim();
    if (!title) return;

    const description = String(formData.get("description") ?? "").trim();
    const priority = String(formData.get("priority") ?? TaskPriority.P2);
    const status = String(formData.get("status") ?? TaskStatus.BACKLOG);
    const due = String(formData.get("dueDate") ?? "");
    const assigneeId = String(formData.get("assigneeId") ?? "");
    const sprintId = String(formData.get("sprintId") ?? "");
    const milestoneId = String(formData.get("milestoneId") ?? "");
    const resolved = await resolveProjectId(safeProjectId);
    if (!resolved) return;

    const actorName = auth.user?.name ?? "Teammate";
    const actorRole = auth.role ?? "MEMBER";

    const created = await prisma.task.create({
      data: {
        projectId: resolved,
        title,
        description: description || null,
        priority: priority as TaskPriority,
        status: status as TaskStatus,
        dueDate: due ? new Date(due) : null,
        assigneeId: assigneeId || null,
        sprintId: sprintId || null,
        milestoneId: milestoneId || null,
      },
    });
    await logActivity({
      projectId: resolved,
      action: "task.created",
      entityId: created.id,
      after: { title, priority, status, dueDate: due || null, assigneeId },
    });

    if (assigneeId && assigneeId !== auth.user?.id) {
      await createNotification({
        userId: assigneeId,
        type: NotificationType.ASSIGNED,
        payload: {
          projectId: resolved,
          taskId: created.id,
          title: created.title,
          actorName,
          actorRole,
        },
      });
    }

    emitProjectEvent(resolved, "task.created", {
      id: created.id,
      title: created.title,
      status: created.status,
    });

    redirect(`/team/${safeTeamSlug}/project/${safeProjectId}/list`);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="panel p-6">
        <div className="space-y-2">
          <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
            New task
          </div>
          <h1 className="accent-title text-2xl font-semibold">
            Capture the next piece of work
          </h1>
          <p className="text-sm text-muted">
            This form uses a server action and writes directly to Postgres.
          </p>
        </div>
        {!canEdit ? (
          <div className="panel-soft mt-6 px-4 py-3 text-sm text-muted">
            View only role. You cannot create tasks in this project.
          </div>
        ) : (
          <form action={createTask} className="mt-6 space-y-5 text-sm">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Title
            </label>
            <input
              name="title"
              required
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
              placeholder="Add a short, actionable title"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Description
            </label>
            <textarea
              name="description"
              className="min-h-[120px] w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
              placeholder="Context, links, or acceptance criteria"
            />
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">
                Assignee
              </label>
              <select
                name="assigneeId"
                className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.08)] px-4 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                defaultValue=""
              >
                <option value="">Unassigned</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">
                Sprint
              </label>
              <select
                name="sprintId"
                className="select-dark w-full rounded-xl border border-border px-4 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                defaultValue=""
              >
                <option value="">No sprint</option>
                {sprints.map((sprint) => (
                  <option key={sprint.id} value={sprint.id}>
                    {sprint.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">
                Priority
              </label>
              <select
                name="priority"
                className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                defaultValue={TaskPriority.P2}
              >
                {priorities.map((priority) => (
                  <option key={priority.value} value={priority.value}>
                    {priority.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">
                Milestone
              </label>
              <select
                name="milestoneId"
                className="select-dark w-full rounded-xl border border-border px-4 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                defaultValue=""
              >
                <option value="">No milestone</option>
                {milestones.map((milestone) => (
                  <option key={milestone.id} value={milestone.id}>
                    {milestone.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">
                Status
              </label>
              <select
                name="status"
                className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                defaultValue={TaskStatus.BACKLOG}
              >
                {statuses.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wide text-muted">
                Due date
              </label>
              <input
                type="date"
                name="dueDate"
                className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none focus:border-accent-2"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-full bg-accent px-5 py-2 text-sm font-semibold text-black hover:bg-accent-2"
          >
            Create task
          </button>
        </form>
        )}
      </div>
    </div>
  );
}

