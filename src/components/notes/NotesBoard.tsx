"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";

type Note = {
  id: string;
  title: string;
  body: string | null;
  color: string;
  posX: number;
  posY: number;
  updatedAt: string;
};

type ColorOption = {
  value: string;
  label: string;
  bg: string;
};

type NotesBoardProps = {
  notes: Note[];
  colors: ColorOption[];
  snapEnabled?: boolean;
  canEdit?: boolean;
};

type DragState = {
  id: string;
  offsetX: number;
  offsetY: number;
};

type Rect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type NotesBoardHandle = {
  autoLayout: () => void;
};

function formatDate(dateIso: string) {
  return new Date(dateIso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function hashTilt(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  const variant = Math.abs(hash) % 5;
  if (variant === 0) return "-rotate-2";
  if (variant === 1) return "-rotate-1";
  if (variant === 2) return "rotate-1";
  if (variant === 3) return "rotate-2";
  return "rotate-0";
}

export const NotesBoard = forwardRef<NotesBoardHandle, NotesBoardProps>(
  function NotesBoard({ notes, colors, snapEnabled, canEdit }, ref) {
  const [items, setItems] = useState<Note[]>(notes);
  const [drag, setDrag] = useState<DragState | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();

  const snapshotRef = useRef<Record<string, Note>>({});
  const cardWidth = 320;
  const cardHeight = 220;
  const gapX = 40;
  const gapY = 40;
  const snapX = cardWidth + gapX;
  const snapY = cardHeight + gapY;
  const gridColumns = 3;
  const baseBoardHeight = 560;
  const boardPadding = 24;
  const snapActive = snapEnabled ?? true;
  const allowEdit = canEdit ?? true;
  useEffect(() => {
    setItems(notes);
  }, [notes]);

  const colorMap = useMemo(() => {
    return new Map(colors.map((color) => [color.value, color.bg]));
  }, [colors]);

  async function patchNote(id: string, payload: Partial<Note>) {
    const response = await fetch(`/api/notes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const fallback = snapshotRef.current[id];
      if (fallback) {
        setItems((prev) =>
          prev.map((note) => (note.id === id ? fallback : note))
        );
      }
      return;
    }
    const updatedAt = new Date().toISOString();
    setItems((prev) =>
      prev.map((note) => (note.id === id ? { ...note, updatedAt } : note))
    );
  }

  async function deleteNote(id: string) {
    const previous = items;
    setItems((prev) => prev.filter((note) => note.id !== id));
    try {
      const response = await fetch(`/api/notes/${id}`, { method: "DELETE" });
      if (!response.ok) {
        setItems(previous);
        return;
      }
      router.refresh();
    } catch {
      setItems(previous);
    }
  }

  function handlePointerDown(
    event: React.PointerEvent<HTMLDivElement>,
    id: string
  ) {
    if (!allowEdit) return;
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    const note = items.find((item) => item.id === id);
    if (!note) return;

    const offsetX = event.clientX - rect.left - note.posX;
    const offsetY = event.clientY - rect.top - note.posY;
    snapshotRef.current[id] = note;
    setDrag({ id, offsetX, offsetY });
    boardRef.current?.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!drag || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    const nextX = Math.max(0, event.clientX - rect.left - drag.offsetX);
    const nextY = Math.max(0, event.clientY - rect.top - drag.offsetY);
    const snappedX = snapActive
      ? Math.round(nextX / snapX) * snapX
      : Math.round(nextX);
    const snappedY = snapActive
      ? Math.round(nextY / snapY) * snapY
      : Math.round(nextY);

    setItems((prev) =>
      prev.map((note) =>
        note.id === drag.id ? { ...note, posX: snappedX, posY: snappedY } : note
      )
    );
  }

  async function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (!drag) return;
    boardRef.current?.releasePointerCapture(event.pointerId);
    const note = items.find((item) => item.id === drag.id);
    if (!note) {
      setDrag(null);
      return;
    }
    if (allowEdit) {
      await patchNote(note.id, { posX: note.posX, posY: note.posY });
    }
    setDrag(null);
  }

  function rectsOverlap(a: Rect, b: Rect) {
    return (
      a.left < b.right &&
      a.right > b.left &&
      a.top < b.bottom &&
      a.bottom > b.top
    );
  }

  function findOpenSpot(noteId: string) {
    const padding = 18;
    const stepX = snapX;
    const stepY = snapY;
    const existing: Rect[] = items
      .filter((note) => note.id !== noteId)
      .map((note) => ({
        left: Number.isFinite(note.posX) ? note.posX : 0,
        top: Number.isFinite(note.posY) ? note.posY : 0,
        right:
          (Number.isFinite(note.posX) ? note.posX : 0) + cardWidth + padding,
        bottom:
          (Number.isFinite(note.posY) ? note.posY : 0) + cardHeight + padding,
      }));

    for (let y = 8; y < 2000; y += stepY) {
      for (let x = 8; x < 2000; x += stepX) {
        const candidate: Rect = {
          left: x,
          top: y,
          right: x + cardWidth + padding,
          bottom: y + cardHeight + padding,
        };
        const hits = existing.some((rect) => rectsOverlap(rect, candidate));
        if (!hits) {
          return { x, y };
        }
      }
    }
    return { x: 8, y: 8 };
  }

  function normalizeLayout() {
    const columns = 3;
    const positioned = items.map((note, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      return {
        ...note,
        posX: 8 + col * snapX,
        posY: 8 + row * snapY,
      };
    });
    setItems(positioned);
    positioned.forEach((note) => {
      patchNote(note.id, { posX: note.posX, posY: note.posY });
    });
  }

  useImperativeHandle(ref, () => ({ autoLayout: normalizeLayout }), [items]);

  return (
    <div
      ref={boardRef}
      className="relative select-none rounded-3xl border border-border bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.08),_transparent_60%)] p-6"
      style={{
        minHeight: Math.max(
          baseBoardHeight,
          (Math.ceil(items.length / gridColumns) || 1) * snapY + boardPadding
        ),
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {items.map((note, index) => {
        const colorClass =
          colorMap.get(note.color) ?? "bg-amber-200 text-amber-900";
        const tilt = hashTilt(note.id);
        const left = Number.isFinite(note.posX) ? note.posX : 8;
        const top = Number.isFinite(note.posY) ? note.posY : 8;
        return (
          <div
            key={note.id}
            className={`absolute w-80 max-w-[86vw] rounded-3xl p-4 shadow-[0_28px_60px_-35px_rgba(0,0,0,0.85)] transition-transform hover:-translate-y-1 ${colorClass} ${tilt}`}
            style={{ left, top }}
          >
            <div className="absolute right-4 top-4 h-3 w-3 rounded-full bg-black/30" />
            <div className="absolute right-6 top-6 h-1.5 w-1.5 rounded-full bg-white/40" />
            <div className="absolute left-4 top-4 h-2 w-10 rounded-full bg-black/10" />
            <div
              className="cursor-grab text-xs uppercase tracking-[0.3em] text-black/50"
              onPointerDown={(event) => handlePointerDown(event, note.id)}
            >
              {allowEdit ? "Drag" : "View"}
            </div>
            <div className="mt-3 space-y-2">
              <input
                value={note.title}
                onFocus={() => {
                  snapshotRef.current[note.id] = note;
                }}
                onChange={(event) => {
                  if (!allowEdit) return;
                  setItems((prev) =>
                    prev.map((item) =>
                      item.id === note.id
                        ? { ...item, title: event.target.value }
                        : item
                    )
                  );
                }}
                onBlur={() => {
                  if (!allowEdit) return;
                  const trimmed = note.title.trim() || "Untitled";
                  setItems((prev) =>
                    prev.map((item) =>
                      item.id === note.id ? { ...item, title: trimmed } : item
                    )
                  );
                  patchNote(note.id, { title: trimmed });
                }}
                readOnly={!allowEdit}
                className="w-full bg-transparent text-base font-semibold outline-none placeholder:text-black/60"
              />
              <textarea
                rows={4}
                value={note.body ?? ""}
                onFocus={() => {
                  snapshotRef.current[note.id] = note;
                }}
                onChange={(event) => {
                  if (!allowEdit) return;
                  setItems((prev) =>
                    prev.map((item) =>
                      item.id === note.id
                        ? { ...item, body: event.target.value }
                        : item
                    )
                  );
                }}
                onBlur={() => {
                  if (!allowEdit) return;
                  patchNote(note.id, { body: note.body ?? "" });
                }}
                readOnly={!allowEdit}
                className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-black/60"
                placeholder="Add details"
              />
            </div>
            <div className="mt-4 flex items-center justify-between text-xs">
              <select
                value={note.color}
                onFocus={() => {
                  snapshotRef.current[note.id] = note;
                }}
                onChange={(event) => {
                  if (!allowEdit) return;
                  const nextColor = event.target.value;
                  setItems((prev) =>
                    prev.map((item) =>
                      item.id === note.id ? { ...item, color: nextColor } : item
                    )
                  );
                  patchNote(note.id, { color: nextColor });
                }}
                disabled={!allowEdit}
                className="rounded-full border border-black/10 bg-white/30 px-2 py-1"
              >
                {colors.map((color) => (
                  <option key={color.value} value={color.value}>
                    {color.label}
                  </option>
                ))}
              </select>
              {allowEdit && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Delete this note?")) {
                      deleteNote(note.id);
                    }
                  }}
                  className="rounded-full bg-black/20 px-3 py-1 text-xs font-semibold hover:bg-black/30"
                >
                  Delete
                </button>
              )}
            </div>
            <div className="mt-3 text-[10px] uppercase tracking-[0.25em] text-black/50">
              Updated {formatDate(note.updatedAt)}
            </div>
          </div>
        );
      })}
    </div>
  );
});
