import Link from "next/link";

export default function InviteAcceptPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">You have an invite</h2>
        <p className="text-sm text-muted">
          Accepting invites will hook into auth later. For now, jump into the
          onboarding flow.
        </p>
      </div>
      <Link
        className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-2"
        href="/onboarding"
      >
        Accept invite
      </Link>
    </div>
  );
}

