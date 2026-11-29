"use client";

import { useApp } from "@/components/providers";
import type { AuthFetch, CustomerSession } from "@/lib/session";

export type CustomerSessionView = {
  // Who is signed in, or null when nobody is
  customer: CustomerSession | null;
  // "signed-out" | "active" | "refreshing" | "recovering"
  status: "signed-out" | "active" | "refreshing" | "recovering";
  loggedIn: boolean;
  logout: () => void;
  /** Fetch that carries the bearer token and refreshes once on a 401. */
  authFetch: AuthFetch;
};

// The session read side of the app context
export function useCustomerSession(): CustomerSessionView {
  const { customer, sessionStatus, loggedIn, logout, authFetch } = useApp();
  return { customer, status: sessionStatus, loggedIn, logout, authFetch };
}
