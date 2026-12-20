"use client";

import dynamic from "next/dynamic";

const Agentation = dynamic(
  () => import("agentation").then((mod) => ({ default: mod.Agentation })),
  { ssr: false }
);

const DEFAULT_AGENTATION_ENDPOINT = "http://localhost:4747";

export function AgentationToolbar() {
  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  return (
    <Agentation
      appName="Life Timeline"
      endpoint={
        process.env.NEXT_PUBLIC_AGENTATION_ENDPOINT ||
        DEFAULT_AGENTATION_ENDPOINT
      }
    />
  );
}
