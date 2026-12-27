# Walkthrough practice

## Demo in five minutes

1. Open a fresh demo for a missed delivery. Say “kal subah”, then “evening”. Check that the proposed date stays put and the slot changes. On Saturday use “parso subah” to skip Sunday. Confirm once. The timeline should show one request and one acknowledgement.
2. Create an address issue. Send “Flat 21, Main Road, near Park, 999999”, then “560038”. Explain the simulated demo rule and the actual TMS serviceability lookup. Confirm only after reviewing the full address.
3. Create a cash issue. Ask for a discount. Verify no commitment is made. Ask for a payment link. Explain why the TMS owns collection.
4. Take over a fresh case and send an approved message. Type STOP as the customer. Verify that the desk and the reminder worker cannot send again.
5. Open the GitHub Actions check. Distinguish the synthetic demo from a real sandbox write. The sandbox test checks shipment timeline growth after the evaluation hooks.

## Explain a wrong reschedule to the ops lead

“I’ll check whether the parcel is already on a route and ask dispatch to hold the incorrect instruction. I’ll compare the confirmed date and slot, the proposed action, the request identifier and the TMS timeline. If the customer confirmed a different time, the desk will reconfirm before making one correction. I’ll check other shipments processed by the same rule and disable that path if the error repeats.”

A wrong time and a duplicate write are separate failures. A stable key prevents a second identical write after an acknowledgement is lost. It cannot correct a misunderstood date. Check IST boundaries, Sunday validation, late messages and the last proposal before blaming retries.

## Trace the code

- server.mjs indexes cases by tenant and AWB. A per-conversation queue prevents simultaneous confirmations. A pending operation is saved before network I/O.
- agent.mjs collects fields, detects STOP before other rules, validates a slot again at confirmation and records acknowledgements. intent.mjs uses character trigrams only for extra candidate intents.
- tms.mjs caps calls per key, follows next_page and reuses the operation key on a retry. A permanent rejection needs the desk.
- index.html counts accepted non-return outcomes as provisional rescues. Confirm actual delivery using subsequent physical scans.

## Week one

Compare matched pilot and control cohorts. Review confirmed proposals against courier scans, sample conversations in each language and measure contacts within 30 minutes, actual reply rate, median resolution time, duplicate bookings, post-STOP messages and cost per incremental avoided return. Include unattended and unresolved cases. Keep opt-out failures and duplicate bookings at zero.
