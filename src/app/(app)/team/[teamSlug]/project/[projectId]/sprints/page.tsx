import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  getMilestonesForProject,
  getSprintsForProject,
  getTasksForProject,
  normalizeParam,
  resolveProjectId,
} from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { getRoleForProject, hasRole, requireProjectRole } from "@/lib/rbac";

function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function buildBurndown(total: number, done: number, days: number) {
  const points = [];
  const step = days > 1 ? (total / (days - 1)) : total;
  for (let i = 0; i < days; i += 1) {
    const remaining = Math.max(0, Math.round(total - step * i));
    points.push({ day: i, remaining });
  }
  points[points.length - 1] = { day: days - 1, remaining: total - done };
  return points;
}

export default async function SprintsPage({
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
  if (!resolvedProjectId) return null;
  const projectIdValue = resolvedProjectId;

  const role = await getRoleForProject(sessionUser.id, projectIdValue);
  if (!hasRole(role, "VIEWER")) {
    return (
      <div className="panel p-6 text-sm text-muted">
        You do not have access to this project.
      </div>
    );
  }
  const canEdit = hasRole(role, "MEMBER");

  const sprints = await getSprintsForProject(safeProjectId);
  const milestones = await getMilestonesForProject(safeProjectId);
  const tasks = await getTasksForProject(safeProjectId);
  const activeSprint = sprints[0] ?? null;
  const milestoneProgress = milestones.map((milestone) => {
    const scoped = tasks.filter((task) => task.milestoneId === milestone.id);
    const total = scoped.length;
    const done = scoped.filter((task) => task.status === "DONE").length;
    return {
      id: milestone.id,
      total,
      done,
      progress: total ? Math.round((done / total) * 100) : 0,
    };
  });

  const sprintTasks = activeSprint
    ? tasks.filter((task) => task.sprintId === activeSprint.id)
    : [];
  const backlogTasks = activeSprint
    ? tasks.filter((task) => !task.sprintId)
    : tasks;

  const doneCount = sprintTasks.filter((task) => task.status === "DONE").length;
  const totalCount = sprintTasks.length;
  const progress = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

  const burndownDays = activeSprint
    ? Math.max(
        2,
        Math.ceil(
          (activeSprint.endDate.getTime() - activeSprint.startDate.getTime()) /
            86400000
        ) + 1
      )
    : 7;
  const burndown = buildBurndown(totalCount, doneCount, burndownDays);
  const maxRemaining = Math.max(1, ...burndown.map((point) => point.remaining));
  const path = burndown
    .map((point, index) => {
      const x = (index / (burndown.length - 1)) * 100;
      const y = 100 - (point.remaining / maxRemaining) * 80;
      return `${x},${y}`;
    })
    .join(" ");

  async function createSprint(formData: FormData) {
    "use server";
    if (!projectIdValue) return;
    const auth = await requireProjectRole(projectIdValue, "MEMBER");
    if (!auth.ok) return;
    const name = String(formData.get("name") ?? "").trim();
    const startDate = String(formData.get("startDate") ?? "");
    const endDate = String(formData.get("endDate") ?? "");
    const goal = String(formData.get("goal") ?? "").trim();
    if (!name || !startDate || !endDate) return;

    await prisma.sprint.create({
      data: {
        projectId: projectIdValue,
        name,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        goal: goal || null,
      },
    });
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/sprints`);
  }

  async function updateSprint(formData: FormData) {
    "use server";
    if (!projectIdValue) return;
    const auth = await requireProjectRole(projectIdValue, "MEMBER");
    if (!auth.ok) return;
    const sprintId = String(formData.get("sprintId") ?? "");
    if (!sprintId) return;
    const name = String(formData.get("name") ?? "").trim();
    const startDate = String(formData.get("startDate") ?? "");
    const endDate = String(formData.get("endDate") ?? "");
    const goal = String(formData.get("goal") ?? "").trim();

    await prisma.sprint.update({
      where: { id: sprintId },
      data: {
        name: name || undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        goal: goal || null,
      },
    });
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/sprints`);
  }

  async function deleteSprint(formData: FormData) {
    "use server";
    if (!projectIdValue) return;
    const auth = await requireProjectRole(projectIdValue, "LEAD");
    if (!auth.ok) return;
    const sprintId = String(formData.get("sprintId") ?? "");
    if (!sprintId) return;
    await prisma.task.updateMany({
      where: { sprintId },
      data: { sprintId: null },
    });
    await prisma.sprint.delete({ where: { id: sprintId } });
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/sprints`);
  }

  async function createMilestone(formData: FormData) {
    "use server";
    if (!projectIdValue) return;
    const auth = await requireProjectRole(projectIdValue, "MEMBER");
    if (!auth.ok) return;
    const name = String(formData.get("name") ?? "").trim();
    const startDate = String(formData.get("startDate") ?? "");
    const dueDate = String(formData.get("dueDate") ?? "");
    if (!name || !startDate || !dueDate) return;

    await prisma.milestone.create({
      data: {
        projectId: projectIdValue,
        name,
        startDate: new Date(startDate),
        dueDate: new Date(dueDate),
      },
    });
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/sprints`);
  }

  async function updateMilestone(formData: FormData) {
    "use server";
    if (!projectIdValue) return;
    const auth = await requireProjectRole(projectIdValue, "MEMBER");
    if (!auth.ok) return;
    const milestoneId = String(formData.get("milestoneId") ?? "");
    if (!milestoneId) return;
    const name = String(formData.get("name") ?? "").trim();
    const startDate = String(formData.get("startDate") ?? "");
    const dueDate = String(formData.get("dueDate") ?? "");

    await prisma.milestone.update({
      where: { id: milestoneId },
      data: {
        name: name || undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        dueDate: dueDate ? new Date(dueDate) : undefined,
      },
    });
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/sprints`);
  }

  async function deleteMilestone(formData: FormData) {
    "use server";
    if (!projectIdValue) return;
    const auth = await requireProjectRole(projectIdValue, "LEAD");
    if (!auth.ok) return;
    const milestoneId = String(formData.get("milestoneId") ?? "");
    if (!milestoneId) return;
    await prisma.task.updateMany({
      where: { milestoneId },
      data: { milestoneId: null },
    });
    await prisma.milestone.delete({ where: { id: milestoneId } });
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/sprints`);
  }

  async function assignTask(formData: FormData) {
    "use server";
    if (!projectIdValue) return;
    const auth = await requireProjectRole(projectIdValue, "MEMBER");
    if (!auth.ok) return;
    const taskId = String(formData.get("taskId") ?? "");
    const sprintId = String(formData.get("sprintId") ?? "");
    const milestoneId = String(formData.get("milestoneId") ?? "");
    if (!taskId) return;

    await prisma.task.update({
      where: { id: taskId },
      data: {
        sprintId: sprintId || null,
        milestoneId: milestoneId || null,
      },
    });
    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/sprints`);
  }

  return (
    <div className="space-y-6">
      <div className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mono text-xs uppercase tracking-wide text-muted">
              Active sprint
            </div>
            <h1 className="accent-title text-xl font-semibold">
              {activeSprint?.name ?? "No sprint yet"}
            </h1>
          </div>
          <div className="text-sm text-muted">
            {activeSprint
              ? `${formatDate(activeSprint.startDate)} - ${formatDate(
                  activeSprint.endDate
                )}`
              : "Create your first sprint"}
          </div>
        </div>
        <p className="mt-3 text-sm text-muted">
          {activeSprint?.goal ||
            "Set a goal and bring tasks into the sprint."}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
          <span className="chip">{totalCount} tasks</span>
          <span className="chip">{doneCount} done</span>
          <span className="chip">{progress}% complete</span>
          {!canEdit && <span className="chip">View only</span>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Burndown</h2>
            <span className="text-xs text-muted">
              {activeSprint ? `${burndownDays} days` : "No sprint"}
            </span>
          </div>
          <div className="mt-4 rounded-2xl border border-border bg-[rgba(245,242,236,0.05)] p-4">
            <svg viewBox="0 0 100 100" className="h-32 w-full">
              <polyline
                fill="none"
                stroke="#67e8f9"
                strokeWidth="2"
                points={path}
              />
              <polyline
                fill="none"
                stroke="rgba(245,242,236,0.3)"
                strokeWidth="2"
                points="0,20 100,90"
              />
            </svg>
            <div className="mt-3 grid gap-2 text-xs text-muted">
              <div className="flex items-center gap-2">
                <span className="h-2 w-6 rounded-full bg-accent-2" />
                Remaining work (tasks not Done)
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-6 rounded-full bg-[rgba(245,242,236,0.3)]" />
                Ideal pace to finish by the end date
              </div>
            </div>
          </div>
        </div>
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Sprint workload</h2>
          <div className="mt-3 grid gap-2 text-sm text-muted">
            <div className="panel-soft flex items-center justify-between px-3 py-2">
              <span>In progress</span>
              <span>
                {sprintTasks.filter((task) => task.status === "IN_PROGRESS").length}
              </span>
            </div>
            <div className="panel-soft flex items-center justify-between px-3 py-2">
              <span>Review</span>
              <span>
                {sprintTasks.filter((task) => task.status === "REVIEW").length}
              </span>
            </div>
            <div className="panel-soft flex items-center justify-between px-3 py-2">
              <span>Blocked</span>
              <span>
                {sprintTasks.filter((task) => task.status === "BLOCKED").length}
              </span>
            </div>
          </div>
          <div className="mt-4 text-xs text-muted">
            Progress is calculated from tasks marked as Done.
          </div>
        </div>
      </div>

      <div className="panel p-4">
        <h2 className="text-sm font-semibold">How this works</h2>
        <div className="mt-3 grid gap-3 text-sm text-muted md:grid-cols-3">
          <div className="panel-soft px-4 py-3">
            <div className="text-xs uppercase tracking-wide text-muted">
              Step 1
            </div>
            <div className="mt-1 text-foreground">Create a sprint goal</div>
            <div className="mt-1 text-xs text-muted">
              Example: &quot;Finish combat tuning&quot;.
            </div>
          </div>
          <div className="panel-soft px-4 py-3">
            <div className="text-xs uppercase tracking-wide text-muted">
              Step 2
            </div>
            <div className="mt-1 text-foreground">Assign tasks to sprint</div>
            <div className="mt-1 text-xs text-muted">
              Use Sprint tasks / Backlog tasks below.
            </div>
          </div>
          <div className="panel-soft px-4 py-3">
            <div className="text-xs uppercase tracking-wide text-muted">
              Step 3
            </div>
            <div className="mt-1 text-foreground">Track completion</div>
            <div className="mt-1 text-xs text-muted">
              Tasks marked Done reduce remaining work.
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Sprints</h2>
          <div className="mt-3 space-y-3 text-sm text-muted">
            {sprints.length === 0 && (
              <div className="panel-soft px-3 py-2">No sprints yet.</div>
            )}
            {sprints.map((sprint) => (
              <form
                key={sprint.id}
                action={updateSprint}
                className="panel-soft space-y-2 px-3 py-3"
              >
                <input type="hidden" name="sprintId" value={sprint.id} />
                <input
                  name="name"
                  defaultValue={sprint.name}
                  disabled={!canEdit}
                  className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="date"
                    name="startDate"
                    defaultValue={sprint.startDate.toISOString().slice(0, 10)}
                    disabled={!canEdit}
                    className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
                  />
                  <input
                    type="date"
                    name="endDate"
                    defaultValue={sprint.endDate.toISOString().slice(0, 10)}
                    disabled={!canEdit}
                    className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
                  />
                </div>
                <textarea
                  name="goal"
                  rows={2}
                  defaultValue={sprint.goal ?? ""}
                  disabled={!canEdit}
                  className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
                />
                {canEdit && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-black hover:bg-accent-2"
                    >
                      Save
                    </button>
                    <button
                      type="submit"
                      formAction={deleteSprint}
                      className="rounded-full border border-rose-300 px-3 py-1 text-xs text-rose-200 hover:border-rose-200"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </form>
            ))}
          </div>
          {canEdit && (
            <form action={createSprint} className="mt-4 space-y-3 text-sm">
              <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
                New sprint
              </div>
              <input
                name="name"
                placeholder="Sprint name"
                className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="date"
                  name="startDate"
                  className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
                />
                <input
                  type="date"
                  name="endDate"
                  className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
                />
              </div>
              <textarea
                name="goal"
                rows={2}
                placeholder="Sprint goal"
                className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
              />
              <button
                type="submit"
                className="rounded-full bg-accent px-3 py-2 text-xs font-semibold text-black hover:bg-accent-2"
              >
                Create sprint
              </button>
            </form>
          )}
        </div>
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Milestones</h2>
          <div className="mt-3 space-y-3 text-sm text-muted">
            {milestones.length === 0 && (
              <div className="panel-soft px-3 py-2">No milestones yet.</div>
            )}
            {milestones.map((milestone) => (
              <form
                key={milestone.id}
                action={updateMilestone}
                className="panel-soft space-y-2 px-3 py-3"
              >
                <input type="hidden" name="milestoneId" value={milestone.id} />
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>
                    {milestoneProgress.find((item) => item.id === milestone.id)
                      ?.progress ?? 0}
                    % complete
                  </span>
                  <span>
                    {milestoneProgress.find((item) => item.id === milestone.id)
                      ?.done ?? 0}
                    /
                    {milestoneProgress.find((item) => item.id === milestone.id)
                      ?.total ?? 0}
                  </span>
                </div>
                <input
                  name="name"
                  defaultValue={milestone.name}
                  disabled={!canEdit}
                  className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                />
                <div className="h-1.5 rounded-full bg-[rgba(245,242,236,0.12)]">
                  <div
                    className="h-1.5 rounded-full bg-accent-2"
                    style={{
                      width: `${
                        milestoneProgress.find(
                          (item) => item.id === milestone.id
                        )?.progress ?? 0
                      }%`,
                    }}
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="date"
                    name="startDate"
                    defaultValue={milestone.startDate.toISOString().slice(0, 10)}
                    disabled={!canEdit}
                    className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
                  />
                  <input
                    type="date"
                    name="dueDate"
                    defaultValue={milestone.dueDate.toISOString().slice(0, 10)}
                    disabled={!canEdit}
                    className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
                  />
                </div>
                {canEdit && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-black hover:bg-accent-2"
                    >
                      Save
                    </button>
                    <button
                      type="submit"
                      formAction={deleteMilestone}
                      className="rounded-full border border-rose-300 px-3 py-1 text-xs text-rose-200 hover:border-rose-200"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </form>
            ))}
          </div>
          {canEdit && (
            <form action={createMilestone} className="mt-4 space-y-3 text-sm">
              <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
                New milestone
              </div>
              <input
                name="name"
                placeholder="Milestone name"
                className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="date"
                  name="startDate"
                  className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
                />
                <input
                  type="date"
                  name="dueDate"
                  className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-accent px-3 py-2 text-xs font-semibold text-black hover:bg-accent-2"
              >
                Create milestone
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Sprint tasks</h2>
          <div className="mt-3 space-y-2 text-sm text-muted">
            {sprintTasks.length === 0 && (
              <div className="panel-soft px-3 py-2">No tasks in sprint.</div>
            )}
            {sprintTasks.map((task) => (
              <form
                key={task.id}
                action={assignTask}
                className="panel-soft flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <div>
                  <Link
                    href={`/team/${safeTeamSlug}/project/${safeProjectId}/task/${task.id}`}
                    className="font-medium text-foreground hover:text-accent-2"
                  >
                    {task.title}
                  </Link>
                  <div className="text-xs text-muted">{task.status}</div>
                </div>
                <input type="hidden" name="taskId" value={task.id} />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    name="sprintId"
                    defaultValue={task.sprintId ?? ""}
                    disabled={!canEdit}
                    className="select-dark rounded-xl border border-border px-2 py-1 text-xs text-foreground outline-none focus:border-accent-2"
                  >
                    <option value="">No sprint</option>
                    {sprints.map((sprint) => (
                      <option key={sprint.id} value={sprint.id}>
                        {sprint.name}
                      </option>
                    ))}
                  </select>
                  <select
                    name="milestoneId"
                    defaultValue={task.milestoneId ?? ""}
                    disabled={!canEdit}
                    className="select-dark rounded-xl border border-border px-2 py-1 text-xs text-foreground outline-none focus:border-accent-2"
                  >
                    <option value="">No milestone</option>
                    {milestones.map((milestone) => (
                      <option key={milestone.id} value={milestone.id}>
                        {milestone.name}
                      </option>
                    ))}
                  </select>
                  {canEdit && (
                    <button
                      type="submit"
                      className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-black hover:bg-accent-2"
                    >
                      Update
                    </button>
                  )}
                </div>
              </form>
            ))}
          </div>
        </div>
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Backlog tasks</h2>
          <div className="mt-3 space-y-2 text-sm text-muted">
            {backlogTasks.length === 0 && (
              <div className="panel-soft px-3 py-2">No backlog tasks.</div>
            )}
            {backlogTasks.map((task) => (
              <form
                key={task.id}
                action={assignTask}
                className="panel-soft flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <div>
                  <Link
                    href={`/team/${safeTeamSlug}/project/${safeProjectId}/task/${task.id}`}
                    className="font-medium text-foreground hover:text-accent-2"
                  >
                    {task.title}
                  </Link>
                  <div className="text-xs text-muted">
                    {task.assignee?.name ?? "Unassigned"}
                  </div>
                </div>
                <input type="hidden" name="taskId" value={task.id} />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    name="sprintId"
                    defaultValue={task.sprintId ?? ""}
                    disabled={!canEdit}
                    className="select-dark rounded-xl border border-border px-2 py-1 text-xs text-foreground outline-none focus:border-accent-2"
                  >
                    <option value="">No sprint</option>
                    {sprints.map((sprint) => (
                      <option key={sprint.id} value={sprint.id}>
                        {sprint.name}
                      </option>
                    ))}
                  </select>
                  <select
                    name="milestoneId"
                    defaultValue={task.milestoneId ?? ""}
                    disabled={!canEdit}
                    className="select-dark rounded-xl border border-border px-2 py-1 text-xs text-foreground outline-none focus:border-accent-2"
                  >
                    <option value="">No milestone</option>
                    {milestones.map((milestone) => (
                      <option key={milestone.id} value={milestone.id}>
                        {milestone.name}
                      </option>
                    ))}
                  </select>
                  {canEdit && (
                    <button
                      type="submit"
                      className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-black hover:bg-accent-2"
                    >
                      Update
                    </button>
                  )}
                </div>
              </form>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

