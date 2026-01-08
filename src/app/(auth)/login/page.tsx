import Link from "next/link";

export default function LoginPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Welcome back</h2>
        <p className="text-sm text-muted">
          Stubbed auth flow. Jump to onboarding to seed a demo project.
        </p>
      </div>
      <form className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Email
          </label>
          <input
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="you@studio.com"
            type="email"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wide text-muted">
            Password
          </label>
          <input
            className="w-full rounded-xl border border-border bg-[rgba(245,242,236,0.06)] px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent-2"
            placeholder="••••••••"
            type="password"
          />
        </div>
        <Link
          className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
          href="/onboarding"
        >
          Continue to onboarding
        </Link>
      </form>
      <div className="text-xs text-muted">
        New here?{" "}
        <Link className="text-foreground underline" href="/register">
          Create an account
        </Link>
      </div>
    </div>
  );
}

