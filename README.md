# HealStack Core

AI-assisted operations system built for TRIVORA 2026: Project Sentinel. It monitors a host, investigates incidents with generative AI, and runs controlled recovery with human approval for major faults.

**Live app:** https://keykeeper-insight-sleuth.lovable.app

## How it works

```mermaid
flowchart LR
  S[Test store<br/>sample_web_app.py] <-->|health / recover| A[Host agent<br/>sentinel_telemetry.py]
  A -->|metrics over HTTPS, bearer token| B[Cloud backend]
  B -->|incident evidence| AI[Adaption<br/>gemma-4-31b-it]
  AI -->|root cause| B
  B <--> D[Dashboard]
  B -->|recovery command, polled by agent| A
```

1. Every 2 seconds the agent sends CPU, memory, latency and error rate.
2. The backend detects incidents and classifies severity.
3. The AI model investigates and explains the likely cause.
4. Minor faults recover automatically. Major faults wait for approval.
5. New telemetry is used to verify recovery, and the action is logged.

| Severity | Rule | Action |
|---|---|---|
| Minor | error rate < 50 and latency >= 800 ms | Automatic recovery |
| Major | error rate >= 50 | Human approval required |

## Components

- **Dashboard and backend:** TypeScript and Vite, built and hosted with Lovable
- **AI:** Adaption `gemma-4-31b-it`; Google Gemini is a selectable alternative
- **Host agent:** Python, `psutil`, `requests`
- **Test store:** Python standard library and SQLite, with simulated faults

## Run the demo

Requires Python 3 and an account on the live app.

```bat
pip install psutil requests
start cmd /k python sample_web_app.py
set SENTINEL_WEBHOOK_URL=https://keykeeper-insight-sleuth.lovable.app/api/public/telemetry
set SENTINEL_WEBHOOK_TOKEN=your-token-from-Settings
set SENTINEL_HEALTH_URL=http://127.0.0.1:8000/health
set SENTINEL_RECOVER_URL=http://127.0.0.1:8000/recover
python sentinel_telemetry.py
```

Open http://localhost:8000, trigger a minor or major fault, and watch the dashboard.

## Safeguards

- Recovery calls only a loopback address on the operator's machine.
- The workspace token is never sent to the local app.
- Major recovery needs human approval.
- Console access requires sign-in.

## Evaluating the AI output

The operator compares each explanation with the fault that was injected.

| Injected fault | AI explanation matched? | Notes |
|---|---|---|
| DB pool slowdown | to be tested | |
| Payment gateway lag | to be tested | |
| Database crash | to be tested | |

## Limitations

- Faults are simulated, and recovery resets the test store's state.
- The AI sees host metrics, so its root cause is an inference to be checked.
- Connecting third-party websites is planned and not yet working.
- Data is encrypted in transit to the cloud, but not end-to-end.

## Disclosures

Lovable, Adaption, Google Gemini, `psutil`, `requests`, SQLite, and AI development assistants including Claude.

## Reliability, cost and scaling
- Reliability: major recovery needs approval, and recovery is verified with new telemetry. If Adaption fails, it does not silently switch providers.
- Cost: the prototype uses managed hosting and free build credits; AI usage is billed per token, so investigations should run per incident, not per metric sample.
- Scaling (planned): more hosts with separate tokens, rate limits, data retention limits and queued AI investigations.
