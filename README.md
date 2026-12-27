---
title: Relay NDR Rescue
emoji: 📦
colorFrom: green
colorTo: blue
sdk: docker
app_port: 7860
---

# Relay · Dellivery NDR Rescue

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

13 tests passed with the event file, including all 2,000 openings, direct handler calls, retry faults, simultaneous confirmations, quotas and takeover. The event test skips without EVENTS. Offline replay passed 300/300 provided examples. It fixes the clock to Monday 21 December 2026, mocks successful six-digit PIN lookups and write acknowledgements, and checks structured address, invalid PIN, slot, date and reminder behavior. Gold labels are read only by evaluation. The samples informed development, so this is a regression score. Hidden cases, hosted write-backs and uptime require separate verification.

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

## Hosted version and manual checks

[Rescue desk](https://rv987654321-relay-ndr-rescue.hf.space/) · [Gradio duplicate review](https://rv987654321-relay-ndr-rescue.hf.space/?panel=1) · [Deployment](https://huggingface.co/spaces/RV987654321/relay-ndr-rescue)

The free ZeroGPU Space uses a small bootstrap pinned to a reviewed GitHub commit. It fetches only the runtime files from that revision at startup. Updating main does not redeploy automatically. Update the revision in the Space entrypoint, check the build and rerun verification. The Gradio adapter requires spaces, gradio and torch from the ZeroGPU image plus requirements.txt. The Node Docker image is independent of this hosting adapter.

Use the GitHub Actions **Verify Relay sandbox** workflow manually, or run the command below. It provisions a fresh synthetic sandbox tenant and changes test shipments. It checks for timeline growth on the available reason codes from one page. It skips reasons absent on that page. Never use real customer data.

```sh
node smoke.mjs https://rv987654321-relay-ndr-rescue.hf.space
```

Duplicate review is optional. It computes pairwise cosine similarity on hashed character trigrams for up to 1,000 synthetic messages using the GPU. It returns up to 100 candidate row pairs and scores. Similarity is not proof of equivalent intent. The feature has no authority to write shipments.
