import {
  getActivityForProject,
  getTasksForProject,
  normalizeParam,
  resolveProjectId,
} from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { getRoleForProject, hasRole } from "@/lib/rbac";
import { redirect } from "next/navigation";

function formatDate(date: Date | null) {
  if (!date) return "--";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatActivity(action: string, after: unknown) {
  const payload = (after ?? {}) as Record<string, unknown>;
  if (action === "task.created") {
    return `Task created: ${payload.title ?? "Untitled"}`;
  }
  if (action === "task.updated") {
    const status = payload.status ? ` status ${payload.status}` : "";
    const priority = payload.priority ? ` priority ${payload.priority}` : "";
    return `Task updated:${status}${priority}`;
  }
  if (action === "subtask.added") {
    return `Subtask added: ${payload.title ?? "Untitled"}`;
  }
  if (action === "subtask.toggled") {
    return `Subtask toggled: ${payload.done ? "Done" : "Todo"}`;
  }
  if (action === "comment.added") {
    return "Comment added";
  }
  return action;
}

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const safeProjectId = normalizeParam(projectId, "");
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    redirect("/login");
  }
  if (!safeProjectId) {
    redirect("/select");
  }
  const resolvedProjectId = await resolveProjectId(safeProjectId);
  if (!resolvedProjectId) {
    return null;
  }
  const now = new Date();
  const tasks = await getTasksForProject(safeProjectId);
  const activity = await getActivityForProject(safeProjectId);
  const role = await getRoleForProject(sessionUser.id, resolvedProjectId);
  if (!hasRole(role, "VIEWER")) {
    return (
      <div className="panel p-6 text-sm text-muted">
        You do not have access to this project.
      </div>
    );
  }
  const total = tasks.length;
  const done = tasks.filter((task) => task.status === "DONE").length;
  const blocked = tasks.filter((task) => task.status === "BLOCKED").length;
  const inProgress = tasks.filter((task) => task.status === "IN_PROGRESS").length;
  const backlog = tasks.filter((task) => task.status === "BACKLOG").length;
  const progressPercent = total ? Math.round((done / total) * 100) : 0;

  const myTasks = tasks
    .filter((task) => task.assigneeId === sessionUser.id)
    .sort((a, b) => {
      const aTime = a.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const bTime = b.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });

  const myWork = myTasks.slice(0, 4).map((task) => ({
    title: task.title,
    due: formatDate(task.dueDate),
    priority: task.priority,
    status: task.status,
  }));

  const dueSoon = tasks
    .filter((task) => task.dueDate)
    .filter((task) => {
      const days = (task.dueDate!.getTime() - now.getTime()) / 86400000;
      return days >= 0 && days <= 3;
    })
    .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime())
    .slice(0, 4);

  const blockedTasks = tasks
    .filter((task) => task.status === "BLOCKED")
    .slice(0, 4);

  const teamLoad = tasks.reduce<Record<string, { name: string; inProgress: number; dueSoon: number; blocked: number }>>(
    (acc, task) => {
      const name = task.assignee?.name ?? "Unassigned";
      if (!acc[name]) {
        acc[name] = { name, inProgress: 0, dueSoon: 0, blocked: 0 };
      }
      if (task.status === "IN_PROGRESS") acc[name].inProgress += 1;
      if (task.status === "BLOCKED") acc[name].blocked += 1;
      if (task.dueDate) {
        const days = (task.dueDate.getTime() - now.getTime()) / 86400000;
        if (days >= 0 && days <= 3) acc[name].dueSoon += 1;
      }
      return acc;
    },
    {}
  );

  const teamRows = Object.values(teamLoad).slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-12 gap-4">
        <section className="panel col-span-12 p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="accent-title text-lg font-semibold">
              Progress overview
            </h2>
            <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700">
              {blocked > 0 ? "Needs attention" : "Healthy"}
            </span>
          </div>
          <div className="mt-4 space-y-4 text-sm">
            <div>
              <div className="flex items-center justify-between text-muted">
                <span>Project completion</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-[rgba(245,242,236,0.12)]">
                <div
                  className="h-2 rounded-full bg-accent-2"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-muted">
                <span>Current milestone</span>
                <span>{Math.min(progressPercent + 12, 100)}%</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-[rgba(245,242,236,0.12)]">
                <div
                  className="h-2 rounded-full bg-accent"
                  style={{ width: `${Math.min(progressPercent + 12, 100)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-muted">
                <span>Sprint velocity</span>
                <span>{done} / {total} tasks</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-[rgba(245,242,236,0.12)]">
                <div
                  className="h-2 rounded-full bg-accent-3"
                  style={{ width: total ? `${Math.round((done / total) * 100)}%` : "0%" }}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="panel col-span-12 p-5 lg:col-span-5">
          <h2 className="accent-title text-lg font-semibold">My work</h2>
          <div className="mt-4 space-y-3 text-sm">
            {myWork.length === 0 ? (
              <div className="panel-soft px-4 py-3 text-muted">
                No assigned tasks yet.
              </div>
            ) : (
              myWork.map((task) => (
                <div
                  key={task.title}
                  className="panel-soft flex items-center justify-between px-4 py-3"
                >
                  <div>
                    <div className="font-medium">{task.title}</div>
                    <div className="text-xs text-muted">
                      {task.status}
                    </div>
                  </div>
                  <div className="text-right text-xs text-muted">
                    <div className="font-medium text-foreground">
                      {task.priority}
                    </div>
                    <div>{task.due}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="panel col-span-12 p-5 lg:col-span-4">
          <h2 className="accent-title text-lg font-semibold">Due soon</h2>
          <div className="mt-4 space-y-3 text-sm">
            {dueSoon.length === 0 ? (
              <div className="panel-soft px-4 py-3 text-muted">
                No tasks due in the next 3 days.
              </div>
            ) : (
              dueSoon.map((task) => (
                <div
                  key={task.id}
                  className="panel-soft flex items-center justify-between px-4 py-3"
                >
                  <div>
                    <div className="font-medium">{task.title}</div>
                    <div className="text-xs text-muted">
                      {task.assignee?.name ?? "Unassigned"}
                    </div>
                  </div>
                  <div className="text-right text-xs text-muted">
                    <div className="font-medium text-foreground">
                      {task.priority}
                    </div>
                    <div>{formatDate(task.dueDate)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="panel col-span-12 p-5 lg:col-span-4">
          <h2 className="accent-title text-lg font-semibold">Blocked tasks</h2>
          <div className="mt-4 space-y-3 text-sm">
            {blockedTasks.length === 0 ? (
              <div className="panel-soft px-4 py-3 text-muted">
                No blocked tasks right now.
              </div>
            ) : (
              blockedTasks.map((task) => (
                <div
                  key={task.id}
                  className="panel-soft flex items-center justify-between px-4 py-3"
                >
                  <div>
                    <div className="font-medium">{task.title}</div>
                    <div className="text-xs text-muted">
                      {task.assignee?.name ?? "Unassigned"}
                    </div>
                  </div>
                  <div className="text-right text-xs text-muted">
                    <div className="font-medium text-foreground">
                      {task.priority}
                    </div>
                    <div>Blocked</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="panel col-span-12 p-5 lg:col-span-4">
          <h2 className="accent-title text-lg font-semibold">Now</h2>
          <div className="mt-4 grid gap-3 text-sm">
            <div className="panel-soft flex items-center justify-between px-4 py-3">
              <span>In progress</span>
              <span className="font-semibold text-foreground">{inProgress}</span>
            </div>
            <div className="panel-soft flex items-center justify-between px-4 py-3">
              <span>Backlog</span>
              <span className="font-semibold text-foreground">{backlog}</span>
            </div>
            <div className="panel-soft flex items-center justify-between px-4 py-3">
              <span>Blocked</span>
              <span className="font-semibold text-foreground">{blocked}</span>
            </div>
          </div>
        </section>

        <section className="panel col-span-12 p-5 lg:col-span-7">
          <h2 className="accent-title text-lg font-semibold">Team workload</h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-border">
            <div className="grid grid-cols-4 bg-[rgba(245,242,236,0.08)] px-4 py-2 text-xs uppercase tracking-wide text-muted">
              <span>Member</span>
              <span>In progress</span>
              <span>Due soon</span>
              <span>Blocked</span>
            </div>
            {teamRows.length === 0 ? (
              <div className="px-4 py-3 text-sm text-muted">
                Add tasks with assignees to see workload.
              </div>
            ) : (
              teamRows.map((row) => (
                <div
                  key={row.name}
                  className="grid grid-cols-4 items-center border-t border-border px-4 py-3 text-sm"
                >
                  <span className="font-medium">{row.name}</span>
                  <span>{row.inProgress}</span>
                  <span>{row.dueSoon}</span>
                  <span
                    className={
                      row.blocked ? "text-rose-600" : "text-muted"
                    }
                  >
                    {row.blocked}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="panel col-span-12 p-5 lg:col-span-5">
          <h2 className="accent-title text-lg font-semibold">Activity feed</h2>
          <div className="mt-4 space-y-3 text-sm text-muted">
            {activity.length === 0 ? (
              <div className="panel-soft px-4 py-3">
                No activity yet.
              </div>
            ) : (
              activity.map((item) => (
                <div key={item.id} className="panel-soft px-4 py-3">
                  <div className="text-xs text-muted">
                    {item.actor.name} - {formatDate(item.createdAt)}
                  </div>
                  <div className="mt-1 text-sm text-foreground">
                    {formatActivity(item.action, item.after)}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}


