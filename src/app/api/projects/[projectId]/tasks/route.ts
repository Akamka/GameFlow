import { NextResponse } from "next/server";
import { TaskPriority, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveProjectId } from "@/lib/data";
import { requireProjectRole } from "@/lib/rbac";
import { emitProjectEvent } from "@/lib/notifications";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const resolvedProjectId = await resolveProjectId(projectId);

  if (!resolvedProjectId) {
    return NextResponse.json({ data: [] });
  }

  const auth = await requireProjectRole(resolvedProjectId, "VIEWER");
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: auth.status }
    );
  }

  const tasks = await prisma.task.findMany({
    where: { projectId: resolvedProjectId },
    include: { epic: true, assignee: true },
    orderBy: [{ updatedAt: "desc" }],
  });

  return NextResponse.json({ data: tasks });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const resolvedProjectId = await resolveProjectId(projectId);

  if (!resolvedProjectId) {
    return NextResponse.json(
      { error: "Project not found" },
      { status: 404 }
    );
  }

  const auth = await requireProjectRole(resolvedProjectId, "MEMBER");
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: auth.status }
    );
  }

  const body = await request.json();
  const title = String(body?.title ?? "").trim();

  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const task = await prisma.task.create({
    data: {
      projectId: resolvedProjectId,
      title,
      description: body?.description ?? null,
      status: (body?.status ?? TaskStatus.BACKLOG) as TaskStatus,
      priority: (body?.priority ?? TaskPriority.P2) as TaskPriority,
      dueDate: body?.dueDate ? new Date(body.dueDate) : null,
    },
  });

  emitProjectEvent(resolvedProjectId, "task.created", {
    id: task.id,
    title: task.title,
    status: task.status,
  });

  return NextResponse.json({ data: task }, { status: 201 });
}
