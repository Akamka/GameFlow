import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveProjectId } from "@/lib/data";
import { requireProjectRole } from "@/lib/rbac";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const resolvedProjectId = await resolveProjectId(projectId);
  if (!resolvedProjectId) {
    return NextResponse.json({ data: null }, { status: 404 });
  }

  const auth = await requireProjectRole(resolvedProjectId, "VIEWER");
  if (!auth.ok) {
    return NextResponse.json({ data: null }, { status: auth.status });
  }

  const project = await prisma.project.findUnique({
    where: { id: resolvedProjectId },
    include: { team: true },
  });
  if (!project) {
    return NextResponse.json({ data: null }, { status: 404 });
  }

  return NextResponse.json({
    data: {
      projectName: project.name,
      teamName: project.team.name,
      teamSlug: project.team.slug,
    },
  });
}
