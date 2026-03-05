import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  createEmailVerificationToken,
  createSession,
  getSessionUser,
  verifyPassword,
} from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";

type LoginPageProps = {
  searchParams?: Promise<{
    error?: string;
    reset?: string;
    verified?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = (await searchParams) ?? {};
  const user = await getSessionUser();
  if (user) {
    redirect("/select");
  }

  async function loginAction(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(formData.get("password") ?? "");
    if (!email || !password) {
      redirect("/login?error=missing");
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (!existing || !existing.passwordHash) {
      redirect("/login?error=invalid");
    }

    const valid = await verifyPassword(password, existing.passwordHash);
    if (!valid) {
      redirect("/login?error=invalid");
    }

    if (!existing.emailVerifiedAt) {
      const token = await createEmailVerificationToken(existing.id);
      const result = await sendVerificationEmail({
        to: existing.email,
        name: existing.name,
        token,
      });
      const query = result.ok ? "sent=1&error=unverified" : "error=send";
      redirect(`/verify?email=${encodeURIComponent(existing.email)}&${query}`);
    }

    await createSession(existing.id);
    redirect("/select");
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Welcome back</h2>
        <p className="text-sm text-muted">Sign in to continue.</p>
      </div>
      <form action={loginAction} className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Email
          </label>
          <input
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="you@studio.com"
            type="email"
            name="email"
            required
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
        {params.error && (
          <div className="text-xs text-rose-200">
            {params.error === "missing" && "Enter email and password."}
            {params.error === "invalid" && "Invalid credentials."}
            {params.error === "invite" &&
              "Sign in to accept your invite."}
          </div>
        )}
        {params.reset && (
          <div className="text-xs text-emerald-200">
            Password updated. You can sign in now.
          </div>
        )}
        {params.verified && (
          <div className="text-xs text-emerald-200">
            Email verified. You can sign in now.
          </div>
        )}
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
        >
          Sign in
        </button>
      </form>
      <div className="text-xs text-muted">
        <Link className="text-foreground underline" href="/forgot">
          Forgot your password?
        </Link>
      </div>
      <div className="text-xs text-muted">
        New here?{" "}
        <Link className="text-foreground underline" href="/register">
          Create an account
        </Link>
      </div>
    </div>
  );
}
