import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ noteId: string }> }
) {
  const { noteId } = await params;
  const body = await request.json();
  const posX =
    typeof body?.posX === "number" ? Math.round(body.posX) : undefined;
  const posY =
    typeof body?.posY === "number" ? Math.round(body.posY) : undefined;

  const note = await prisma.stickyNote.update({
    where: { id: noteId },
    data: {
      title: body?.title,
      body: body?.body ?? null,
      color: body?.color,
      posX,
      posY,
    },
  });

  return NextResponse.json({ data: note });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ noteId: string }> }
) {
  const { noteId } = await params;
  await prisma.stickyNote.delete({ where: { id: noteId } });
  return NextResponse.json({ ok: true });
}
