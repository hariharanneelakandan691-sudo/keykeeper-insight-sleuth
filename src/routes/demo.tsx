import { createFileRoute } from "@tanstack/react-router";
import { OperationsConsole } from "@/components/sentinel/operations-console";
export const Route = createFileRoute("/demo")({ head: () => ({ meta: [
  { title: "Simulated demo — Sentinel Console" }, { name: "description", content: "Explore a clearly simulated Sentinel incident, approval, recovery, and health verification workflow. No live systems are changed." },
  { property: "og:title", content: "Simulated demo — Sentinel Console" }, { property: "og:description", content: "Explore Sentinel's controlled recovery workflow safely." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Demo });
function Demo() { return <OperationsConsole demo />; }