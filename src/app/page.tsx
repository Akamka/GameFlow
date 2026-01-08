import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen text-foreground">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <div className="accent-title text-lg font-semibold tracking-tight">
          GameFlow
        </div>
        <nav className="flex items-center gap-4 text-sm text-muted">
          <Link className="hover:text-foreground" href="/login">
            Login
          </Link>
          <Link
            className="rounded-full bg-accent px-4 py-2 text-black hover:bg-accent-2"
            href="/team/demo/project/demo/dashboard"
          >
            Open Demo
          </Link>
        </nav>
      </header>
      <main className="mx-auto grid w-full max-w-6xl gap-10 px-6 pb-16 pt-10 md:grid-cols-2 md:items-center">
        <div className="space-y-6">
          <p className="mono text-sm uppercase tracking-[0.45em] text-muted">
            Game production control room
          </p>
          <h1 className="accent-title text-4xl font-semibold leading-tight md:text-5xl">
            One source of truth for epics, tasks, and sprints.
          </h1>
          <p className="text-base text-muted">
            GameFlow keeps your small team aligned with four synced views:
            Dashboard, Board, List, and Timeline. No auth yet, just scaffolding.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-black hover:bg-accent-2"
              href="/login"
            >
              Start onboarding
            </Link>
            <Link
              className="rounded-full border border-border px-5 py-2 text-sm text-foreground hover:border-accent-3"
              href="/team/demo/project/demo/dashboard"
            >
              View project shell
            </Link>
          </div>
        </div>
        <div className="panel p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm text-muted">
              <span>Project overview</span>
              <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700">
                Healthy
              </span>
            </div>
            <div className="space-y-2">
              <div className="accent-title text-lg">Studio Quest</div>
              <div className="h-2 w-full rounded-full bg-[rgba(245,242,236,0.12)]">
                <div className="h-2 w-2/3 rounded-full bg-accent-2" />
              </div>
              <div className="text-xs text-muted">
                64% done · 12 days left
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                { label: "In progress", value: "14" },
                { label: "Blocked", value: "3" },
                { label: "Due soon", value: "6" },
                { label: "Sprint day", value: "5/14" },
              ].map((item) => (
                <div key={item.label} className="panel-soft p-3">
                  <div className="text-muted">{item.label}</div>
                  <div className="accent-title text-lg">{item.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

