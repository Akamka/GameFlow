import { NextResponse } from "next/server";
import { resolveProjectId } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { getRoleForProject } from "@/lib/rbac";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const resolvedProjectId = await resolveProjectId(projectId);
  if (!resolvedProjectId) {
    return NextResponse.json({ role: null }, { status: 404 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ role: null }, { status: 401 });
  }

  const role = await getRoleForProject(user.id, resolvedProjectId);
  if (!role) {
    return NextResponse.json({ role: null }, { status: 403 });
  }

  return NextResponse.json({ role, userId: user.id });
}
