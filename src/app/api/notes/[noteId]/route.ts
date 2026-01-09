import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireProjectRole } from "@/lib/rbac";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ noteId: string }> }
) {
  const { noteId } = await params;
  const note = await prisma.stickyNote.findUnique({
    where: { id: noteId },
    select: { projectId: true },
  });
  if (!note) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const auth = await requireProjectRole(note.projectId, "MEMBER");
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: auth.status }
    );
  }

  const body = await request.json();
  const posX =
    typeof body?.posX === "number" ? Math.round(body.posX) : undefined;
  const posY =
    typeof body?.posY === "number" ? Math.round(body.posY) : undefined;

  const updated = await prisma.stickyNote.update({
    where: { id: noteId },
    data: {
      title: body?.title,
      body: body?.body ?? null,
      color: body?.color,
      posX,
      posY,
    },
  });

  return NextResponse.json({ data: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ noteId: string }> }
) {
  const { noteId } = await params;
  const note = await prisma.stickyNote.findUnique({
    where: { id: noteId },
    select: { projectId: true },
  });
  if (!note) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const auth = await requireProjectRole(note.projectId, "MEMBER");
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: auth.status }
    );
  }

  await prisma.stickyNote.delete({ where: { id: noteId } });
  return NextResponse.json({ ok: true });
}
