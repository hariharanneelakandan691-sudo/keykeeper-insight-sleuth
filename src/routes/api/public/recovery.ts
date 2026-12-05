import { createFileRoute } from "@tanstack/react-router";
import { recoveryReportSchema } from "@/lib/sentinel-live";

export const Route = createFileRoute("/api/public/recovery")({
  server: { handlers: {
    GET: async ({ request }) => {
      const { authenticateHost } = await import("@/lib/sentinel-host-auth.server");
      const host = await authenticateHost(request);
      if (host instanceof Response) return host;
      const { data, error } = await host.supabaseAdmin.rpc("sentinel_consume_live_recovery", { owner_id: host.userId });
      if (error) return Response.json({ error: "Recovery service unavailable" }, { status: 503 });
      return Response.json(data ? { pending_recovery: true, incident_id: data } : { pending_recovery: false }, { headers: { "Cache-Control": "no-store" } });
    },
    POST: async ({ request }) => {
      const { authenticateHost } = await import("@/lib/sentinel-host-auth.server");
      const host = await authenticateHost(request);
      if (host instanceof Response) return host;
      if (!request.headers.get("content-type")?.includes("application/json")) return new Response("JSON required", { status: 415 });
      const text = await request.text();
      if (text.length > 1024) return new Response("Payload too large", { status: 413 });
      let body: unknown;
      try { body = JSON.parse(text); } catch { return new Response("Invalid JSON", { status: 400 }); }
      const parsed = recoveryReportSchema.safeParse(body);
      if (!parsed.success) return new Response("Invalid recovery report", { status: 400 });
      const { data, error } = await host.supabaseAdmin.from("sentinel_live_incidents").update({
        status: parsed.data.success ? "verifying" : "recovery_failed", execution_reported_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        execution_message: parsed.data.success ? "Host reported successful local recovery request. Awaiting fresh healthy telemetry." : "Host reported failed or timed-out local recovery. Inspect the host before approving another attempt.",
      }).eq("id", parsed.data.incident_id).eq("user_id", host.userId).eq("status", "dispatched").select("id").maybeSingle();
      if (error) return new Response("Report unavailable", { status: 503 });
      return Response.json({ accepted: Boolean(data) }, { status: data ? 200 : 409 });
    },
  } },
});