import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createEmailVerificationToken, createSession } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";

type VerifyPageProps = {
  searchParams?: Promise<{
    token?: string;
    email?: string;
    error?: string;
    sent?: string;
    next?: string;
  }>;
};

const normalizeParam = (value: string | undefined) =>
  typeof value === "string" ? value.trim() : "";

export default async function VerifyPage({ searchParams }: VerifyPageProps) {
  const params = (await searchParams) ?? {};
  const token = normalizeParam(params.token);
  const email = normalizeParam(params.email).toLowerCase();
  const now = new Date();
  const nextParam = normalizeParam(params.next);
  const safeNext =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/select";

  if (token) {
    const record = await prisma.emailVerificationToken.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!record || record.consumedAt || record.expiresAt < now) {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-semibold">Invalid link</h2>
            <p className="text-sm text-muted">
              This verification link is no longer valid.
            </p>
          </div>
          <Link
            className="inline-flex w-full items-center justify-center rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:border-accent-2 hover:text-accent-2"
            href="/verify"
          >
            Request a new link
          </Link>
          <Link
            className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
            href="/login"
          >
            Back to login
          </Link>
        </div>
      );
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: record.user.emailVerifiedAt ?? now },
      }),
      prisma.emailVerificationToken.update({
        where: { id: record.id },
        data: { consumedAt: now },
      }),
      prisma.emailVerificationToken.deleteMany({
        where: { userId: record.userId, id: { not: record.id } },
      }),
    ]);

    await createSession(record.userId);
    redirect(safeNext);
  }

  async function resendAction(formData: FormData) {
    "use server";
    const formEmail = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    if (!formEmail) {
      redirect("/verify?error=missing");
    }

    const user = await prisma.user.findUnique({ where: { email: formEmail } });
    if (user && !user.emailVerifiedAt) {
      const token = await createEmailVerificationToken(user.id);
      const result = await sendVerificationEmail({
        to: user.email,
        name: user.name,
        token,
      });
      if (!result.ok) {
        redirect(`/verify?email=${encodeURIComponent(formEmail)}&error=send`);
      }
    }

    if (user?.emailVerifiedAt) {
      redirect("/login?verified=1");
    }

    redirect(`/verify?email=${encodeURIComponent(formEmail)}&sent=1`);
  }

  const previewToken =
    email && process.env.NODE_ENV !== "production"
      ? await prisma.emailVerificationToken.findFirst({
          where: {
            consumedAt: null,
            expiresAt: { gt: now },
            user: { email },
          },
          orderBy: { createdAt: "desc" },
        })
      : null;

  const emailVerified =
    email && (await prisma.user.findUnique({ where: { email } }))?.emailVerifiedAt;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Verify your email</h2>
        <p className="text-sm text-muted">
          We sent a verification link to your inbox. Open it to continue.
        </p>
      </div>
      {params.error && (
        <div className="text-xs text-rose-200">
          {params.error === "missing" && "Enter your email first."}
          {params.error === "unverified" &&
            "Your email is not verified yet."}
          {params.error === "send" &&
            "Email delivery failed. Check your Resend settings."}
        </div>
      )}
      {params.sent && (
        <div className="text-xs text-emerald-200">
          Verification link sent. Check your inbox.
        </div>
      )}
      {emailVerified && (
        <div className="text-xs text-emerald-200">
          Your email is already verified. You can sign in.
        </div>
      )}
      <form action={resendAction} className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Email
          </label>
          <input
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="you@studio.com"
            type="email"
            name="email"
            defaultValue={email}
            required
          />
        </div>
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
        >
          Resend verification
        </button>
      </form>
      {previewToken && (
        <div className="panel-soft px-4 py-3 text-xs text-muted">
          Dev link:{" "}
          <Link
            className="text-foreground underline"
            href={`/verify?token=${previewToken.token}`}
          >
            Open verification link
          </Link>
        </div>
      )}
      <div className="text-xs text-muted">
        Already verified?{" "}
        <Link className="text-foreground underline" href="/login">
          Sign in
        </Link>
      </div>
    </div>
  );
}
