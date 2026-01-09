import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getTeamBySlug, normalizeParam, resolveProjectId } from "@/lib/data";
import { getRoleForTeam, hasRole } from "@/lib/rbac";
import { InviteLinkCopy } from "@/components/settings/InviteLinkCopy";

const workflow = ["Backlog", "Todo", "In Progress", "Review", "Done"];
const roles = ["OWNER", "LEAD", "MEMBER", "VIEWER"];

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ teamSlug: string; projectId: string }>;
}) {
  const { teamSlug, projectId } = await params;
  const safeTeamSlug = normalizeParam(teamSlug, "");
  const safeProjectId = normalizeParam(projectId, "");
  const user = await getSessionUser();
  if (!user) {
    return null;
  }
  if (!safeTeamSlug || !safeProjectId) {
    redirect("/select");
  }

  const team = await getTeamBySlug(safeTeamSlug);
  if (!team) {
    return null;
  }
  const role = await getRoleForTeam(user.id, team.id);
  if (!role) {
    return (
      <div className="panel p-6 text-sm text-muted">
        You do not have access to this project.
      </div>
    );
  }
  const canManageTeam = hasRole(role, "LEAD");
  const isOwner = role === "OWNER";
  const resolvedProjectId = await resolveProjectId(safeProjectId);

  const members = await prisma.teamMember.findMany({
    where: { teamId: team.id },
    include: { user: true },
    orderBy: { createdAt: "asc" },
  });

  const invites = await prisma.invite.findMany({
    where: { teamId: team.id, acceptedAt: null },
    orderBy: { createdAt: "desc" },
  });

  async function createInvite(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const role = String(formData.get("role") ?? "MEMBER");
    if (!email || !roles.includes(role)) {
      return;
    }

    const activeUser = await getSessionUser();
    if (!activeUser) return;

    const activeTeam = await getTeamBySlug(safeTeamSlug);
    if (!activeTeam) return;

    const activeRole = await getRoleForTeam(activeUser.id, activeTeam.id);
    if (!hasRole(activeRole, "LEAD")) return;

    await prisma.invite.create({
      data: {
        teamId: activeTeam.id,
        email,
        role: role as "OWNER" | "LEAD" | "MEMBER" | "VIEWER",
        token: crypto.randomUUID(),
        invitedById: activeUser.id,
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
    });

    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/settings`);
  }

  async function deleteProject(formData: FormData) {
    "use server";
    const phrase = String(formData.get("confirm") ?? "").trim().toLowerCase();
    if (phrase !== "delete project") return;
    const activeUser = await getSessionUser();
    if (!activeUser || !resolvedProjectId) return;
    const activeRole = await getRoleForTeam(activeUser.id, team.id);
    if (activeRole !== "OWNER") return;

    const taskIds = await prisma.task
      .findMany({
        where: { projectId: resolvedProjectId },
        select: { id: true },
      })
      .then((rows) => rows.map((row) => row.id));
    const labelIds = await prisma.label
      .findMany({
        where: { projectId: resolvedProjectId },
        select: { id: true },
      })
      .then((rows) => rows.map((row) => row.id));

    await prisma.$transaction([
      prisma.taskDependency.deleteMany({
        where: {
          OR: [
            { blockerId: { in: taskIds } },
            { blockedId: { in: taskIds } },
          ],
        },
      }),
      prisma.taskLabel.deleteMany({
        where: {
          OR: [
            { taskId: { in: taskIds } },
            { labelId: { in: labelIds } },
          ],
        },
      }),
      prisma.attachment.deleteMany({ where: { taskId: { in: taskIds } } }),
      prisma.subtask.deleteMany({ where: { taskId: { in: taskIds } } }),
      prisma.comment.deleteMany({
        where: { entityType: "TASK", entityId: { in: taskIds } },
      }),
      prisma.task.deleteMany({ where: { projectId: resolvedProjectId } }),
      prisma.epic.deleteMany({ where: { projectId: resolvedProjectId } }),
      prisma.sprint.deleteMany({ where: { projectId: resolvedProjectId } }),
      prisma.milestone.deleteMany({ where: { projectId: resolvedProjectId } }),
      prisma.label.deleteMany({ where: { projectId: resolvedProjectId } }),
      prisma.stickyNote.deleteMany({ where: { projectId: resolvedProjectId } }),
      prisma.activityLog.deleteMany({ where: { projectId: resolvedProjectId } }),
      prisma.project.delete({ where: { id: resolvedProjectId } }),
    ]);

    redirect("/select");
  }

  async function deleteTeam(formData: FormData) {
    "use server";
    const phrase = String(formData.get("confirm") ?? "").trim().toLowerCase();
    if (phrase !== "delete team") return;
    const activeUser = await getSessionUser();
    if (!activeUser) return;
    const activeRole = await getRoleForTeam(activeUser.id, team.id);
    if (activeRole !== "OWNER") return;

    const projects = await prisma.project.findMany({
      where: { teamId: team.id },
      select: { id: true },
    });

    for (const project of projects) {
      const taskIds = await prisma.task
        .findMany({
          where: { projectId: project.id },
          select: { id: true },
        })
        .then((rows) => rows.map((row) => row.id));
      const labelIds = await prisma.label
        .findMany({
          where: { projectId: project.id },
          select: { id: true },
        })
        .then((rows) => rows.map((row) => row.id));

      await prisma.$transaction([
        prisma.taskDependency.deleteMany({
          where: {
            OR: [
              { blockerId: { in: taskIds } },
              { blockedId: { in: taskIds } },
            ],
          },
        }),
        prisma.taskLabel.deleteMany({
          where: {
            OR: [
              { taskId: { in: taskIds } },
              { labelId: { in: labelIds } },
            ],
          },
        }),
        prisma.attachment.deleteMany({ where: { taskId: { in: taskIds } } }),
        prisma.subtask.deleteMany({ where: { taskId: { in: taskIds } } }),
        prisma.comment.deleteMany({
          where: { entityType: "TASK", entityId: { in: taskIds } },
        }),
        prisma.task.deleteMany({ where: { projectId: project.id } }),
        prisma.epic.deleteMany({ where: { projectId: project.id } }),
        prisma.sprint.deleteMany({ where: { projectId: project.id } }),
        prisma.milestone.deleteMany({ where: { projectId: project.id } }),
        prisma.label.deleteMany({ where: { projectId: project.id } }),
        prisma.stickyNote.deleteMany({ where: { projectId: project.id } }),
        prisma.activityLog.deleteMany({ where: { projectId: project.id } }),
        prisma.project.delete({ where: { id: project.id } }),
      ]);
    }

    await prisma.invite.deleteMany({ where: { teamId: team.id } });
    await prisma.teamMember.deleteMany({ where: { teamId: team.id } });
    await prisma.team.delete({ where: { id: team.id } });

    redirect("/select");
  }

  return (
    <div className="space-y-4">
      <div className="panel p-5">
        <h1 className="accent-title text-xl font-semibold">Project settings</h1>
        <p className="mt-2 text-sm text-muted">
          Workflow configuration, progress defaults, and team access.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Workflow columns</h2>
          <div className="mt-3 space-y-2 text-sm text-muted">
            {workflow.map((step) => (
              <div
                key={step}
                className="panel-soft flex items-center justify-between px-3 py-2"
              >
                <span>{step}</span>
                <button className="text-xs text-muted">Reorder</button>
              </div>
            ))}
          </div>
        </div>
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Progress rules</h2>
          <div className="mt-3 space-y-3 text-sm text-muted">
            <div className="panel-soft px-3 py-2">
              Default mode: Auto (subtasks)
            </div>
            <div className="panel-soft px-3 py-2">
              Review column enabled
            </div>
            <div className="panel-soft px-3 py-2">
              Notifications: due soon, blocked, mentions
            </div>
          </div>
        </div>
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Team members</h2>
          <div className="mt-3 space-y-2 text-sm text-muted">
            {members.map((member) => (
              <div
                key={member.id}
                className="panel-soft flex items-center justify-between px-3 py-2"
              >
                <div>
                  <div className="text-foreground">{member.user.name}</div>
                  <div className="text-xs text-muted">{member.user.email}</div>
                </div>
                <span className="chip">{member.role}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Invite teammates</h2>
          {canManageTeam ? (
            <form action={createInvite} className="mt-3 space-y-3 text-sm">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-wide text-muted">
                  Email
                </label>
                <input
                  name="email"
                  type="email"
                  required
                  className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
                  placeholder="teammate@studio.com"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-wide text-muted">
                  Role
                </label>
                <select
                  name="role"
                  className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
                  defaultValue="MEMBER"
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-black hover:bg-accent-2"
              >
                Create invite
              </button>
            </form>
          ) : (
            <div className="panel-soft mt-3 px-3 py-2 text-xs text-muted">
              Only Owners and Leads can invite teammates.
            </div>
          )}
          <div className="mt-4 space-y-2 text-xs text-muted">
            {invites.length === 0 && (
              <div className="panel-soft px-3 py-2">
                No pending invites
              </div>
            )}
            {invites.map((invite) => (
              <div
                key={invite.id}
                className="panel-soft flex items-center justify-between gap-2 px-3 py-2"
              >
                <div>
                  <div className="text-foreground">{invite.email}</div>
                  <div className="text-[11px] text-muted">{invite.role}</div>
                </div>
                <InviteLinkCopy token={invite.token} />
              </div>
            ))}
          </div>
        </div>
        <div className="panel p-4 lg:col-span-2">
          <h2 className="text-sm font-semibold text-rose-200">Danger zone</h2>
          <p className="mt-2 text-xs text-muted">
            Only Owners can delete a project or team. This action is
            irreversible.
          </p>
          {isOwner ? (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <form action={deleteProject} className="panel-soft p-4 text-xs">
                <div className="font-semibold text-foreground">
                  Delete project
                </div>
                <p className="mt-2 text-muted">
                  Type "delete project" to confirm.
                </p>
                <input
                  name="confirm"
                  className="mt-3 w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-rose-300"
                  placeholder="delete project"
                />
                <button
                  type="submit"
                  className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400"
                >
                  Delete project
                </button>
              </form>
              <form action={deleteTeam} className="panel-soft p-4 text-xs">
                <div className="font-semibold text-foreground">Delete team</div>
                <p className="mt-2 text-muted">
                  Type "delete team" to confirm.
                </p>
                <input
                  name="confirm"
                  className="mt-3 w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none focus:border-rose-300"
                  placeholder="delete team"
                />
                <button
                  type="submit"
                  className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400"
                >
                  Delete team
                </button>
              </form>
            </div>
          ) : (
            <div className="panel-soft mt-4 px-4 py-3 text-xs text-muted">
              Delete actions are restricted to Owners.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

