import { NotificationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getIo } from "@/lib/socket";

type NotificationPayload = {
  projectId?: string;
  taskId?: string;
  title?: string;
  status?: string;
  dueDate?: string;
  note?: string;
  actorName?: string;
  actorRole?: string;
};

export async function createNotification({
  userId,
  type,
  payload,
}: {
  userId: string;
  type: NotificationType;
  payload: NotificationPayload;
}) {
  const notification = await prisma.notification.create({
    data: {
      userId,
      type,
      payload,
    },
  });
  const io = getIo();
  if (io) {
    io.to(`user:${userId}`).emit("notification.created", { notification });
  }
  return notification;
}

export function emitProjectEvent(
  projectId: string,
  event: string,
  payload: Record<string, unknown>
) {
  const io = getIo();
  if (io) {
    io.to(`project:${projectId}`).emit(event, payload);
  }
}
