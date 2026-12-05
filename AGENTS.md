<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Keep showcase, account screens, offline demo, and authenticated console routes separate; console sections nest under the workspace so navigation preserves current-session test state.
- Use the shared AuthProvider for session-aware UI and generated Cloud clients for authentication; private handlers must independently authorize callers when added.
- Keep demo transitions in the pure sentinel-demo module and test safety constraints; demo actions never execute real recovery or inference.
- Define all visual roles in src/styles.css and use shared Button variants; the technical SVG scene is an architecture illustration, never live system status.
- Keep console simulation transitions in sentinel-console and never mutate live samples during test recovery; Gemini output is advisory and cannot execute commands.
- Store per-account provider keys encrypted with AES-GCM and account-bound additional data in server-only settings; browser storage must never hold provider credentials.
- Verify webhook token hashes before accepting telemetry, scope samples to the token owner, and expose account reads through RLS; external callers cannot choose another user's identity.
- Route investigations only to the account's selected provider: Adaption uses the server-only ADAPTION_API_KEY and OpenAI-compatible chat completions, while Gemini uses its decrypted account key; never fall back across providers, and provider failures must block simulated recovery rather than inventing AI output.

- Persist live incidents separately from simulations with one active incident per workspace; the unique active index provides durable single-flight AI investigation and failures never auto-retry.
- Derive live severity on the server: investigated MINOR incidents auto-queue with policy attribution, while MAJOR incidents (including escalation and AI failure) require authenticated owner approval or rejection; use the service-only atomic consume operation, host execution reports, and subsequent healthy telemetry because delivery alone is not proof of recovery.
- Run host telemetry and recovery polling independently at a two-second cadence with an explicitly configured loopback action; never execute model-generated commands or send workspace credentials to the local app.

- Keep external URL checks in an authenticated server function with public-only DNS validation, no forwarded credentials, bounded requests, and no redirect following; inspection must never alter host recovery.
- Keep new owner-onboarding consent in workspace session state and reuse settings telemetry controls; acknowledgment is not domain verification and must not change existing sender access.
