import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getNotesForProject, normalizeParam, resolveProjectId } from "@/lib/data";
import { NotesBoard } from "@/components/notes/NotesBoard";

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
  const safeProjectId = normalizeParam(projectId, "demo");
  const safeTeamSlug = normalizeParam(teamSlug, "demo");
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
    const resolvedProjectId = await resolveProjectId(safeProjectId);
    if (!resolvedProjectId) return;

    await prisma.stickyNote.create({
      data: {
        projectId: resolvedProjectId,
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
          </div>
        </div>
      </div>

      <form
        action={createNote}
        className="panel space-y-4 p-4 text-sm"
      >
        <input type="hidden" name="posX" value={nextX} />
        <input type="hidden" name="posY" value={nextY} />
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr),140px]">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Title
            </label>
            <input
              name="title"
              required
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.08)] px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
              placeholder="Quick note title"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Color
            </label>
            <select
              name="color"
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.08)] px-3 py-2 text-sm text-foreground outline-none focus:border-accent-2"
              defaultValue="amber"
            >
              {colors.map((color) => (
                <option key={color.value} value={color.value}>
                  {color.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Body
          </label>
          <textarea
            name="body"
            rows={3}
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.08)] px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="What needs attention?"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
        >
          Add note
        </button>
      </form>

      {notes.length === 0 ? (
        <div className="panel p-8 text-center">
          <div className="accent-title text-lg font-semibold">
            No notes yet
          </div>
          <p className="mt-2 text-sm text-muted">
            Add a sticky note to start capturing loose work.
          </p>
        </div>
      ) : (
        <NotesBoard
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
        />
      )}
    </div>
  );
}
