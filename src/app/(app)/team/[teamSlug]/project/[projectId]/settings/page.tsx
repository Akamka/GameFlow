const workflow = ["Backlog", "Todo", "In Progress", "Review", "Done"];

export default function SettingsPage() {
  return (
    <div className="space-y-4">
      <div className="panel p-5">
        <h1 className="accent-title text-xl font-semibold">Project settings</h1>
        <p className="mt-2 text-sm text-muted">
          Workflow configuration and progress defaults. Role editing will be
          gated by RBAC later.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Workflow columns</h2>
          <div className="mt-3 space-y-2 text-sm text-muted">
            {workflow.map((step) => (
              <div
                key={step}
                className="panel-soft flex items-center justify-between px-3 py-2"
              >
                <span>{step}</span>
                <button className="text-xs text-muted">Reorder</button>
              </div>
            ))}
          </div>
        </div>
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Progress rules</h2>
          <div className="mt-3 space-y-3 text-sm text-muted">
            <div className="panel-soft px-3 py-2">
              Default mode: Auto (subtasks)
            </div>
            <div className="panel-soft px-3 py-2">
              Review column enabled
            </div>
            <div className="panel-soft px-3 py-2">
              Notifications: due soon, blocked, mentions
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

