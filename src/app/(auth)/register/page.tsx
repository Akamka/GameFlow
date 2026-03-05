import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  createEmailVerificationToken,
  getSessionUser,
  hashPassword,
} from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";

type RegisterPageProps = {
  searchParams?: Promise<{ error?: string }>;
};

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = (await searchParams) ?? {};
  const user = await getSessionUser();
  if (user) {
    redirect("/select");
  }

  async function registerAction(formData: FormData) {
    "use server";
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(formData.get("password") ?? "");

    if (!name || !email || !password) {
      redirect("/register?error=missing");
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      redirect("/register?error=exists");
    }

    const passwordHash = await hashPassword(password);
    const created = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
      },
    });

    const token = await createEmailVerificationToken(created.id);
    const result = await sendVerificationEmail({
      to: created.email,
      name: created.name,
      token,
    });
    const query = result.ok ? "sent=1" : "error=send";
    redirect(`/verify?email=${encodeURIComponent(created.email)}&${query}`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Create your account</h2>
        <p className="text-sm text-muted">
          Build your team and start organizing production.
        </p>
      </div>
      <form action={registerAction} className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Name
          </label>
          <input
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="Lead Designer"
            name="name"
            required
          />
        </div>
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
            {params.error === "missing" && "All fields are required."}
            {params.error === "exists" && "Email already in use."}
          </div>
        )}
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
        >
          Continue
        </button>
      </form>
      <div className="text-xs text-muted">
        Already have an account?{" "}
        <Link className="text-foreground underline" href="/login">
          Sign in
        </Link>
      </div>
    </div>
  );
}
