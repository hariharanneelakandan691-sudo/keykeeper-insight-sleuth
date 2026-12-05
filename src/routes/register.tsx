import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/components/sentinel/auth-screen";
export const Route = createFileRoute("/register")({ head: () => ({ meta: [
  { title: "Create account — HEALSTACK CORE Operations" }, { name: "description", content: "Create a HEALSTACK CORE account for controlled, human-approved operations." },
  { property: "og:title", content: "Create account — HEALSTACK CORE Operations" }, { property: "og:description", content: "Start your HEALSTACK CORE operations account." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Register });
function Register() { return <AuthScreen register />; }