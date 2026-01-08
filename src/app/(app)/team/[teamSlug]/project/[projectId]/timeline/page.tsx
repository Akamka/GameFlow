import Link from "next/link";
import { getTasksForProject, normalizeParam } from "@/lib/data";
import { TaskFilters } from "@/components/filters/TaskFilters";

function dayDiff(from: Date, to: Date) {
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / 86400000));
}

export default async function TimelinePage({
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
  const today = new Date();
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
  const withDates = tasks
    .filter((task) => {
      if (!task.dueDate) return false;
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
    })
    .map((task) => {
      const start = task.startDate ?? today;
      const end = task.dueDate ?? today;
      const total = Math.max(1, dayDiff(start, end));
      return {
        id: task.id,
        title: task.title,
        start,
        end,
        total,
        status: task.status,
      };
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="accent-title text-xl font-semibold">Timeline</h1>
        <div className="flex gap-2 text-xs">
          <span className="chip">Filter: Sprint 5</span>
          <span className="chip">Assignee: All</span>
        </div>
      </div>
      <TaskFilters
        actionUrl={`/team/${safeTeamSlug}/project/${safeProjectId}/timeline`}
        status={statusFilter}
        priority={priorityFilter}
        assignee={assigneeFilter}
        showStatus
        showPriority
        showAssignee
        assignees={assignees}
      />
      <div className="panel space-y-3 p-4">
        {withDates.length === 0 ? (
          <div className="panel-soft px-3 py-3 text-sm text-muted">
            Add due dates to tasks to see the timeline.
          </div>
        ) : (
          withDates.map((bar) => (
            <div key={bar.id} className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <Link
                  className="font-medium hover:text-accent-2"
                  href={`/team/${safeTeamSlug}/project/${safeProjectId}/task/${bar.id}`}
                >
                  {bar.title}
                </Link>
                <span className="text-xs text-muted">
                  {bar.start.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}{" "}
                  -{" "}
                  {bar.end.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
              <div className="h-3 rounded-full bg-[rgba(245,242,236,0.12)]">
                <div
                  className="h-3 rounded-full bg-accent-3"
                  style={{ width: `${Math.min(100, bar.total * 8)}%` }}
                />
              </div>
              <div className="text-xs text-muted">
                {bar.status}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

