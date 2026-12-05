import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/components/sentinel/auth-screen";
export const Route = createFileRoute("/login")({ head: () => ({ meta: [
  { title: "Sign in — HEALSTACK CORE Operations" }, { name: "description", content: "Sign in to your HEALSTACK CORE operations account or explore the simulated demo." },
  { property: "og:title", content: "Sign in — HEALSTACK CORE Operations" }, { property: "og:description", content: "Access your HEALSTACK CORE operations console." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Login });
function Login() { return <AuthScreen />; }