import { createFileRoute } from "@tanstack/react-router";
import { ConsoleIncidents } from "@/components/sentinel/console-views";
export const Route = createFileRoute("/console/incidents")({ head: () => ({ meta: [
  { title: "Incidents & investigation — HEALSTACK CORE" }, { name: "description", content: "Review live host incident evidence, Adaption or Gemini root-cause investigations, and clearly labeled simulations in HEALSTACK CORE." },
  { property: "og:title", content: "Incidents & investigation — HEALSTACK CORE" }, { property: "og:description", content: "Review live host evidence and findings from your selected AI provider." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: ConsoleIncidents });
