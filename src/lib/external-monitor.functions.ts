import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { monitorInputSchema } from "./external-monitor";

export const inspectPublicUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => monitorInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { inspectExternalUrl } = await import("./external-monitor.server");
    return inspectExternalUrl(data.url);
  });