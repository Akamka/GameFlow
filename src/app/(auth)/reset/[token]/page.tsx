import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";

type ResetPageProps = {
  params: Promise<{ token: string }>;
  searchParams?: { error?: string };
};

export default async function ResetPage({
  params,
  searchParams,
}: ResetPageProps) {
  const { token } = await params;
  const now = new Date();
  const record = await prisma.passwordResetToken.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!record || record.consumedAt || record.expiresAt < now) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold">Reset link expired</h2>
          <p className="text-sm text-muted">
            Request a new password reset link to continue.
          </p>
        </div>
        <Link
          className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
          href="/forgot"
        >
          Request new link
        </Link>
      </div>
    );
  }

  async function resetAction(formData: FormData) {
    "use server";
    const password = String(formData.get("password") ?? "");
    const confirm = String(formData.get("confirm") ?? "");
    if (!password || password.length < 8 || password !== confirm) {
      redirect(`/reset/${token}?error=invalid`);
    }

    const fresh = await prisma.passwordResetToken.findUnique({
      where: { token },
    });
    if (!fresh || fresh.consumedAt || fresh.expiresAt < new Date()) {
      redirect("/forgot?error=invalid");
    }

    const passwordHash = await hashPassword(password);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      }),
      prisma.passwordResetToken.deleteMany({
        where: { userId: record.userId, id: { not: record.id } },
      }),
      prisma.authSession.deleteMany({ where: { userId: record.userId } }),
    ]);

    redirect("/login?reset=1");
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Choose a new password</h2>
        <p className="text-sm text-muted">
          Set a new password for {record.user.email}.
        </p>
      </div>
      {searchParams?.error && (
        <div className="text-xs text-rose-200">
          Use at least 8 characters and confirm the same password.
        </div>
      )}
      <form action={resetAction} className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            New password
          </label>
          <input
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="********"
            type="password"
            name="password"
            required
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Confirm password
          </label>
          <input
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="********"
            type="password"
            name="confirm"
            required
          />
        </div>
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
        >
          Update password
        </button>
      </form>
      <div className="text-xs text-muted">
        Remembered your password?{" "}
        <Link className="text-foreground underline" href="/login">
          Back to login
        </Link>
      </div>
    </div>
  );
}
