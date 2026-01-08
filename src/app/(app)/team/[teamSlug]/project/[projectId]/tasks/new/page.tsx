import { redirect } from "next/navigation";
import { TaskPriority, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";
import { normalizeParam, resolveProjectId } from "@/lib/data";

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
  const safeProjectId = normalizeParam(projectId, "demo");
  const safeTeamSlug = normalizeParam(teamSlug, "demo");

  async function createTask(formData: FormData) {
    "use server";

    const title = String(formData.get("title") ?? "").trim();
    if (!title) return;

    const description = String(formData.get("description") ?? "").trim();
    const priority = String(formData.get("priority") ?? TaskPriority.P2);
    const status = String(formData.get("status") ?? TaskStatus.BACKLOG);
    const due = String(formData.get("dueDate") ?? "");
    const resolvedProjectId = await resolveProjectId(safeProjectId);

    if (!resolvedProjectId) return;

    const created = await prisma.task.create({
      data: {
        projectId: resolvedProjectId,
        title,
        description: description || null,
        priority: priority as TaskPriority,
        status: status as TaskStatus,
        dueDate: due ? new Date(due) : null,
      },
    });
    await logActivity({
      projectId: resolvedProjectId,
      action: "task.created",
      entityId: created.id,
      after: { title, priority, status, dueDate: due || null },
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
          <div className="grid gap-4 md:grid-cols-3">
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
      </div>
    </div>
  );
}

