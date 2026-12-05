export async function authenticateHost(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return new Response("Invalid webhook token", { status: 401 });
  const { hashToken } = await import("./sentinel-credentials.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("sentinel_settings").select("user_id").eq("webhook_token_hash", await hashToken(token)).maybeSingle();
  if (error) return new Response("Host service unavailable", { status: 503 });
  if (!data) return new Response("Invalid webhook token", { status: 401 });
  return { userId: data.user_id, supabaseAdmin };
}