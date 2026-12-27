# Failed delivery recovery · pilot discovery

## Users and current workflow

A courier records a failed attempt. A desk agent calls the customer from a manually maintained queue. If the customer cannot be reached in time the parcel may return to the sender. A stale telephone list can also put an already updated stop back into the queue.

Customers need a clear choice in their language and an immediate opt-out. Couriers need one accurate instruction. The desk needs a searchable history and a way to intervene. Brand teams need fewer returns without unauthorized concessions.

## Proposed scope

Poll open events, create one conversation per shipment and ask a question based on the failure reason. Collect a new slot, an address with house number, landmark and serviceable PIN, or consent to prepaid conversion. Read back the proposal. Write only after confirmation. Explicit opt-out immediately suppresses contact. After one unanswered reminder, transfer the case to the desk.

Exclude refunds, discounts, payment collection, cross-city rerouting, voice and physical route control. The sandbox owns payment links. For the pilot use web chat with fictional inputs. A message in the web inbox cannot prove customer receipt.

## Measurement and risks

Compare mature pilot and control cohorts with the same observation window. Match by brand, city, reason and attempt. Deduplicate by shipment and report unresolved cases separately. Agree targets with operations before rollout.

| Metric | Definition |
|---|---|
| RTO rate | Final returns divided by eligible shipments |
| Re-attempt success | Delivered on next run divided by completed re-attempts |
| Resolution time | Median first outreach to confirmed system update |
| Reach | Unique replies divided by contacted shipments |
| Cost | Channel, compute and desk spend per incremental avoided return |

In week one reconcile confirmed actions against courier scans daily. Audit conversations across all four languages, opt-out leakage, incorrect slots, duplicate bookings, PIN rejection, missed events and queue age. Pause automated writes on duplicates and stop outreach on any opt-out violation. Review the timeline with the courier before correcting a wrong booking. Restrict transcript access and expire pilot data after evaluation.
