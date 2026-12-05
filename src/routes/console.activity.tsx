import { createFileRoute } from "@tanstack/react-router";
import { ConsoleActivity } from "@/components/sentinel/console-views";
export const Route = createFileRoute("/console/activity")({ head: () => ({ meta: [
  { title: "Activity log — HEALSTACK CORE" }, { name: "description", content: "Current-session simulated incident, investigation, approval and verification activity in HEALSTACK CORE." },
  { property: "og:title", content: "Activity log — HEALSTACK CORE" }, { property: "og:description", content: "Review every step of your test incident workflow." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: ConsoleActivity });
