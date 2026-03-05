import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeParam } from "@/lib/data";
import { requireProjectRole } from "@/lib/rbac";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const safeProjectId = normalizeParam(projectId, "");
  if (!safeProjectId) {
    return NextResponse.json({ error: "Missing projectId" }, { status: 400 });
  }

  const auth = await requireProjectRole(safeProjectId, "VIEWER");
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";
  if (!query) {
    return NextResponse.json({
      tasks: [],
      epics: [],
      milestones: [],
      users: [],
    });
  }

  const project = await prisma.project.findUnique({
    where: { id: safeProjectId },
    select: { teamId: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const [tasks, epics, milestones, members] = await prisma.$transaction([
    prisma.task.findMany({
      where: {
        projectId: safeProjectId,
        title: { contains: query, mode: "insensitive" },
      },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        assignee: { select: { name: true } },
      },
      take: 6,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.epic.findMany({
      where: {
        projectId: safeProjectId,
        name: { contains: query, mode: "insensitive" },
      },
      select: { id: true, name: true },
      take: 5,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.milestone.findMany({
      where: {
        projectId: safeProjectId,
        name: { contains: query, mode: "insensitive" },
      },
      select: { id: true, name: true },
      take: 5,
      orderBy: { dueDate: "asc" },
    }),
    prisma.teamMember.findMany({
      where: {
        teamId: project.teamId,
        user: { name: { contains: query, mode: "insensitive" } },
      },
      select: { user: { select: { id: true, name: true } } },
      take: 6,
    }),
  ]);

  return NextResponse.json({
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      assigneeName: task.assignee?.name ?? null,
    })),
    epics: epics.map((epic) => ({ id: epic.id, title: epic.name })),
    milestones: milestones.map((milestone) => ({
      id: milestone.id,
      title: milestone.name,
    })),
    users: members.map((member) => ({
      id: member.user.id,
      name: member.user.name,
    })),
  });
}
