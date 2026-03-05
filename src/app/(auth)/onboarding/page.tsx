import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { slugify } from "@/lib/slug";

type OnboardingPageProps = {
  searchParams?: Promise<{ error?: string }>;
};

export default async function OnboardingPage({
  searchParams,
}: OnboardingPageProps) {
  const params = (await searchParams) ?? {};
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.emailVerifiedAt) {
    redirect(`/verify?email=${encodeURIComponent(user.email)}`);
  }

  async function createWorkspace(formData: FormData) {
    "use server";
    const teamName = String(formData.get("teamName") ?? "").trim();
    const projectName = String(formData.get("projectName") ?? "").trim();
    const projectDescription = String(
      formData.get("projectDescription") ?? ""
    ).trim();

    if (!teamName || !projectName) {
      redirect("/onboarding?error=missing");
    }

    const baseSlug = slugify(teamName) || "team";
    let slug = baseSlug;
    let counter = 1;
    while (await prisma.team.findUnique({ where: { slug } })) {
      counter += 1;
      slug = `${baseSlug}-${counter}`;
    }

    const team = await prisma.team.create({
      data: {
        name: teamName,
        slug,
      },
    });

    await prisma.teamMember.create({
      data: {
        teamId: team.id,
        userId: user.id,
        role: "OWNER",
      },
    });

    const project = await prisma.project.create({
      data: {
        teamId: team.id,
        name: projectName,
        description: projectDescription || null,
        status: "ACTIVE",
        defaultSprintLength: 14,
      },
    });

    redirect(`/team/${team.slug}/project/${project.id}/dashboard`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Set up your workspace</h2>
        <p className="text-sm text-muted">
          Create your first team and project.
        </p>
      </div>
      <form action={createWorkspace} className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Team name
          </label>
          <input
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="Studio name"
            name="teamName"
            required
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Project name
          </label>
          <input
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="Game title"
            name="projectName"
            required
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Project description
          </label>
          <textarea
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="What are you shipping?"
            name="projectDescription"
            rows={3}
          />
        </div>
        {params.error && (
          <div className="text-xs text-rose-200">
            {params.error === "missing" && "Fill in the required fields."}
          </div>
        )}
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
        >
          Create workspace
        </button>
      </form>
    </div>
  );
}
