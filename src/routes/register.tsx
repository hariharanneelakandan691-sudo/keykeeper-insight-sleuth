import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/components/sentinel/auth-screen";
export const Route = createFileRoute("/register")({ head: () => ({ meta: [
  { title: "Create account — Sentinel Operations" }, { name: "description", content: "Create a Project Sentinel account for controlled, human-approved operations." },
  { property: "og:title", content: "Create account — Sentinel Operations" }, { property: "og:description", content: "Start your Sentinel operations account." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Register });
function Register() { return <AuthScreen register />; }