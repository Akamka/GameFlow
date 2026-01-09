"use client";

import { useMemo, useState } from "react";

type TaskItem = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  assigneeId: string | null;
  assigneeName: string | null;
};

type BoardViewProps = {
  tasks: TaskItem[];
  teamSlug: string;
  projectId: string;
  statusFilter?: string;
  priorityFilter?: string;
  assigneeFilter?: string;
  canEdit: boolean;
};

const columns = [
  { title: "Backlog", status: "BACKLOG" },
  { title: "Todo", status: "TODO" },
  { title: "In Progress", status: "IN_PROGRESS" },
  { title: "Review", status: "REVIEW" },
  { title: "Done", status: "DONE" },
];

const initials = (name?: string | null) => {
  if (!name) return "--";
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const second = parts[1]?.[0] ?? "";
  return (first + second).toUpperCase();
};

export function BoardView({
  tasks,
  teamSlug,
  projectId,
  statusFilter,
  priorityFilter,
  assigneeFilter,
  canEdit,
}: BoardViewProps) {
  const [items, setItems] = useState<TaskItem[]>(tasks);

  const filtered = useMemo(() => {
    return items.filter((task) => {
      if (statusFilter && statusFilter !== "ALL" && task.status !== statusFilter) {
        return false;
      }
      if (
        priorityFilter &&
        priorityFilter !== "ALL" &&
        task.priority !== priorityFilter
      ) {
        return false;
      }
      if (
        assigneeFilter &&
        assigneeFilter !== "ALL" &&
        task.assigneeId !== assigneeFilter
      ) {
        return false;
      }
      return true;
    });
  }, [items, statusFilter, priorityFilter, assigneeFilter]);

  async function patchTask(id: string, payload: Partial<TaskItem>) {
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  }

  async function createTask(status: string, title: string) {
    if (!title.trim()) return;
    const response = await fetch(`/api/projects/${projectId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, status }),
    });
    if (!response.ok) return;
    const data = await response.json();
    setItems((prev) => [data.data, ...prev]);
  }

  function onDragStart(event: React.DragEvent<HTMLDivElement>, id: string) {
    if (!canEdit) return;
    event.dataTransfer.setData("text/plain", id);
    event.dataTransfer.effectAllowed = "move";
  }

  async function onDrop(event: React.DragEvent<HTMLDivElement>, status: string) {
    if (!canEdit) return;
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    if (!id) return;
    setItems((prev) =>
      prev.map((task) => (task.id === id ? { ...task, status } : task))
    );
    await patchTask(id, { status });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      {columns.map((column) => {
        const columnTasks = filtered.filter(
          (task) => task.status === column.status
        );
        return (
          <div
            key={column.status}
            className="panel p-3"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => onDrop(event, column.status)}
          >
            <div className="flex items-center justify-between px-2 text-sm font-semibold">
              <span>{column.title}</span>
              <span className="text-xs text-muted">{columnTasks.length}</span>
            </div>
            <div className="mt-3 space-y-3">
              {columnTasks.length === 0 ? (
                <div className="panel-soft px-3 py-3 text-xs text-muted">
                  Drop tasks here.
                </div>
              ) : (
                columnTasks.map((task) => (
                  <div
                    key={task.id}
                    draggable={canEdit}
                    onDragStart={(event) => onDragStart(event, task.id)}
                    className="panel-soft space-y-2 px-3 py-3 text-sm"
                  >
                    <input
                      className="w-full bg-transparent text-sm font-medium outline-none"
                      value={task.title}
                      onChange={(event) => {
                        if (!canEdit) return;
                        setItems((prev) =>
                          prev.map((item) =>
                            item.id === task.id
                              ? { ...item, title: event.target.value }
                              : item
                          )
                        );
                      }}
                      onBlur={() => {
                        if (!canEdit) return;
                        patchTask(task.id, { title: task.title });
                      }}
                      readOnly={!canEdit}
                    />
                    <textarea
                      rows={2}
                      className="w-full resize-none bg-transparent text-xs text-muted outline-none"
                      value={task.description ?? ""}
                      placeholder="Add description"
                      onChange={(event) => {
                        if (!canEdit) return;
                        setItems((prev) =>
                          prev.map((item) =>
                            item.id === task.id
                              ? { ...item, description: event.target.value }
                              : item
                          )
                        );
                      }}
                      onBlur={() => {
                        if (!canEdit) return;
                        patchTask(task.id, { description: task.description ?? "" });
                      }}
                      readOnly={!canEdit}
                    />
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/20 text-[10px] font-semibold text-black">
                          {initials(task.assigneeName)}
                        </span>
                        {task.assigneeName ?? "Unassigned"}
                      </span>
                      <span className="rounded-full bg-accent-2 px-2 py-0.5 text-black">
                        {task.priority}
                      </span>
                    </div>
                  </div>
                ))
              )}
              {canEdit ? (
                <QuickAdd
                  status={column.status}
                  onCreate={(title) => createTask(column.status, title)}
                />
              ) : (
                <div className="panel-soft px-3 py-3 text-xs text-muted">
                  View only
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function QuickAdd({
  status,
  onCreate,
}: {
  status: string;
  onCreate: (title: string) => void;
}) {
  const [value, setValue] = useState("");

  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        onCreate(value);
        setValue("");
      }}
    >
      <input type="hidden" name="status" value={status} />
      <input
        name="title"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="w-full rounded-2xl border border-dashed border-border bg-transparent px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted focus:border-accent-2"
        placeholder="+ Quick add task"
      />
    </form>
  );
}
