import { TeamRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const ROLE_RANK: Record<TeamRole, number> = {
  OWNER: 4,
  LEAD: 3,
  MEMBER: 2,
  VIEWER: 1,
};

export function hasRole(role: TeamRole | null, required: TeamRole) {
  if (!role) return false;
  return ROLE_RANK[role] >= ROLE_RANK[required];
}

export async function getRoleForTeam(userId: string, teamId: string) {
  const membership = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId } },
  });
  return membership?.role ?? null;
}

export async function getRoleForProject(userId: string, projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { teamId: true },
  });
  if (!project) return null;
  return getRoleForTeam(userId, project.teamId);
}

export async function requireProjectRole(
  projectId: string,
  required: TeamRole
) {
  const user = await getSessionUser();
  if (!user) {
    return { ok: false, status: 401 as const, user: null, role: null };
  }
  if (!user.emailVerifiedAt) {
    return { ok: false, status: 401 as const, user, role: null };
  }
  const role = await getRoleForProject(user.id, projectId);
  if (!role) {
    return { ok: false, status: 403 as const, user, role: null };
  }
  if (!hasRole(role, required)) {
    return { ok: false, status: 403 as const, user, role };
  }
  return { ok: true, status: 200 as const, user, role };
}

export async function requireTeamRole(teamId: string, required: TeamRole) {
  const user = await getSessionUser();
  if (!user) {
    return { ok: false, status: 401 as const, user: null, role: null };
  }
  if (!user.emailVerifiedAt) {
    return { ok: false, status: 401 as const, user, role: null };
  }
  const role = await getRoleForTeam(user.id, teamId);
  if (!role) {
    return { ok: false, status: 403 as const, user, role: null };
  }
  if (!hasRole(role, required)) {
    return { ok: false, status: 403 as const, user, role };
  }
  return { ok: true, status: 200 as const, user, role };
}
