import { createFileRoute } from "@tanstack/react-router";
import { ExternalUrlMonitor } from "@/components/sentinel/external-url-monitor";

export const Route = createFileRoute("/console/monitor")({
  head: () => ({ meta: [
    { title: "External URL Monitor — HEALSTACK CORE" },
    { name: "description", content: "Inspect public HTTPS status and response latency, and connect authorized host telemetry in HEALSTACK CORE." },
    { property: "og:title", content: "External URL Monitor — HEALSTACK CORE" },
    { property: "og:description", content: "Check public website availability and begin authorized telemetry onboarding." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ExternalUrlMonitor,
});