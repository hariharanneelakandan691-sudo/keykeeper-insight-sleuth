import { createFileRoute } from "@tanstack/react-router";
import { liveTelemetrySchema } from "@/lib/sentinel-live";
export const Route = createFileRoute("/api/public/telemetry")({
  server: { handlers: {
    POST: async ({ request }) => {
      const { authenticateHost } = await import("@/lib/sentinel-host-auth.server");
      const host = await authenticateHost(request);
      if (host instanceof Response) return host;
      const { supabaseAdmin, userId } = host;
      if (!request.headers.get("content-type")?.includes("application/json")) return Response.json({ error: "JSON body required" }, { status: 415 });
      const text = await request.text();
      if (text.length > 2048) return Response.json({ error: "Payload too large" }, { status: 413 });
      let input: unknown;
      try { input = JSON.parse(text); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
      const payload = liveTelemetrySchema.safeParse(input);
      if (!payload.success) return Response.json({ error: "Expected cpu and memory percentages (0–100), latency in ms (0–3600000), and optional error_rate percentage (0–100)" }, { status: 400 });
      const { count, error: countError } = await supabaseAdmin.from("sentinel_telemetry").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", new Date(Date.now() - 60000).toISOString());
      if (countError) return Response.json({ error: "Telemetry service unavailable" }, { status: 503 });
      if ((count ?? 0) >= 120) return Response.json({ error: "Too many samples; retry later" }, { status: 429, headers: { "Retry-After": "60" } });
      const { error } = await supabaseAdmin.from("sentinel_telemetry").insert({ ...payload.data, user_id: userId });
      if (error) return Response.json({ error: "Unable to store telemetry" }, { status: 503 });
      const { processLiveSample } = await import("@/lib/sentinel-live.server");
      try { await processLiveSample(userId, { ...payload.data, created_at: new Date().toISOString() }); }
      catch { return Response.json({ accepted: true, investigation_error: "Live incident processing unavailable" }, { status: 202 }); }
      return Response.json({ accepted: true }, { status: 202 });
    },
  } },
});
