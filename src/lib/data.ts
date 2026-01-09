import { prisma } from "@/lib/prisma";

export function normalizeParam(value: string | undefined, fallback: string) {
  if (!value || value === "undefined" || value === "null") {
    return fallback;
  }
  return value;
}

export async function resolveProjectId(projectId: string) {
  const normalized = normalizeParam(projectId, "");
  if (!normalized) {
    return null;
  }
  const project = await prisma.project.findUnique({
    where: { id: normalized },
    select: { id: true },
  });
  return project?.id ?? null;
}

export async function getTasksForProject(projectId: string) {
  const resolvedProjectId = await resolveProjectId(projectId);

  if (!resolvedProjectId) {
    return [];
  }

  return prisma.task.findMany({
    where: { projectId: resolvedProjectId },
    include: {
      epic: true,
      assignee: true,
    },
    orderBy: [{ updatedAt: "desc" }],
  });
}

export async function getTaskById(taskId: string) {
  return prisma.task.findUnique({
    where: { id: taskId },
    include: {
      epic: true,
      milestone: true,
      sprint: true,
      assignee: true,
      reporter: true,
      subtasks: true,
    },
  });
}

export async function getCommentsForTask(taskId: string) {
  return prisma.comment.findMany({
    where: {
      entityType: "TASK",
      entityId: taskId,
    },
    include: {
      author: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getActivityForProject(projectId: string) {
  const resolvedProjectId = await resolveProjectId(projectId);
  if (!resolvedProjectId) return [];

  return prisma.activityLog.findMany({
    where: { projectId: resolvedProjectId },
    include: { actor: true },
    orderBy: { createdAt: "desc" },
    take: 8,
  });
}

export async function getAssigneesForProject(projectId: string) {
  const resolvedProjectId = await resolveProjectId(projectId);
  if (!resolvedProjectId) return [];

  const users = await prisma.user.findMany({
    where: {
      assignedTasks: {
        some: { projectId: resolvedProjectId },
      },
    },
    select: { name: true },
    orderBy: { name: "asc" },
  });

  return users.map((user) => user.name);
}

export async function getUsersForProject(projectId: string) {
  const resolvedProjectId = await resolveProjectId(projectId);
  if (!resolvedProjectId) return [];

  const project = await prisma.project.findUnique({
    where: { id: resolvedProjectId },
    select: { teamId: true },
  });
  if (!project) return [];

  const members = await prisma.teamMember.findMany({
    where: { teamId: project.teamId },
    include: { user: true },
    orderBy: { user: { name: "asc" } },
  });

  return members.map((member) => ({
    id: member.user.id,
    name: member.user.name,
  }));
}

export async function getTeamsWithProjectsForUser(userId: string) {
  const memberships = await prisma.teamMember.findMany({
    where: { userId },
    include: {
      team: {
        include: {
          projects: {
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return memberships.map((membership) => ({
    team: membership.team,
    role: membership.role,
  }));
}

export async function getTeamBySlug(teamSlug: string) {
  const normalized = normalizeParam(teamSlug, "");
  if (!normalized) {
    return null;
  }
  return prisma.team.findUnique({ where: { slug: normalized } });
}

export async function getNotesForProject(projectId: string) {
  const resolvedProjectId = await resolveProjectId(projectId);
  if (!resolvedProjectId) return [];

  return prisma.stickyNote.findMany({
    where: { projectId: resolvedProjectId },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getSprintsForProject(projectId: string) {
  const resolvedProjectId = await resolveProjectId(projectId);
  if (!resolvedProjectId) return [];

  return prisma.sprint.findMany({
    where: { projectId: resolvedProjectId },
    orderBy: { startDate: "desc" },
  });
}

export async function getMilestonesForProject(projectId: string) {
  const resolvedProjectId = await resolveProjectId(projectId);
  if (!resolvedProjectId) return [];

  return prisma.milestone.findMany({
    where: { projectId: resolvedProjectId },
    orderBy: { dueDate: "asc" },
  });
}
