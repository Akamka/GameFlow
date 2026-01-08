import { prisma } from "@/lib/prisma";

type LogActivityInput = {
  projectId: string;
  action: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
};

async function getDemoActorId() {
  const actor = await prisma.user.upsert({
    where: { email: "demo@gameflow.local" },
    update: {},
    create: { email: "demo@gameflow.local", name: "Demo User" },
  });
  return actor.id;
}

export async function logActivity({
  projectId,
  action,
  entityId,
  before,
  after,
}: LogActivityInput) {
  const actorId = await getDemoActorId();
  await prisma.activityLog.create({
    data: {
      projectId,
      actorId,
      action,
      entityType: "TASK",
      entityId,
      before: before ? (before as object) : undefined,
      after: after ? (after as object) : undefined,
    },
  });
}
