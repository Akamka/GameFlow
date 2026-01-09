"use client";

import { useState } from "react";

type ColorOption = {
  value: string;
  label: string;
};

type NotesCreateModalProps = {
  action: (formData: FormData) => void;
  colors: ColorOption[];
  nextX: number;
  nextY: number;
};

export function NotesCreateModal({
  action,
  colors,
  nextX,
  nextY,
}: NotesCreateModalProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
      >
        Add note
      </button>

      {open && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="panel relative w-full max-w-xl p-6 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
                  New note
                </div>
                <div className="accent-title text-xl font-semibold">
                  Add a sticky
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
              >
                Close
              </button>
            </div>

            <form
              action={action}
              onSubmit={() => setOpen(false)}
              className="mt-6 space-y-4"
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
                  rows={4}
                  className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.08)] px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
                  placeholder="What needs attention?"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full border border-border px-4 py-2 text-sm text-foreground hover:border-accent-2 hover:text-accent-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
                >
                  Create note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
