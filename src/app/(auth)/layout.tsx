export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen text-foreground">
      <div className="mx-auto grid min-h-screen w-full max-w-5xl gap-10 px-6 py-10 md:grid-cols-2 md:items-center">
        <div className="space-y-6">
          <div className="mono text-sm uppercase tracking-[0.45em] text-muted">
            GameFlow
          </div>
          <h1 className="accent-title text-3xl font-semibold leading-tight md:text-4xl">
            Keep production moving with clean, shared views.
          </h1>
          <p className="text-sm text-muted">
            Auth is stubbed for now. Use these screens to design onboarding and
            move through the app shell.
          </p>
          <div className="panel-soft p-4 text-xs ink-soft">
            Next up: wire real auth and team setup.
          </div>
        </div>
        <div className="panel p-8">{children}</div>
      </div>
    </div>
  );
}

