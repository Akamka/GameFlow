import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  clearSession,
  createSession,
  getSessionUser,
  hashPassword,
} from "@/lib/auth";

type InviteAcceptPageProps = {
  params: Promise<{ token: string }>;
  searchParams?: Promise<{ error?: string }>;
};

export default async function InviteAcceptPage({
  params,
  searchParams,
}: InviteAcceptPageProps) {
  const query = (await searchParams) ?? {};
  const { token } = await params;
  const invite = await prisma.invite.findUnique({
    where: { token },
    include: {
      team: { include: { projects: { orderBy: { createdAt: "asc" } } } },
    },
  });

  if (!invite || invite.acceptedAt) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold">Invite expired</h2>
          <p className="text-sm text-muted">
            This invite link is no longer valid.
          </p>
        </div>
        <Link
          className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
          href="/login"
        >
          Back to login
        </Link>
      </div>
    );
  }

  const sessionUser = await getSessionUser();
  const existingUser = sessionUser
    ? null
    : await prisma.user.findUnique({
        where: { email: invite.email.toLowerCase() },
      });

  async function signOutAction() {
    "use server";
    await clearSession();
    redirect(`/invite/${token}`);
  }

  async function acceptInviteAction(formData: FormData) {
    "use server";
    const freshInvite = await prisma.invite.findUnique({
      where: { token },
      include: {
        team: { include: { projects: { orderBy: { createdAt: "asc" } } } },
      },
    });
    if (!freshInvite || freshInvite.acceptedAt) {
      redirect("/invite/" + token + "?error=invalid");
    }

    let user = await getSessionUser();
    if (user && user.email.toLowerCase() !== freshInvite.email.toLowerCase()) {
      redirect("/invite/" + token + "?error=mismatch");
    }
    if (!user) {
      const name = String(formData.get("name") ?? "").trim();
      const password = String(formData.get("password") ?? "");
      if (!name || !password) {
        redirect("/invite/" + token + "?error=missing");
      }

      const existing = await prisma.user.findUnique({
        where: { email: freshInvite.email.toLowerCase() },
      });
      if (existing) {
        redirect("/login?error=invite");
      }

      const passwordHash = await hashPassword(password);
      user = await prisma.user.create({
        data: {
          name,
          email: freshInvite.email.toLowerCase(),
          passwordHash,
          emailVerifiedAt: new Date(),
        },
      });
      await createSession(user.id);
    } else if (!user.emailVerifiedAt) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() },
      });
    }

    await prisma.teamMember.upsert({
      where: { teamId_userId: { teamId: freshInvite.teamId, userId: user.id } },
      update: { role: freshInvite.role },
      create: {
        teamId: freshInvite.teamId,
        userId: user.id,
        role: freshInvite.role,
      },
    });

    await prisma.invite.update({
      where: { id: freshInvite.id },
      data: { acceptedAt: new Date() },
    });

    const firstProject = freshInvite.team.projects[0];
    if (firstProject) {
      redirect(
        `/team/${freshInvite.team.slug}/project/${firstProject.id}/dashboard`
      );
    }

    redirect("/select");
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">You are invited</h2>
        <p className="text-sm text-muted">
          Join {invite.team.name} as {invite.role.toLowerCase()}.
        </p>
      </div>
      {query.error && (
        <div className="text-xs text-rose-200">
          {query.error === "missing" && "Fill in all required fields."}
          {query.error === "invalid" && "Invite is no longer valid."}
          {query.error === "mismatch" &&
            "Sign in with the invited email."}
        </div>
      )}
      {sessionUser ? (
        <div className="space-y-4">
          {sessionUser.email.toLowerCase() !== invite.email.toLowerCase() ? (
            <div className="panel-soft px-4 py-3 text-xs text-muted">
              You are signed in as {sessionUser.email}. Sign out to continue
              with {invite.email}.
            </div>
          ) : (
            <form action={acceptInviteAction} className="space-y-3">
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
              >
                Accept invite
              </button>
            </form>
          )}
          <form action={signOutAction}>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:border-accent-2 hover:text-accent-2"
            >
              Sign out
            </button>
          </form>
        </div>
      ) : existingUser ? (
        <div className="space-y-4">
          <div className="panel-soft px-4 py-3 text-xs text-muted">
            An account already exists for {invite.email}. Please sign in to
            accept the invite.
          </div>
          {!existingUser.emailVerifiedAt && (
            <div className="panel-soft px-4 py-3 text-xs text-muted">
              Verify {invite.email} to continue.{" "}
              <Link
                className="text-foreground underline"
                href={`/verify?email=${encodeURIComponent(invite.email)}`}
              >
                Send verification link
              </Link>
            </div>
          )}
          <Link
            className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
            href="/login"
          >
            Sign in
          </Link>
        </div>
      ) : (
        <form action={acceptInviteAction} className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Name
            </label>
            <input
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
              placeholder="Your name"
              name="name"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Email
            </label>
            <input
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none"
              value={invite.email}
              readOnly
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-muted">
              Password
            </label>
            <input
              className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
              placeholder="********"
              type="password"
              name="password"
              required
            />
          </div>
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
          >
            Create account and join
          </button>
        </form>
      )}
      <div className="text-xs text-muted">
        Already have an account?{" "}
        <Link className="text-foreground underline" href="/login">
          Sign in
        </Link>
      </div>
    </div>
  );
}
