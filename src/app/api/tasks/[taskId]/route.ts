import { NextResponse } from "next/server";
import { NotificationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireProjectRole } from "@/lib/rbac";
import { createNotification, emitProjectEvent } from "@/lib/notifications";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  const { taskId } = await params;
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { epic: true, assignee: true, subtasks: true },
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const auth = await requireProjectRole(task.projectId, "VIEWER");
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: auth.status }
    );
  }

  return NextResponse.json({ data: task });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  const { taskId } = await params;
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { projectId: true, status: true, assigneeId: true, title: true },
  });
  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const auth = await requireProjectRole(task.projectId, "MEMBER");
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: auth.status }
    );
  }
  const actorName = auth.user?.name ?? "Teammate";
  const actorRole = auth.role ?? "MEMBER";

  const body = await request.json();

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      title: body?.title,
      description: body?.description,
      status: body?.status,
      priority: body?.priority,
      dueDate: body?.dueDate ? new Date(body.dueDate) : undefined,
      progressManual: body?.progressManual,
      assigneeId: body?.assigneeId ?? undefined,
    },
  });

  if (task.assigneeId !== updated.assigneeId && updated.assigneeId) {
    await createNotification({
      userId: updated.assigneeId,
      type: NotificationType.ASSIGNED,
      payload: {
        projectId: task.projectId,
        taskId: updated.id,
        title: updated.title,
        actorName,
        actorRole,
      },
    });
  }

  if (task.status !== updated.status && updated.assigneeId) {
    await createNotification({
      userId: updated.assigneeId,
      type: NotificationType.STATUS_CHANGE,
      payload: {
        projectId: task.projectId,
        taskId: updated.id,
        title: updated.title,
        status: updated.status,
        actorName,
        actorRole,
      },
    });
  }

  if (
    task.status !== updated.status &&
    updated.status === "BLOCKED" &&
    updated.assigneeId
  ) {
    await createNotification({
      userId: updated.assigneeId,
      type: NotificationType.BLOCKED,
      payload: {
        projectId: task.projectId,
        taskId: updated.id,
        title: updated.title,
        actorName,
        actorRole,
      },
    });
  }

  emitProjectEvent(task.projectId, "task.updated", {
    id: updated.id,
    status: updated.status,
  });

  return NextResponse.json({ data: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  const { taskId } = await params;
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { projectId: true },
  });
  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const auth = await requireProjectRole(task.projectId, "MEMBER");
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: auth.status }
    );
  }

  await prisma.task.delete({ where: { id: taskId } });
  return NextResponse.json({ ok: true });
}
