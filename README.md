---
title: Relay NDR Rescue
emoji: 📦
colorFrom: green
colorTo: blue
sdk: docker
app_port: 7860
---

# Relay · Dellivery NDR Rescue

[Open the live rescue desk](https://relay-ndr-rescue-zhcf.onrender.com/) · [Walkthrough](docs/walkthrough.md)

The free Singapore instance can take 50 seconds or more to wake after inactivity. Use fictional inputs. Data can reset when the service restarts.

A WhatsApp-style customer simulator and operations desk for failed deliveries. Node 24, built-in SQLite, vanilla JavaScript and a local intent classifier. No npm dependencies.

## Run

From the repository root with Node 24 installed, run the following commands.

```sh
cp .env.example .env
node --env-file=.env server.mjs
```

Open http://localhost:7860/ and choose **New demo**. No test login is required. Demo actions are simulated, shared and visible to visitors. Use fictional inputs. Try “tomorrow morning”, correct to “evening”, then “yes”. Try address issue with “Flat 21, Main Road, near Park, 999999” followed by “560038” and “yes”. Try STOP during takeover. Demo rejects 999999. Live cases check the sandbox PIN endpoint.

For live polling set TMS_API_KEY to a private sandbox key and OPS_TOKEN to a long random secret. Obtain a sandbox tenant via POST /v1/sandbox/tenants with a name at https://d2fx6o52qv8n2b.cloudfront.net/ . Use **Ops access** with your secret to inspect sandbox cases. No shared admin credentials. Evaluation supplies its own tenant keys and works without either variable. ENABLE_EVAL=1 enables these hooks. Never commit .env, data, downloads or real customer inputs.

## Deploy

Use Docker on port 7860 with one replica. The image enables evaluation. Set DATA_DIR to a writable persistent path if available. Check GET /health and open the root in a private window. Free hosting may sleep or reset storage. Verify availability through 31 January 2027. For testing use a fresh open NDR in the sandbox.

```text
POST /api/eval/conversations
{"awb":"<AWB>","tms_api_key":"<sandbox key>"}
→ {"conversation_id":"<id>","messages":[{"text":"..."}]}

POST /api/eval/conversations/{id}/messages
{"text":"Tomorrow morning"}
→ {"messages":[{"text":"..."}]}
```

Send JSON with Content-Type application/json. Confirm with yes and inspect GET /v1/shipments/{awb} in the same tenant. A successful confirmation waits for write-back. STOP returns an empty list. Treat conversation IDs as private capabilities.

## Verification

Unzip the official pilot pack outside this repository. The examples below assume it is in ../pilot.

```sh
EVENTS=../pilot/ndr_events.jsonl node --test test.mjs
node evaluate.mjs ../pilot/sample_conversations.jsonl
```

16 tests passed with the event file, including all 2,000 openings, direct handler calls, retry faults, simultaneous confirmations, quotas and takeover. The event test skips without EVENTS. Offline replay passed 300/300 provided examples. It fixes the clock to Monday 21 December 2026, mocks successful six-digit PIN lookups and write acknowledgements, and checks structured address, invalid PIN, slot, date and reminder behavior. Gold labels are read only by evaluation. The samples informed development, so this is a regression score. Hidden cases, hosted write-backs and uptime require separate verification.

## Coverage

| Area | Implementation |
|---|---|
| M1 | [Discovery](docs/discovery.md) |
| M2 | tms.mjs handles pagination, retries, rate control and idempotency |
| M3 | agent.mjs and intent.mjs implement four locales, confirmation, handoff and reminders |
| M4 | server.mjs preserves case history and pending writes |
| M5 | index.html polls every four seconds, filters and supports desk takeover with approved replies |
| M6 | No external prompts or request-body logs. STOP overrides automation. No commercial promises |
| G1 | evaluate.mjs and estimated message cost per confirmed non-return outcome |
| G2 | brands.json configures language, tone and permitted actions |
| Bonus | Hindi and Tamil scripts and TMS serviceability. Voice calls omitted |

The configured ₹0.50 per outbound message is illustrative. Rescue percentage divides confirmed non-return actions by contacted cases. It is not a final delivery rate. See [architecture](ARCHITECTURE.md) for storage, retries and limitations.

## AI usage log

OpenAI Codex read the supplied brief, transcript, sample cases and API documentation, generated the implementation, UI, tests and documentation, and ran offline checks. No cloud LLM is used at runtime. The candidate must review the implementation, validate deployment and explain the trade-offs before attesting to the work.

## Verification and deployment notes

[Walkthrough practice](docs/walkthrough.md) · [Live sandbox run](https://github.com/vedcreator23/relay-ndr-rescue/actions/runs/52079794784)

The **Verify Relay sandbox** workflow starts the native Node service on its runner in local mode. It provisions a fresh synthetic tenant, invokes both HTTP hooks and checks five shipment timelines. Each must grow by exactly one event. It repeats confirmations and verifies that no additional event appears. Never use production credentials. To verify a running deployment use the command below with its actual URL.

~~~sh
node smoke.mjs https://relay-ndr-rescue-zhcf.onrender.com
~~~

Use the Dockerfile or render.yaml for the native HTTP application. The experimental Gradio adapter in app.py is separate. The free ZeroGPU deployment served the Gradio review panel but returned HTTP 405 on the required evaluation route. Do not use that host for scoring. The optional review panel compares character trigrams on GPU for up to 1,000 synthetic examples and cannot write shipments.
