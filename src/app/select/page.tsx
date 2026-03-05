import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getTeamsWithProjectsForUser } from "@/lib/data";

const formatRole = (role: string) =>
  `${role.slice(0, 1)}${role.slice(1).toLowerCase()}`;

export default async function SelectProjectPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.emailVerifiedAt) {
    redirect(`/verify?email=${encodeURIComponent(user.email)}`);
  }
  const memberships = await getTeamsWithProjectsForUser(user.id);

  return (
    <div className="min-h-screen px-6 py-12 lg:px-16">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div className="panel p-8">
            <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
              Workspace switcher
            </div>
            <h1 className="accent-title mt-4 text-3xl font-semibold lg:text-4xl">
              Pick the team and project you want to run today.
            </h1>
            <p className="mt-4 text-sm text-muted lg:text-base">
              GameFlow keeps your releases, sprints, and tasks in one place. You
              can belong to multiple studios and jump between projects without
              losing your context.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <span className="chip">Demo user</span>
              <span className="chip">Multi-team ready</span>
              <span className="chip">Switch in one click</span>
            </div>
          </div>
          <div className="panel-soft p-6 lg:p-8">
            <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
              Quick actions
            </div>
            <div className="mt-5 space-y-4 text-sm">
              <div className="panel-soft flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-semibold text-foreground">
                    Create a new team
                  </div>
                  <div className="text-xs text-muted">
                    Stubbed flow for now
                  </div>
                </div>
                <Link
                  href="/onboarding"
                  className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2"
                >
                  Start
                </Link>
              </div>
              <div className="panel-soft flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-semibold text-foreground">
                    Invite teammates
                  </div>
                  <div className="text-xs text-muted">
                    Share a join link later
                  </div>
                </div>
                <button className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2">
                  Soon
                </button>
              </div>
              <div className="panel-soft flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-semibold text-foreground">
                    Explore templates
                  </div>
                  <div className="text-xs text-muted">
                    Use a launch checklist
                  </div>
                </div>
                <button className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:border-accent-2 hover:text-accent-2">
                  Soon
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6">
          {memberships.map((membership) => (
            <section key={membership.team.id} className="panel p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="mono text-xs uppercase tracking-[0.4em] text-muted">
                    Team
                  </div>
                  <div className="accent-title mt-2 text-2xl font-semibold">
                    {membership.team.name}
                  </div>
                  <div className="text-xs text-muted">
                    {membership.team.slug}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="chip">{formatRole(membership.role)}</span>
                  <span className="chip">
                    {membership.team.projects.length} projects
                  </span>
                </div>
              </div>
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {membership.team.projects.map((project) => (
                  <Link
                    key={project.id}
                    href={`/team/${membership.team.slug}/project/${project.id}/dashboard`}
                    className="group rounded-2xl border border-border bg-[rgba(245,242,236,0.04)] p-5 transition hover:-translate-y-1 hover:border-accent-2 hover:shadow-[0_24px_45px_-35px_rgba(103,232,249,0.8)]"
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-muted">
                        {project.status.toLowerCase()}
                      </div>
                      <div className="text-xs text-muted">
                        {project.defaultSprintLength}d sprints
                      </div>
                    </div>
                    <div className="mt-3 text-lg font-semibold text-foreground">
                      {project.name}
                    </div>
                    <div className="mt-2 text-sm text-muted">
                      {project.description || "No description yet."}
                    </div>
                    <div className="mt-4 flex items-center gap-2 text-xs text-accent-2">
                      Open project
                      <span className="text-muted">→</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
          {memberships.length === 0 && (
            <div className="panel p-8 text-center">
              <div className="accent-title text-2xl font-semibold">
                No teams yet
              </div>
              <p className="mt-3 text-sm text-muted">
                Create your first team to start managing releases.
              </p>
              <Link
                href="/onboarding"
                className="mt-6 inline-flex rounded-full bg-accent px-5 py-2 text-sm text-black hover:bg-accent-2"
              >
                Start onboarding
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
