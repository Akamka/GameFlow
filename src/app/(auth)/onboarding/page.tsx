import Link from "next/link";

export default function OnboardingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Set up your workspace</h2>
        <p className="text-sm text-muted">
          Three steps: Team, Project, Invitations. This is a UI placeholder.
        </p>
      </div>
      <div className="space-y-3">
        <div className="h-2 w-full overflow-hidden rounded-full bg-[rgba(245,242,236,0.12)]">
          <div className="h-2 w-1/3 rounded-full bg-accent-2" />
        </div>
        <div className="grid gap-3 text-sm">
          <div className="panel-soft p-4">
            <div className="text-xs uppercase tracking-wide text-muted">
              Step 1
            </div>
            <div>Create team</div>
          </div>
          <div className="panel-soft p-4">
            <div className="text-xs uppercase tracking-wide text-muted">
              Step 2
            </div>
            <div>Set up project</div>
          </div>
          <div className="panel-soft p-4">
            <div className="text-xs uppercase tracking-wide text-muted">
              Step 3
            </div>
            <div>Invite teammates</div>
          </div>
        </div>
      </div>
      <Link
        className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
        href="/team/demo/project/demo/dashboard"
      >
        Enter the app
      </Link>
    </div>
  );
}

