import { createFileRoute } from "@tanstack/react-router";
import { ConsoleSettings } from "@/components/sentinel/console-settings";
export const Route = createFileRoute("/console/settings")({ head: () => ({ meta: [
  { title: "Connection settings — HEALSTACK CORE" }, { name: "description", content: "Choose Adaption or Gemini for investigations and configure Python host telemetry and recovery in HEALSTACK CORE." },
  { property: "og:title", content: "Connection settings — HEALSTACK CORE" }, { property: "og:description", content: "Choose your AI provider, test Adaption, and manage authenticated live telemetry and recovery connections." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: ConsoleSettings });
