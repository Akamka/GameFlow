import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getNotesForProject, normalizeParam, resolveProjectId } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { getRoleForProject, hasRole, requireProjectRole } from "@/lib/rbac";
import { NotesWorkspace } from "@/components/notes/NotesWorkspace";

const colors = [
  { value: "amber", label: "Amber", bg: "bg-amber-200 text-amber-900" },
  { value: "rose", label: "Rose", bg: "bg-rose-200 text-rose-900" },
  { value: "emerald", label: "Emerald", bg: "bg-emerald-200 text-emerald-900" },
  { value: "sky", label: "Sky", bg: "bg-sky-200 text-sky-900" },
  { value: "violet", label: "Violet", bg: "bg-violet-200 text-violet-900" },
  { value: "slate", label: "Slate", bg: "bg-slate-200 text-slate-900" },
];

export default async function NotesPage({
  params,
}: {
  params: Promise<{ projectId: string; teamSlug: string }>;
}) {
  const { projectId, teamSlug } = await params;
  const safeProjectId = normalizeParam(projectId, "");
  const safeTeamSlug = normalizeParam(teamSlug, "");
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    redirect("/login");
  }
  if (!safeProjectId || !safeTeamSlug) {
    redirect("/select");
  }
  const resolvedProjectId = await resolveProjectId(safeProjectId);
  if (!resolvedProjectId) {
    return null;
  }
  const role = await getRoleForProject(sessionUser.id, resolvedProjectId);
  if (!role) {
    return (
      <div className="panel p-6 text-sm text-muted">
        You do not have access to this project.
      </div>
    );
  }
  const canEdit = hasRole(role, "MEMBER");
  const notes: Awaited<ReturnType<typeof getNotesForProject>> =
    await getNotesForProject(safeProjectId);
  const nextX = 8 + (notes.length % 3) * 400;
  const nextY = 8 + Math.floor(notes.length / 3) * 280;

  async function createNote(formData: FormData) {
    "use server";

    const title = String(formData.get("title") ?? "").trim();
    if (!title) return;
    const body = String(formData.get("body") ?? "").trim();
    const color = String(formData.get("color") ?? "amber");
    const rawPosX = Number(formData.get("posX"));
    const rawPosY = Number(formData.get("posY"));
    const posX = Number.isFinite(rawPosX) ? rawPosX : nextX;
    const posY = Number.isFinite(rawPosY) ? rawPosY : nextY;
    const resolved = await resolveProjectId(safeProjectId);
    if (!resolved) return;
    const auth = await requireProjectRole(resolved, "MEMBER");
    if (!auth.ok) return;

    await prisma.stickyNote.create({
      data: {
        projectId: resolved,
        title,
        body: body || null,
        color,
        posX,
        posY,
      },
    });

    revalidatePath(`/team/${safeTeamSlug}/project/${safeProjectId}/notes`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
            Sticky notes
          </div>
          <h1 className="accent-title text-2xl font-semibold">
            Capture loose ideas and follow-ups
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="chip">{notes.length} notes</span>
            <span className="chip">Quick capture</span>
            {!canEdit && <span className="chip">View only</span>}
          </div>
        </div>
      </div>

      {notes.length === 0 && (
        <div className="panel p-8 text-center">
          <div className="accent-title text-lg font-semibold">
            No notes yet
          </div>
          <p className="mt-2 text-sm text-muted">
            Add a sticky note to start capturing loose work.
          </p>
        </div>
      )}
      <NotesWorkspace
        notes={notes.map((note, index) => {
          const hasManualPosition =
            Number.isFinite(note.posX) &&
            Number.isFinite(note.posY) &&
            !(note.posX === 32 && note.posY === 32);
          const jitterX = (index % 3) * 8;
          const jitterY = (index % 2) * 10;
          return {
            ...note,
            posX: hasManualPosition ? note.posX : 8 + (index % 3) * 400 + jitterX,
            posY: hasManualPosition
              ? note.posY
              : 8 + Math.floor(index / 3) * 280 + jitterY,
            updatedAt: note.updatedAt.toISOString(),
          };
        })}
        colors={colors}
        createAction={createNote}
        nextX={nextX}
        nextY={nextY}
        canEdit={canEdit}
      />
    </div>
  );
}
