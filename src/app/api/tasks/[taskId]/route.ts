import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: { taskId: string } }
) {
  const task = await prisma.task.findUnique({
    where: { id: params.taskId },
    include: { epic: true, assignee: true, subtasks: true },
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  return NextResponse.json({ data: task });
}

export async function PATCH(
  request: Request,
  { params }: { params: { taskId: string } }
) {
  const body = await request.json();

  const task = await prisma.task.update({
    where: { id: params.taskId },
    data: {
      title: body?.title,
      description: body?.description,
      status: body?.status,
      priority: body?.priority,
      dueDate: body?.dueDate ? new Date(body.dueDate) : undefined,
      progressManual: body?.progressManual,
    },
  });

  return NextResponse.json({ data: task });
}

export async function DELETE(
  _request: Request,
  { params }: { params: { taskId: string } }
) {
  await prisma.task.delete({ where: { id: params.taskId } });
  return NextResponse.json({ ok: true });
}
