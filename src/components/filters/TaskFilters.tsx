type Option = {
  label: string;
  value: string;
};

import Link from "next/link";

type AssigneeOption = {
  label: string;
  value: string;
};

type TaskFiltersProps = {
  actionUrl: string;
  query?: string;
  status?: string;
  priority?: string;
  assignee?: string;
  due?: string;
  showSearch?: boolean;
  showStatus?: boolean;
  showPriority?: boolean;
  showAssignee?: boolean;
  showDue?: boolean;
  assignees?: AssigneeOption[];
};

const statuses: Option[] = [
  { label: "All statuses", value: "ALL" },
  { label: "Backlog", value: "BACKLOG" },
  { label: "Todo", value: "TODO" },
  { label: "In progress", value: "IN_PROGRESS" },
  { label: "Review", value: "REVIEW" },
  { label: "Done", value: "DONE" },
  { label: "Blocked", value: "BLOCKED" },
];

const priorities: Option[] = [
  { label: "All priorities", value: "ALL" },
  { label: "P0", value: "P0" },
  { label: "P1", value: "P1" },
  { label: "P2", value: "P2" },
  { label: "P3", value: "P3" },
];

const dueRanges: Option[] = [
  { label: "Any due", value: "ALL" },
  { label: "Due in 3 days", value: "3d" },
  { label: "Overdue", value: "overdue" },
  { label: "No due date", value: "none" },
];

export function TaskFilters({
  actionUrl,
  query,
  status,
  priority,
  assignee,
  due,
  showSearch = false,
  showStatus = false,
  showPriority = false,
  showAssignee = false,
  showDue = false,
  assignees = [],
}: TaskFiltersProps) {
  return (
    <form
      method="get"
      className="panel flex flex-wrap items-center gap-3 p-4 text-sm"
    >
      <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
        Filters
      </div>
      {showSearch ? (
        <input
          name="q"
          defaultValue={query ?? ""}
          placeholder="Search title"
          className="min-w-[180px] rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-3 py-2 text-xs text-foreground outline-none placeholder:text-muted focus:border-accent-2"
        />
      ) : null}
      {showStatus ? (
        <select
          name="status"
          defaultValue={status ?? "ALL"}
          className="select-dark rounded-xl border border-border px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
        >
          {statuses.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : null}
      {showPriority ? (
        <select
          name="priority"
          defaultValue={priority ?? "ALL"}
          className="select-dark rounded-xl border border-border px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
        >
          {priorities.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : null}
      {showAssignee ? (
        <select
          name="assignee"
          defaultValue={assignee ?? "ALL"}
          className="select-dark rounded-xl border border-border px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
        >
          <option value="ALL">All assignees</option>
          {assignees.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : null}
      {showDue ? (
        <select
          name="due"
          defaultValue={due ?? "ALL"}
          className="select-dark rounded-xl border border-border px-3 py-2 text-xs text-foreground outline-none focus:border-accent-2"
        >
          {dueRanges.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : null}
      <button
        type="submit"
        className="rounded-full bg-accent px-3 py-2 text-xs font-semibold text-black hover:bg-accent-2"
      >
        Apply
      </button>
      <Link
        className="rounded-full border border-border px-3 py-2 text-xs text-foreground hover:border-accent-3"
        href={actionUrl}
      >
        Clear
      </Link>
    </form>
  );
}
