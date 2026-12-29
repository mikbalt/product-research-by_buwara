"use client";

import { useLinkStatus } from "next/link";

/** Inside a <Link>: a spinner while its page loads. Survey routes have no loading.tsx, so a missing link still returns 404. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span className="spinner" role="status" aria-label="Loading" /> : null;
}
