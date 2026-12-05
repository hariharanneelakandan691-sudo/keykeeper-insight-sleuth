import { createFileRoute } from "@tanstack/react-router";
import { ConsoleDashboard } from "@/components/sentinel/console-dashboard";
export const Route = createFileRoute("/console")({ head: () => ({ meta: [
  { title: "Operations console — HEALSTACK CORE" }, { name: "description", content: "Your HEALSTACK CORE controlled-host operations workspace. Real telemetry only; no fabricated live metrics." },
  { property: "og:title", content: "Operations console — HEALSTACK CORE" }, { property: "og:description", content: "Your controlled operations workspace." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Console });
function Console() { return <ConsoleDashboard />; }