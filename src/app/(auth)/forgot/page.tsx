import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createPasswordResetToken } from "@/lib/auth";
import { sendPasswordResetEmail } from "@/lib/email";

type ForgotPageProps = {
  searchParams?: Promise<{ sent?: string; email?: string; error?: string }>;
};

const normalizeParam = (value: string | undefined) =>
  typeof value === "string" ? value.trim() : "";

export default async function ForgotPage({ searchParams }: ForgotPageProps) {
  const params = (await searchParams) ?? {};
  const email = normalizeParam(params.email).toLowerCase();
  const now = new Date();

  async function sendResetAction(formData: FormData) {
    "use server";
    const formEmail = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    if (!formEmail) {
      redirect("/forgot?error=missing");
    }

    const user = await prisma.user.findUnique({ where: { email: formEmail } });
    if (user) {
      const token = await createPasswordResetToken(user.id);
      const result = await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        token,
      });
      if (!result.ok) {
        redirect(`/forgot?error=send&email=${encodeURIComponent(formEmail)}`);
      }
    }

    redirect(`/forgot?sent=1&email=${encodeURIComponent(formEmail)}`);
  }

  const previewToken =
    email && process.env.NODE_ENV !== "production"
      ? await prisma.passwordResetToken.findFirst({
          where: {
            consumedAt: null,
            expiresAt: { gt: now },
            user: { email },
          },
          orderBy: { createdAt: "desc" },
        })
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Reset your password</h2>
        <p className="text-sm text-muted">
          Enter your email to receive a reset link.
        </p>
      </div>
      {params.error && (
        <div className="text-xs text-rose-200">
          {params.error === "missing" && "Enter your email first."}
          {params.error === "invalid" &&
            "That reset link is no longer valid."}
          {params.error === "send" &&
            "Email delivery failed. Check your Resend settings."}
        </div>
      )}
      {params.sent && (
        <div className="text-xs text-emerald-200">
          If an account exists, a reset link has been sent.
        </div>
      )}
      <form action={sendResetAction} className="space-y-4">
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
          Send reset link
        </button>
      </form>
      {previewToken && (
        <div className="panel-soft px-4 py-3 text-xs text-muted">
          Dev link:{" "}
          <Link
            className="text-foreground underline"
            href={`/reset/${previewToken.token}`}
          >
            Open reset link
          </Link>
        </div>
      )}
      <div className="text-xs text-muted">
        Remembered your password?{" "}
        <Link className="text-foreground underline" href="/login">
          Back to login
        </Link>
      </div>
    </div>
  );
}
