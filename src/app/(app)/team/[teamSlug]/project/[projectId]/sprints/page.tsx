export default function SprintsPage() {
  return (
    <div className="space-y-4">
      <div className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mono text-xs uppercase tracking-wide text-muted">
              Sprint 5
            </div>
            <h1 className="accent-title text-xl font-semibold">
              Polish and performance
            </h1>
          </div>
          <div className="text-sm text-muted">May 4 - May 17</div>
        </div>
        <p className="mt-3 text-sm text-muted">
          Focus on stabilizing the core loop and unblocking launch marketing
          beats.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Sprint backlog</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>Controller haptics feedback</li>
            <li>Quest log copy updates</li>
            <li>Performance spikes audit</li>
          </ul>
        </div>
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">Sprint board snapshot</h2>
          <div className="mt-3 grid gap-2 text-sm text-muted">
            <div className="panel-soft flex items-center justify-between px-3 py-2">
              <span>In progress</span>
              <span>7</span>
            </div>
            <div className="panel-soft flex items-center justify-between px-3 py-2">
              <span>Review</span>
              <span>2</span>
            </div>
            <div className="panel-soft flex items-center justify-between px-3 py-2">
              <span>Blocked</span>
              <span>1</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

