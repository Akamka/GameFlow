"use client";

import { useState } from "react";

type InviteLinkCopyProps = {
  token: string;
};

export function InviteLinkCopy({ token }: InviteLinkCopyProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const link = `${origin}/invite/${token}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="text-xs text-accent-2 hover:underline"
    >
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}
