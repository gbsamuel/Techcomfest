"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";

export type TestSummary = {
  medianMs: number | null;
  lapses: number | null;
  perclos: number | null;
};

type SessionResult = TestSummary & { date: string; quick: boolean };

const TestSession = createContext<{
  result: SessionResult | null;
  setResult: Dispatch<SetStateAction<SessionResult | null>>;
} | null>(null);

export function TestSessionProvider({ children }: { children: ReactNode }) {
  const [result, setResult] = useState<SessionResult | null>(null);
  return <TestSession.Provider value={{ result, setResult }}>{children}</TestSession.Provider>;
}

export function useTestSession() {
  const session = useContext(TestSession);
  if (!session) throw new Error("TestSessionProvider is missing");
  return session;
}
