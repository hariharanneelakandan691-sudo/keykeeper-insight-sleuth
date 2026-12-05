import { createFileRoute } from "@tanstack/react-router";
import { ConsoleIncidents } from "@/components/sentinel/console-views";
export const Route = createFileRoute("/console/incidents")({ head: () => ({ meta: [
  { title: "Incidents & investigation — Sentinel" }, { name: "description", content: "Review live host incident evidence, Adaption AI root-cause investigations, and clearly labeled simulations in Sentinel." },
  { property: "og:title", content: "Incidents & investigation — Sentinel" }, { property: "og:description", content: "Review live host evidence and Adaption AI findings with Gemini fallback." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: ConsoleIncidents });
