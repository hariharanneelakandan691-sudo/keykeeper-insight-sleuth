import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/components/sentinel/auth-screen";
export const Route = createFileRoute("/login")({ head: () => ({ meta: [
  { title: "Sign in — Sentinel Operations" }, { name: "description", content: "Sign in to your Project Sentinel operations account or explore the simulated demo." },
  { property: "og:title", content: "Sign in — Sentinel Operations" }, { property: "og:description", content: "Access your Sentinel operations console." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Login });
function Login() { return <AuthScreen />; }