import { prisma } from "@/lib/prisma";

export function normalizeParam(value: string | undefined, fallback: string) {
  if (!value || value === "undefined" || value === "null") {
    return fallback;
  }
  return value;
}

export async function resolveProjectId(projectId: string) {
  const normalized = normalizeParam(projectId, "demo");
  if (normalized === "demo") {
    const team = await prisma.team.upsert({
      where: { slug: "demo" },
      update: {},
      create: { name: "Studio Quest", slug: "demo" },
    });

    let project = await prisma.project.findFirst({
      where: { teamId: team.id },
      orderBy: { createdAt: "asc" },
    });

    if (!project) {
      project = await prisma.project.create({
        data: {
          teamId: team.id,
          name: "Skyline Drift",
          description: "Neon racing RPG with co-op narrative.",
          status: "ACTIVE",
          defaultSprintLength: 14,
        },
      });
    }

    return project?.id ?? null;
  }

  return normalized;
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

export async function getNotesForProject(projectId: string) {
  const resolvedProjectId = await resolveProjectId(projectId);
  if (!resolvedProjectId) return [];

  return prisma.stickyNote.findMany({
    where: { projectId: resolvedProjectId },
    orderBy: { updatedAt: "desc" },
  });
}
