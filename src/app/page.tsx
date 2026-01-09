import Link from "next/link";

const highlights = [
  {
    title: "Dashboard",
    text: "Health, velocity, and workload in a single snapshot.",
  },
  {
    title: "Board",
    text: "Drag tasks through status lanes with quick edits.",
  },
  {
    title: "List",
    text: "Filter, sort, and update tasks without losing flow.",
  },
  {
    title: "Timeline",
    text: "Mini-gantt to catch collisions before they happen.",
  },
];

const steps = [
  "Create a team and project",
  "Capture epics and tasks",
  "Plan sprints and deliver",
];

export default function Home() {
  return (
    <div className="min-h-screen text-foreground">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-accent text-black">
            GF
          </div>
          <div className="accent-title text-lg font-semibold tracking-tight">
            GameFlow
          </div>
        </div>
        <nav className="flex items-center gap-4 text-sm text-muted">
          <Link className="hover:text-foreground" href="/login">
            Login
          </Link>
          <Link
            className="rounded-full bg-accent px-4 py-2 text-black hover:bg-accent-2"
            href="/register"
          >
            Get started
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 pb-16 pt-6">
        <section className="grid gap-10 md:grid-cols-[minmax(0,1.1fr),minmax(0,0.9fr)] md:items-center">
          <div className="space-y-6">
            <p className="mono text-sm uppercase tracking-[0.45em] text-muted">
              Game production control room
            </p>
            <h1 className="accent-title text-4xl font-semibold leading-tight md:text-5xl">
              One shared surface for epics, tasks, and sprints.
            </h1>
            <p className="text-base text-muted">
              GameFlow keeps small teams aligned with four synced views. Move
              fast, keep context, and ship without chaos.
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
                href="/register"
              >
                Create account
              </Link>
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-muted">
              <span className="chip">Small teams 3-10</span>
              <span className="chip">Realtime ready</span>
              <span className="chip">Team onboarding</span>
            </div>
          </div>

          <div className="panel relative overflow-hidden p-6">
            <div className="absolute -right-12 top-10 h-48 w-48 rounded-full bg-accent/20 blur-3xl" />
            <div className="absolute -left-10 bottom-6 h-40 w-40 rounded-full bg-accent-3/20 blur-3xl" />
            <div className="relative space-y-4">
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
                  64% done - 12 days left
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
        </section>

        <section className="mt-12 grid gap-4 md:grid-cols-4">
          {highlights.map((card) => (
            <div key={card.title} className="panel-soft p-4">
              <div className="accent-title text-base font-semibold">
                {card.title}
              </div>
              <p className="mt-2 text-sm text-muted">{card.text}</p>
            </div>
          ))}
        </section>

        <section className="mt-12 grid gap-6 md:grid-cols-[minmax(0,1fr),minmax(0,1fr)]">
          <div className="panel p-6">
            <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
              Workflow
            </div>
            <h2 className="accent-title mt-2 text-2xl font-semibold">
              A shared language for your entire studio.
            </h2>
            <p className="mt-3 text-sm text-muted">
              Keep epics, tasks, and milestones in sync. Progress rolls up
              automatically, so you can focus on delivery.
            </p>
            <div className="mt-6 grid gap-3 text-sm">
              {[
                "Epics and milestones stay connected.",
                "Sprint planning without the noise.",
                "Progress auto-calculates from subtasks.",
              ].map((item) => (
                <div key={item} className="panel-soft px-4 py-3">
                  {item}
                </div>
              ))}
            </div>
          </div>
          <div className="panel p-6">
            <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
              How it works
            </div>
            <h2 className="accent-title mt-2 text-2xl font-semibold">
              Launch in three clear steps.
            </h2>
            <p className="mt-3 text-sm text-muted">
              Start with onboarding, then iterate with momentum. Everything
              else layers in as you grow.
            </p>
            <div className="mt-6 space-y-3 text-sm">
              {steps.map((step, index) => (
                <div key={step} className="panel-soft flex items-center gap-3 px-4 py-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-black">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-[rgba(245,242,236,0.06)] px-6 py-6">
          <div>
            <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
              Ready
            </div>
            <div className="accent-title text-2xl font-semibold">
              Build your first workspace.
            </div>
          </div>
          <div className="flex gap-3">
            <Link
              className="rounded-full border border-border px-4 py-2 text-sm text-foreground hover:border-accent-3"
              href="/login"
            >
              Sign in
            </Link>
            <Link
              className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
              href="/register"
            >
              Create account
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
