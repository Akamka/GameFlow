import Link from "next/link";
import { revalidatePath } from "next/cache";
import { TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";
import { getTasksForProject, normalizeParam, resolveProjectId } from "@/lib/data";
import { TaskFilters } from "@/components/filters/TaskFilters";

const columns = [
  { title: "Backlog", status: TaskStatus.BACKLOG },
  { title: "Todo", status: TaskStatus.TODO },
  { title: "In Progress", status: TaskStatus.IN_PROGRESS },
  { title: "Review", status: TaskStatus.REVIEW },
  { title: "Done", status: TaskStatus.DONE },
];

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string; teamSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId, teamSlug } = await params;
  const filters = await searchParams;
  const safeProjectId = normalizeParam(projectId, "demo");
  const safeTeamSlug = normalizeParam(teamSlug, "demo");
  const tasks = await getTasksForProject(safeProjectId);
  const assigneeFilter = Array.isArray(filters.assignee)
    ? filters.assignee[0]
    : filters.assignee;
  const priorityFilter = Array.isArray(filters.priority)
    ? filters.priority[0]
    : filters.priority;
  const statusFilter = Array.isArray(filters.status)
    ? filters.status[0]
    : filters.status;

  const assignees = Array.from(
    new Set(tasks.map((task) => task.assignee?.name).filter(Boolean))
  ) as string[];

  async function quickAddTask(formData: FormData) {
    "use server";

    const title = String(formData.get("title") ?? "").trim();
    const status = String(formData.get("status") ?? TaskStatus.BACKLOG);
    const resolvedProjectId = await resolveProjectId(safeProjectId);

    if (!title || !resolvedProjectId) return;

    const created = await prisma.task.create({
      data: {
        projectId: resolvedProjectId,
        title,
        status: status as TaskStatus,
      },
    });
    await logActivity({
      projectId: resolvedProjectId,
      action: "task.created",
      entityId: created.id,
      after: { title, status },
    });

    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/board`);
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/list`);
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/dashboard`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="accent-title text-xl font-semibold">Kanban board</h1>
        <div className="flex gap-2 text-xs">
          <span className="chip">Epic: Core loop</span>
          <span className="chip">Sprint 5</span>
        </div>
      </div>
      <TaskFilters
        actionUrl={`/team/${safeTeamSlug}/project/${safeProjectId}/board`}
        status={statusFilter}
        priority={priorityFilter}
        assignee={assigneeFilter}
        showStatus
        showPriority
        showAssignee
        assignees={assignees}
      />
      <div className="grid gap-4 lg:grid-cols-5">
        {columns.map((column) => {
          const columnTasks = tasks.filter((task) => {
            if (task.status !== column.status) return false;
            if (
              statusFilter &&
              statusFilter !== "ALL" &&
              task.status !== statusFilter
            ) {
              return false;
            }
            if (
              assigneeFilter &&
              assigneeFilter !== "ALL" &&
              task.assignee?.name !== assigneeFilter
            ) {
              return false;
            }
            if (
              priorityFilter &&
              priorityFilter !== "ALL" &&
              task.priority !== priorityFilter
            ) {
              return false;
            }
            return true;
          });
          return (
          <div
            key={column.status}
            className="panel p-3"
          >
            <div className="flex items-center justify-between px-2 text-sm font-semibold">
              <span>{column.title}</span>
              <span className="text-xs text-muted">
                {columnTasks.length}
              </span>
            </div>
            <div className="mt-3 space-y-3">
              {columnTasks.length === 0 ? (
                <div className="panel-soft px-3 py-3 text-xs text-muted">
                  Drop tasks here.
                </div>
              ) : (
                columnTasks.map((task) => (
                  <Link
                    key={task.id}
                    href={`/team/${safeTeamSlug}/project/${safeProjectId}/task/${task.id}`}
                    className="panel-soft block px-3 py-3 text-sm"
                  >
                    <div className="font-medium">{task.title}</div>
                    <div className="mt-2 flex items-center justify-between text-xs text-muted">
                      <span>{task.assignee?.name ?? "Unassigned"}</span>
                      <span className="rounded-full bg-accent-2 px-2 py-0.5 text-black">
                        {task.priority}
                      </span>
                    </div>
                  </Link>
                ))
              )}
              <form action={quickAddTask} className="space-y-2">
                <input type="hidden" name="status" value={column.status} />
                <input
                  name="title"
                  className="w-full rounded-2xl border border-dashed border-border bg-transparent px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted focus:border-accent-2"
                  placeholder="+ Quick add task"
                />
              </form>
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}

