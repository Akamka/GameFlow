import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

type LogActivityInput = {
  projectId: string;
  action: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
};

export async function logActivity({
  projectId,
  action,
  entityId,
  before,
  after,
}: LogActivityInput) {
  const actor = await getSessionUser();
  if (!actor) {
    return;
  }
  const actorId = actor.id;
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
