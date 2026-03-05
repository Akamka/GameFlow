import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { NotificationType, ProgressMode, TaskPriority, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";
import { getSessionUser } from "@/lib/auth";
import { getRoleForProject, hasRole, requireProjectRole } from "@/lib/rbac";
import { createNotification, emitProjectEvent } from "@/lib/notifications";
import {
  getCommentsForTask,
  getMilestonesForProject,
  getSprintsForProject,
  getTaskById,
  getUsersForProject,
  normalizeParam,
} from "@/lib/data";

function formatDate(date: Date | null) {
  if (!date) return "--";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default async function TaskDetailsPage({
  params,
}: {
  params: Promise<{ taskId: string; projectId: string; teamSlug: string }>;
}) {
  const { taskId, projectId, teamSlug } = await params;
  const safeProjectId = normalizeParam(projectId, "");
  const safeTeamSlug = normalizeParam(teamSlug, "");
  if (!safeProjectId || !safeTeamSlug) {
    return notFound();
  }
  const task = await getTaskById(taskId);
  if (!task) {
    return notFound();
  }
  const taskData: NonNullable<typeof task> = task;
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return notFound();
  }
  const role = await getRoleForProject(sessionUser.id, taskData.projectId);
  if (!hasRole(role, "VIEWER")) {
    return (
      <div className="panel p-6 text-sm text-muted">
        You do not have access to this task.
      </div>
    );
  }
  const canEdit = hasRole(role, "MEMBER");
  const users = await getUsersForProject(safeProjectId);
  const sprints = await getSprintsForProject(safeProjectId);
  const milestones = await getMilestonesForProject(safeProjectId);
  const comments = await getCommentsForTask(taskId);

  const progressPercent =
    taskData.progressMode === "MANUAL"
      ? taskData.progressManual
      : taskData.subtasks.length
      ? Math.round(
          (taskData.subtasks.filter((s) => s.done).length / taskData.subtasks.length) *
            100
        )
      : 0;

  async function updateTask(formData: FormData) {
    "use server";

    const auth = await requireProjectRole(taskData.projectId, "MEMBER");
    if (!auth.ok) return;
    const actorName = auth.user?.name ?? "Teammate";
    const actorRole = auth.role ?? "MEMBER";

    const status = String(formData.get("status") ?? taskData.status);
    const priority = String(formData.get("priority") ?? taskData.priority);
    const dueDate = String(formData.get("dueDate") ?? "");
    const progressMode = String(
      formData.get("progressMode") ?? taskData.progressMode
    );
    const progressManual = Number(formData.get("progressManual") ?? 0);
    const assigneeId = String(formData.get("assigneeId") ?? "");
    const sprintId = String(formData.get("sprintId") ?? "");
    const milestoneId = String(formData.get("milestoneId") ?? "");

    const updated = await prisma.task.update({
      where: { id: taskData.id },
      data: {
        status: status as TaskStatus,
        priority: priority as TaskPriority,
        dueDate: dueDate ? new Date(dueDate) : null,
        progressMode: progressMode as ProgressMode,
        progressManual:
          progressMode === ProgressMode.MANUAL ? progressManual : 0,
        assigneeId: assigneeId || null,
        sprintId: sprintId || null,
        milestoneId: milestoneId || null,
      },
    });
    if (taskData.assigneeId !== updated.assigneeId && updated.assigneeId) {
      await createNotification({
        userId: updated.assigneeId,
        type: NotificationType.ASSIGNED,
        payload: {
          projectId: taskData.projectId,
          taskId: taskData.id,
          title: taskData.title,
          actorName,
          actorRole,
        },
      });
    }
    if (taskData.status !== updated.status && updated.assigneeId) {
      await createNotification({
        userId: updated.assigneeId,
        type: NotificationType.STATUS_CHANGE,
        payload: {
          projectId: taskData.projectId,
          taskId: taskData.id,
          title: taskData.title,
          status: updated.status,
          actorName,
          actorRole,
        },
      });
    }
    if (
      taskData.status !== updated.status &&
      updated.status === "BLOCKED" &&
      updated.assigneeId
    ) {
      await createNotification({
        userId: updated.assigneeId,
        type: NotificationType.BLOCKED,
        payload: {
          projectId: taskData.projectId,
          taskId: taskData.id,
          title: taskData.title,
          actorName,
          actorRole,
        },
      });
    }
    await logActivity({
      projectId: taskData.projectId,
      action: "task.updated",
      entityId: taskData.id,
      after: {
        status,
        priority,
        dueDate: dueDate || null,
        progressMode,
        progressManual,
        assigneeId,
        sprintId,
        milestoneId,
      },
    });

    revalidatePath(
      `/team/${safeTeamSlug}/project/${safeProjectId}/task/${taskId}`
    );
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/list`);
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/board`);

    emitProjectEvent(taskData.projectId, "task.updated", {
      id: taskData.id,
      status: updated.status,
    });
  }

  async function addSubtask(formData: FormData) {
    "use server";

    const auth = await requireProjectRole(taskData.projectId, "MEMBER");
    if (!auth.ok) return;
    const actorName = auth.user?.name ?? "Teammate";
    const actorRole = auth.role ?? "MEMBER";

    const title = String(formData.get("title") ?? "").trim();
    if (!title) return;

    await prisma.subtask.create({
      data: {
        taskId: taskData.id,
        title,
      },
    });
    await logActivity({
      projectId: taskData.projectId,
      action: "subtask.added",
      entityId: taskData.id,
      after: { title },
    });

    revalidatePath(
      `/team/${safeTeamSlug}/project/${safeProjectId}/task/${taskId}`
    );
  }

  async function toggleSubtask(formData: FormData) {
    "use server";

    const auth = await requireProjectRole(taskData.projectId, "MEMBER");
    if (!auth.ok) return;

    const subtaskId = String(formData.get("subtaskId") ?? "");
    const done = formData.get("done") === "true";

    if (!subtaskId) return;

    await prisma.subtask.update({
      where: { id: subtaskId },
      data: { done },
    });
    await logActivity({
      projectId: taskData.projectId,
      action: "subtask.toggled",
      entityId: taskData.id,
      after: { subtaskId, done },
    });

    revalidatePath(
      `/team/${safeTeamSlug}/project/${safeProjectId}/task/${taskId}`
    );
  }

  async function addComment(formData: FormData) {
    "use server";

    const auth = await requireProjectRole(taskData.projectId, "MEMBER");
    if (!auth.ok) return;

    const body = String(formData.get("body") ?? "").trim();
    if (!body) return;

    const author = await getSessionUser();
    if (!author) return;

    await prisma.comment.create({
      data: {
        entityType: "TASK",
        entityId: taskData.id,
        authorId: author.id,
        body,
        mentionUserIds: [],
      },
    });
    await logActivity({
      projectId: taskData.projectId,
      action: "comment.added",
      entityId: taskData.id,
      after: { body },
    });

    if (taskData.assigneeId && taskData.assigneeId !== author.id) {
      await createNotification({
        userId: taskData.assigneeId,
        type: NotificationType.MENTION,
        payload: {
          projectId: taskData.projectId,
          taskId: taskData.id,
          title: taskData.title,
          note: "New comment",
          actorName,
          actorRole,
        },
      });
    }

    emitProjectEvent(taskData.projectId, "comment.created", {
      taskId: taskData.id,
      authorId: author.id,
    });

    revalidatePath(
      `/team/${safeTeamSlug}/project/${safeProjectId}/task/${taskId}`
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr),320px]">
      <section className="panel space-y-6 p-6">
        <div className="space-y-2">
          <div className="mono text-xs uppercase tracking-wide text-muted">
            Task
          </div>
          <h1 className="accent-title text-2xl font-semibold">{taskData.title}</h1>
          <p className="text-sm text-muted">
            {taskData.description || "No description yet."}
          </p>
        </div>
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">Subtasks</h2>
          <div className="space-y-2 text-sm text-muted">
            {taskData.subtasks.length === 0 ? (
              <div className="panel-soft px-3 py-2">No subtasks yet.</div>
            ) : (
              taskData.subtasks.map((subtask) => (
                <form
                  key={subtask.id}
                  action={toggleSubtask}
                  className="panel-soft flex items-center justify-between px-3 py-2"
                >
                  <span>{subtask.title}</span>
                  <input type="hidden" name="subtaskId" value={subtask.id} />
                  <input
                    type="hidden"
                    name="done"
                    value={subtask.done ? "false" : "true"}
                  />
                  {canEdit ? (
                    <button
                      type="submit"
                      className={`rounded-full px-2 py-1 text-xs ${
                        subtask.done
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-[rgba(245,242,236,0.08)] text-muted"
                      }`}
                    >
                      {subtask.done ? "Done" : "Todo"}
                    </button>
                  ) : (
                    <span className="text-xs text-muted">
                      {subtask.done ? "Done" : "Todo"}
                    </span>
                  )}
                </form>
              ))
            )}
          </div>
          {canEdit && (
            <form
              action={addSubtask}
              className="panel-soft mt-3 flex gap-2 px-3 py-2"
            >
              <input
                name="title"
                className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
                placeholder="Add subtask"
              />
              <button
                type="submit"
                className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-black hover:bg-accent-2"
              >
                Add
              </button>
            </form>
          )}
        </div>
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">Comments</h2>
          <div className="space-y-2 text-sm text-muted">
            {comments.length === 0 ? (
              <div className="panel-soft px-3 py-2">No comments yet.</div>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="panel-soft px-3 py-2">
                  <div className="text-xs text-muted">
                    {comment.author.name} - {formatDate(comment.createdAt)}
                  </div>
                  <div className="mt-1 text-sm text-foreground">
                    {comment.body}
                  </div>
                </div>
              ))
            )}
          </div>
          {canEdit && (
            <form
              action={addComment}
              className="panel-soft mt-3 space-y-2 px-3 py-2"
            >
              <textarea
                name="body"
                rows={3}
                className="w-full resize-none bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
                placeholder="Write a comment"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-black hover:bg-accent-2"
                >
                  Comment
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      <aside className="space-y-4">
        <div className="panel p-4">
          <h2 className="accent-title text-sm font-semibold">Metadata</h2>
          <div className="mt-3 space-y-2 text-sm text-muted">
            <div>Assignee: {taskData.assignee?.name ?? "Unassigned"}</div>
            <div>Status: {taskData.status}</div>
            <div>Priority: {taskData.priority}</div>
            <div>Due: {formatDate(taskData.dueDate)}</div>
            <div>Epic: {taskData.epic?.name ?? "--"}</div>
            <div>Milestone: {taskData.milestone?.name ?? "--"}</div>
            <div>Sprint: {taskData.sprint?.name ?? "--"}</div>
          </div>
        </div>
        <form action={updateTask} className="panel space-y-4 p-4 text-sm">
          <h2 className="accent-title text-sm font-semibold">Update task</h2>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Assignee
            </label>
            <select
              name="assigneeId"
              defaultValue={taskData.assignee?.id ?? ""}
              disabled={!canEdit}
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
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
              defaultValue={taskData.sprintId ?? ""}
              disabled={!canEdit}
              className="select-dark w-full rounded-xl border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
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
              Milestone
            </label>
            <select
              name="milestoneId"
              defaultValue={taskData.milestoneId ?? ""}
              disabled={!canEdit}
              className="select-dark w-full rounded-xl border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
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
              defaultValue={taskData.status}
              disabled={!canEdit}
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
            >
              {Object.values(TaskStatus).map((status) => (
                <option key={status} value={status}>
                  {status}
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
              defaultValue={taskData.priority}
              disabled={!canEdit}
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
            >
              {Object.values(TaskPriority).map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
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
              defaultValue={taskData.dueDate?.toISOString().slice(0, 10) ?? ""}
              disabled={!canEdit}
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Progress mode
            </label>
            <select
              name="progressMode"
              defaultValue={taskData.progressMode}
              disabled={!canEdit}
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
            >
              {Object.values(ProgressMode).map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Manual progress
            </label>
            <input
              type="number"
              min={0}
              max={100}
              name="progressManual"
              defaultValue={taskData.progressManual}
              disabled={!canEdit}
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
            />
          </div>
          {canEdit && (
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
            >
              Save changes
            </button>
          )}
        </form>
        <div className="panel p-4">
          <h2 className="accent-title text-sm font-semibold">Progress</h2>
          <div className="mt-3 space-y-2">
            <div className="h-2 rounded-full bg-[rgba(245,242,236,0.12)]">
              <div
                className="h-2 rounded-full bg-accent-2"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="text-xs text-muted">
              {taskData.progressMode === "MANUAL"
                ? `Manual - ${progressPercent}%`
                : "Auto - by subtasks"}
            </div>
          </div>
        </div>
        <div className="panel p-4">
          <h2 className="accent-title text-sm font-semibold">Dependencies</h2>
          <div className="mt-2 text-sm text-muted">
            Dependencies UI coming soon.
          </div>
        </div>
      </aside>
    </div>
  );
}


