import { createFileRoute } from "@tanstack/react-router";
import { ConsoleDashboard } from "@/components/sentinel/console-dashboard";
export const Route = createFileRoute("/console")({ head: () => ({ meta: [
  { title: "Operations console — Sentinel" }, { name: "description", content: "Your Sentinel controlled-host operations workspace. Real telemetry only; no fabricated live metrics." },
  { property: "og:title", content: "Operations console — Sentinel" }, { property: "og:description", content: "Your controlled operations workspace." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Console });
function Console() { return <ConsoleDashboard />; }