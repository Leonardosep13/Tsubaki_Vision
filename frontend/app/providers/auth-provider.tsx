"use client";

import { useMemo, type ReactNode } from "react";
import { SessionContext } from "../context/session-context";
import { useSessionState } from "../hooks/use-session-state";

export function AuthProvider({ children }: { children: ReactNode }) {
  const session = useSessionState();

  const value = useMemo(
    () => session,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session.user, session.loading, session.login, session.logout],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}
