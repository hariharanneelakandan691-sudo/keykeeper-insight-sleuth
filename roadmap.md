# Live host telemetry upgrade
- [x] Poll shared live telemetry and incidents every two seconds.
- [x] Persist one active incident per workspace and automatically investigate threshold breaches with account AI providers.
- [x] Add human approval and authenticated, atomic recovery command delivery with execution reporting and health verification.
- [x] Update downloadable Python sender with independent two-second telemetry and recovery polling.
- [x] Verify rules, authenticated screens, and delivery end to end.
- [x] Use GET http://localhost:8000/recover by default, overridable with SENTINEL_RECOVER_URL.
- [ ] Verify a real Adaption response and recovery on the user’s connected host (requires their configured provider key and running host; controlled test host passed).

# HEALSTACK CORE upgrade
- [x] Rebrand customer-facing product identity without changing integration identifiers.
- [x] Update Adaption model and preserve Gemini fallback.
- [x] Add authenticated External URL Monitor and consent-gated owner onboarding.
- [x] Apply mobile stacking and verify layouts, monitor flow, and safety tests.

# Severity-based live recovery
- [x] Classify live telemetry as MAJOR, MINOR, or healthy on the server.
- [x] Auto-queue investigated MINOR incidents and require signed-in approval for MAJOR incidents, including escalation and AI failures.
- [x] Add rejection and persistent approval attribution without changing agent API contracts.
- [x] Verify severity boundaries, escalation, recovery, and the existing test suite.
