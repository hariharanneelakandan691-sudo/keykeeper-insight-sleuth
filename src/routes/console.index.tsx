import { createFileRoute } from "@tanstack/react-router";
import { ConsoleOverview } from "@/components/sentinel/console-views";
export const Route = createFileRoute("/console/")({ head: () => ({ meta: [
  { title: "System overview — HEALSTACK CORE" }, { name: "description", content: "Two-second live telemetry updates, Adaption AI incident investigation, and controlled test scenarios in HEALSTACK CORE." },
  { property: "og:title", content: "System overview — HEALSTACK CORE" }, { property: "og:description", content: "Observe live host metrics, investigate incidents with Adaption AI, and approve verified recovery." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: ConsoleOverview });
