import { createFileRoute } from "@tanstack/react-router";
import { ConsoleRecovery } from "@/components/sentinel/console-views";
export const Route = createFileRoute("/console/recovery")({ head: () => ({ meta: [
  { title: "Recovery & verification — Sentinel" }, { name: "description", content: "Approve live host recovery and verify fresh telemetry, alongside isolated simulated recovery in Sentinel." },
  { property: "og:title", content: "Recovery & verification — Sentinel" }, { property: "og:description", content: "Approve real host recovery, track execution reports, and verify fresh healthy telemetry." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: ConsoleRecovery });
