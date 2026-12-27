# Architecture

```mermaid
flowchart TD
 T[TMS open NDR feed] -->|poll or lookup| A[Node orchestrator]
 A --> D[(Encrypted SQLite cases)]
 A --> C[Customer web chat]
 C --> A
 A --> P[Language and intent policy]
 P -->|proposal| C
 A -->|confirmed action or STOP| W[Idempotent TMS client]
 W --> T
 D --> O[Ops queue and timeline]
 O -->|takeover or resume| A
```

## State and ownership

One Node 24 process serializes changes per conversation using promise queues. SQLite stores a random case ID, tenant hash, AWB and an encrypted JSON body. Unique tenant plus AWB deduplicates scans. The body holds the NDR ID, brand, city, locale, collected fields, proposal, pending operation, status, timestamps, outcome, scoped sandbox key and ordered events. AES-GCM uses a new nonce on each save. Keep the local key private with the database. A volume loss removes both. Production requires managed keys, expiry, per-agent access controls and separate tenant roles.

Waiting accepts corrections. A positive confirmation commits only the latest proposal. The server persists a pending write before calling TMS. The key hashes NDR, AWB, route and canonical construction order of the payload. A lost acknowledgement retries the same request. After temporary failures the worker retries pending writes. Permanent rejections transfer to a human. STOP sets opted_out first, sends no chat response and retries the upstream opt-out if needed. Closed abuse cases never become automatic returns. Takeover pauses automation, retaining inbound text. The desk uses approved replies and can resume the agent.

## Operational limits

Thirty calls per rolling minute per key include retries. The client honors numeric and HTTP-date Retry-After, backs off with jitter, times out at eight seconds and follows next_page. A full 2,000-row feed takes at least 40 calls and competes with writes. A repeated scan catches records shifted by concurrent closures. One case per AWB assumes one active NDR per shipment in the pilot. A new failure after resolution needs an explicit reopen policy.

Rules handle critical intents and slot extraction. A small character-trigram nearest-neighbour classifier suggests additional refusal, payment and human intents. No language model receives user content. Script and vocabulary drive localized templates. This is cheap and auditable but idioms and complex negation can be missed. Confirmations mitigate errors. Do not deploy to real customers without review. Free container restarts can lose state and sleeping workers delay reminders. Production would use a durable outbox, shared quota coordinator, scheduled workers and authenticated channel delivery.
