"use client";

import { useRef, useState } from "react";
import { NotesBoard, type NotesBoardHandle } from "@/components/notes/NotesBoard";
import { NotesCreateModal } from "@/components/notes/NotesCreateModal";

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

type NotesWorkspaceProps = {
  notes: Note[];
  colors: ColorOption[];
  createAction: (formData: FormData) => void;
  nextX: number;
  nextY: number;
  canEdit: boolean;
};

export function NotesWorkspace({
  notes,
  colors,
  createAction,
  nextX,
  nextY,
  canEdit,
}: NotesWorkspaceProps) {
  const boardRef = useRef<NotesBoardHandle>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {canEdit && (
          <NotesCreateModal
            action={createAction}
            colors={colors.map((color) => ({
              value: color.value,
              label: color.label,
            }))}
            nextX={nextX}
            nextY={nextY}
          />
        )}
        <button
          type="button"
          onClick={() => setSnapEnabled((prev) => !prev)}
          className={`rounded-full border px-4 py-2 text-sm ${
            snapEnabled
              ? "border-black/40 bg-black/10 text-black"
              : "border-black/20 bg-white/40 text-black"
          }`}
        >
          Snap {snapEnabled ? "On" : "Off"}
        </button>
        <button
          type="button"
          onClick={() => boardRef.current?.autoLayout()}
          className="rounded-full border border-black/30 bg-white/40 px-4 py-2 text-sm text-black"
        >
          Auto layout
        </button>
        {!canEdit && (
          <span className="chip">View only</span>
        )}
      </div>
      <NotesBoard
        ref={boardRef}
        notes={notes}
        colors={colors}
        snapEnabled={snapEnabled}
        canEdit={canEdit}
      />
    </div>
  );
}
