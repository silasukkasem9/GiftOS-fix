# GiftOS Mission 05A: Concurrency and Transaction Architecture Resolution

Assessment date: 2026-12-26
Mode: architecture analysis only; read-only repository inspection
Operating model: Option B - multiple staff members and multiple application instances simultaneously
Approved target data-store direction: Google Sheets as the primary and intended sole operational database

## Document status

- This document is a technical proposal, not an approved implementation specification.
- Mission 03 Revision 3.3 is not treated as approved.
- No source code, database content, spreadsheet content, credentials, dependencies, or Git state was changed.
- Existing implementation behavior is separated from proposed architecture.

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1.0 | 2026-12-26 | Initial concurrency and transaction architecture resolution. |
| 1.1 | 2026-12-26 | Revised the target architecture to Google Sheets as the primary and sole operational database. Preserved prior findings and marked superseded backend-oriented recommendations. Added Sheets-only coordination, recovery, migration, security, operations, and final-risk requirements. |
| 1.2 | 2026-12-26 | Resolved the Revision 1.1 external-coordination conflict in favor of Sheets-native coordination, with explicit source-of-truth ownership, gateway controls, all-or-nothing recovery semantics, refund reservations, failure matrix, and operational limits. |

## 1. Existing implementation findings

### Verified POS and order behavior

The current runtime is MongoDB-based:

- [src/app/api/orders/route.ts](G:/Kiro-workspace/giftos/src/app/api/orders/route.ts) creates an order with embedded items and optionally embedded transactions.
- POS checkout immediately sets `status: 'completed'` and, when a payment method is present, sets `paymentStatus: 'paid'`.
- Subtotal, discount, tax, and total are calculated with JavaScript `Number` values and floating-point arithmetic.
- The order is inserted before inventory deduction.
- Each product line is read independently, stock is reduced with `Math.max(0, current - quantity)`, and stock can therefore be clamped at zero rather than rejected.
- The inventory update and stock-movement insert are separate MongoDB writes.
- Order-number allocation reads `order_number_next` and later updates it with a separate settings write.
- No MongoDB transaction, operation key, or journal wraps order creation, stock deduction, payment recording, and settings update.

The route contains no stock availability preflight. It therefore does not implement the required DRAFT/no-deduction or confirmation/stock-blocking lifecycle.

### Verified inventory behavior

[src/app/api/inventory/adjust/route.ts](G:/Kiro-workspace/giftos/src/app/api/inventory/adjust/route.ts) performs:

1. A product read.
2. A JavaScript quantity calculation.
3. A product inventory update.
4. A separate `stock_movements` insert.

For `out` operations, negative stock is prevented by clamping. For `adjustment`, the quantity is overwritten. The route has no operation ID, no duplicate-movement key, and no transaction.

Concurrent adjustments can use stale quantities and overwrite or lose one adjustment.

### Verified order status behavior

[src/app/api/orders/[id]/route.ts](G:/Kiro-workspace/giftos/src/app/api/orders/[id]/route.ts):

- Updates order status and payment status in one MongoDB `updateOne`.
- Allows status and payment status to be supplied by the caller without a server-side transition table.
- Prevents only direct cancellation of a completed order.
- Does not append an audit event.
- Does not create, restore, or check inventory movements.
- Does not create payment/refund records.
- Does not block completion due to insufficient stock.

### Verified payment/refund behavior

The repository has no separate payment provider integration or refund route:

- SQLite defines `transactions` in [src/lib/db/schema.sql](G:/Kiro-workspace/giftos/src/lib/db/schema.sql).
- MongoDB migration embeds legacy transactions in orders.
- The POS route creates an embedded transaction-like row whenever `payment_method` is supplied.
- There is no provider event ID, provider account scope, event sequence, refund operation ID, or pending/verified settlement state.
- No code preserves original conflicting provider events.
- No refund handling was found.

### Verified concurrency and recovery mechanisms

The repository contains none of the following:

- MongoDB transactions or `withTransaction`.
- A unique operation-ID index for critical writes.
- A duplicate movement key.
- A provider-scoped payment event unique key.
- A refund operation key.
- OperationJournal or recovery checkpoints.
- A distributed lock or centralized mutation queue.
- A durable outbox or retry worker.
- Google Sheets API integration.
- Apps Script coordination.

MongoDB indexes in [src/lib/mongo/indexes.ts](G:/Kiro-workspace/giftos/src/lib/mongo/indexes.ts) provide basic collection indexes but not atomic inventory or payment operations.

### Technical conclusion

The current implementation is unsuitable for a concurrent, transactional POS under the Option B operating model. It is also not a partially implemented Google Sheets transaction system. It is a set of separate MongoDB read-modify-write and append operations.

## 2. Concurrency scenario analysis

### Scenario 1: Two staff sell the final unit

**Initial state:** Product cache quantity is `1`, tracking stock is enabled.

**Concurrent actions:** Both staff submit orders before either inventory write completes.

**Possible inconsistent result:** Both orders are accepted, or one is accepted and the other is accepted while inventory is clamped to `0`. Both sale movements may exist. The order IDs are different even though the available quantity supported only one.

**Required protection:** Atomic order confirmation with a stock reservation/deduction invariant. The product quantity must be checked and changed in the same serialized transaction or compare-and-set operation.

**Recovery behavior:** If one operation fails after a partial write, the operation journal identifies its committed item movements and completed/cancelled state.

**Can Sheets alone guarantee it?** No. A range read followed by a range update cannot atomically validate and reserve stock across two requests.

### Scenario 2: Concurrent inventory adjustments

**Initial state:** Product quantity is `100`.

**Concurrent actions:** Staff A adds `10`; Staff B sets quantity to `95`.

**Possible inconsistent result:** Depending on stale reads and write timing, one action overwrites or loses the other, or a movement count does not reconcile with the cache.

**Required protection:** Append-only movements with a serialized mutation coordinator or transactional movement plus cache update. `adjustment` must be a keyed operation and should not be implemented as an arbitrary read-modify-write.

**Recovery behavior:** Movement append and cache update are checkpointed separately. The movement remains authoritative during reconciliation.

**Can Sheets alone guarantee it?** No. The gateway or backend must serialize writers and enforce operation uniqueness.

### Scenario 3: Simultaneous order confirmations

**Initial state:** Multiple DRAFT orders contain the same product and available stock is equal to or less than the combined request.

**Concurrent actions:** Two or more confirmation requests are processed.

**Possible inconsistent result:** Both read sufficient stock; duplicate or over-deduction occurs; stock cache and movement ledger disagree.

**Required protection:** Serialize confirmation by product or operation group and transactionally validate all line quantities before committing. Use stable order and per-item operation IDs.

**Recovery behavior:** A successful operation records every item. A failed partial item operation records item-level failure and compensates or leaves a replayable terminal state.

**Can Sheets alone guarantee it?** No.

### Scenario 4: Duplicate order-confirmation requests

**Initial state:** An order is in the DRAFT or CONFIRMING state.

**Concurrent actions:** Browser retry and staff retry submit the same confirmation operation ID.

**Possible inconsistent result:** Duplicate order completion, duplicate sale movements, or different totals.

**Required protection:** Unique operation ID and unique per-item operation ID. Repeated same-key requests return the original result or the original in-progress state.

**Recovery behavior:** Duplicate detection precedes stock-cache validation. Existing movements are matched by key and not rejected merely because cache state was stale.

**Can Sheets alone guarantee it?** No, without a durable coordinator or journal external to range writes.

### Scenario 5: Duplicate payment-provider notifications

**Initial state:** A payment is accepted or pending.

**Concurrent actions:** The provider sends the same event more than once, or sends success and failure for the same provider event.

**Possible inconsistent result:** Paid status toggles repeatedly, duplicate settlement is counted, or an original event is overwritten.

**Required protection:** Provider-scoped event uniqueness, append-only event storage, separate conflict evidence, and server-side payment-state derivation.

**Recovery behavior:** First accepted event is preserved. Identical retries are acknowledged without a second mutation. Conflicting events are quarantined as conflict evidence, not silently resolved.

**Can Sheets alone guarantee it?** Not by itself. It needs provider-scoped unique constraints and durable processing state.

### Scenario 6: Simultaneous refunds

**Initial state:** An order has `5000` satang settled.

**Concurrent actions:** Staff A requests a `5000` satang refund and Staff B requests a `1000` satang refund with different operation keys.

**Possible inconsistent result:** Refunded total exceeds settled total or duplicate refund event is counted.

**Required protection:** Serialize refund operations for an order and enforce `refunded_total + refund_amount <= successful_payment_total`. Refund operation IDs and provider refund event IDs must be unique.

**Recovery behavior:** First committed refund wins operationally; later conflicting amount remains pending/rejected according to the approved refund policy and is audited.

**Can Sheets alone guarantee it?** No.

### Scenario 7: Application crash during inventory deduction

**Initial state:** An operation is active and stock cache has not yet changed.

**Possible crash points:**

- Before movement append: no ledger and no cache change.
- After movement append but before LEDGER_WRITTEN: movement exists, cache unchanged.
- After LEDGER_WRITTEN: ledger exists, cache not yet updated.
- After cache update: cache updated, final verification incomplete.

**Required protection:** The crash-recovery lifecycle in Section 4.

**Recovery behavior:** Retry starts from the journal; it must detect the movement by stable operation/per-item ID before stock-cache checks.

**Can Sheets alone guarantee it?** No. Sheets may contain movement rows and cache rows but no durable process supervisor can infer and complete every interrupted step automatically.

### Scenario 8: Crash halfway through a multi-item order

**Initial state:** A five-item order confirms and all items need movements.

**Possible inconsistent result:** Item 1 movement is written while Items 2–5 are not processed; order may remain confirmed or `CONFIRMING`.

**Required protection:** Per-item operation IDs, item checkpoints, and an approved all-or-nothing or compensating policy.

**Recovery behavior:** Reconcile each item. Existing movements are recognized. Missing movements are appended only once. Items already restored or compensated are not reversed twice.

**Can Sheets alone guarantee it?** No.

### Scenario 9: Two application instances process the same operation

**Initial state:** A webhook or retry reaches instances A and B concurrently.

**Possible inconsistent result:** Two journal STARTED rows, duplicate movements/payments, or conflicting final status.

**Required protection:** Shared durable operation key storage and first-writer-wins/compare-and-set semantics. Instance-local locks are insufficient.

**Recovery behavior:** The second instance sees an existing operation and performs the same replay logic or returns the first result.

**Can Sheets alone guarantee it?** No.

### Scenario 10: Two staff edit the same product or customer

**Initial state:** Product or customer record has a known row/revision.

**Possible inconsistent result:** One edit overwrites the other, or stale price/identity is used for an order.

**Required protection:** Optimistic row revision or serialized entity writes. Payment/inventory critical paths must also validate at execution time.

**Recovery behavior:** Reject stale write or merge only explicitly approved fields. An audit record identifies both versions.

**Can Sheets alone guarantee it?** No. Sheets range edits do not expose stable atomic compare-and-set semantics.

## 3. Architecture comparison

### A. Centralized serialized write service

**Design:** All critical mutations reach one mutation service or one horizontally scaled service with shared durable leases/locks and a shared operation journal.

**Guarantees:** A durable coordinator can serialize a product, order, or payment key. It can enforce idempotency and replay state machine transitions.

**Limitations:** It must be continuously available, fence stale leaders, persist operations, and coordinate external provider calls. It does not make Google Sheets a database transaction.

**Durable queue:** Required for webhook/provider work and crash recovery. A queue is not a database lock and must have deduplication and visibility-timeout handling.

**Crash behavior:** An operation remains in STARTED/phase state. Recovery replays based on journal and checks existing movements/events. A worker crash must not be confused with operation failure.

**Queue failure:** Mutation requests fail closed or enter a durable pending state. A queue outage must stop operations that require unavailable coordination rather than update Sheets optimistically.

**Multiple instances:** Shared database/lock and operation journal provide cross-instance coordination. In-memory locks or queues do not coordinate instances.

**Operational cost:** Requires deployment, service discovery/fencing, database storage, observability, backups, and runbooks.

### B. Google Apps Script gateway using LockService

**Design:** Apps Script is the only writer and uses `LockService` to serialize critical mutations.

**Guarantees:** LockService can prevent overlapping script executions when the lock scope and execution pattern are correct. It can append movements/events and update caches from the same script context.

**Limitations:**

- LockService scope and lock duration must cover all critical writers.
- Apps Script quotas, execution time, service availability, and webhook retries remain constraints.
- `LockService` does not protect direct Sheets API writes that bypass the gateway.
- Apps Script cannot provide an atomic transaction across Sheets ranges, external providers, and other services.
- It lacks a general durable relational transaction journal unless another store is used.

**Direct Sheets writes:** A staff member or service account using the Sheets API can modify application cells outside the lock, defeating concurrency guarantees.

**Latency and reliability:** Repeated 429/timeout behavior can leave partial writes; gateway dead-letter/recovery logic is mandatory.

**Operational cost:** Moderate to start, but version control, testing, quotas, deployment permissions, observability, and recovery remain significant.

### C. Transactional operational backend

**Design:** MongoDB or another transactional database is the operational source of truth. Google Sheets receives synchronized projections. Critical writes occur in backend transactions.

**Guarantees:** Transactional inventory, order, payment, refund, journal, and audit operations can be committed atomically. Compare-and-set and unique constraints provide concurrency and idempotency.

**Limitations:** Sheets projection can lag or fail. Sheets cannot participate in the backend transaction and must not be used as evidence of a committed backend operation.

**Synchronization:** A durable outbox records Sheets projection tasks. A worker retries writes with idempotent row IDs and reconciliation checks.

**Source-of-truth implication:** Backend is authoritative for critical operations. Sheets becomes an operational view/export, not the sole primary store unless the owner changes the product direction.

**Operational cost:** Highest, but strongest. It requires database operations, backups, migrations, monitoring, secrets, and projection reconciliation.

### Alternative recommendation

No in-memory queue, Apps Script lock alone, or Sheets range batching can replace durable transaction/state guarantees. The strongest proposal for Option B is a transactional operational backend plus a Sheets projection.

## 4. Multi-item inventory recovery lifecycle

> **Revision 1.1 correction:** The lifecycle below is the crash-recovery model for
> an initial implementation proposal. It is superseded for backend operations
> by the atomic transaction model in Revision 1.1 below. An ordinary backend
> transaction must not be described as separately committing journal checkpoints.

### Stable operation identifiers

- **Operation ID:** One UUID/ULID representing a complete confirmation or inventory adjustment.
- **Per-item operation ID:** One UUID/ULID for each product/variant line, derived from or independently stored with the parent operation.
- **Movement ID:** One append-only movement key equal to the per-item operation ID or a documented hash of operation ID plus item ID.
- **Idempotency key:** Required at the application/API boundary and duplicated in the journal.
- **Row/revision ID:** Used to reconcile cache/projection rows.

Every operation must be immutable after creation. The journal stores the actor, operation type, order/adjustment reference, requested items, timestamps, and terminal state.

### Lifecycle

1. **Operation creation**
   - Validate actor, item identities, quantities, and satang rules.
   - Create journal record with status `STARTED`.
   - Unique operation ID prevents duplicate processing.

2. **STARTED**
   - Load stock and validate all items in the transaction/serialized lock.
   - Reject before movement if insufficient stock or invalid item.

3. **Inventory movement append**
   - Append one movement for each item with its stable movement ID.
   - Movement rows are append-only and preserve requested quantity/delta.

4. **LEDGER_WRITTEN checkpoint**
   - Record that all movement IDs for the operation exist or each item exists in the journal.
   - A movement append success but crash before this checkpoint is recoverable.

5. **Product stock cache update**
   - Atomically update the product/variant cache or derive it from the movement journal.

6. **CACHE_UPDATED checkpoint**
   - Record cache version/result for each item.

7. **Final verification**
   - Recompute or query cache versus ledger.
   - Verify no negative stock and no missing movements.

8. **COMPLETED**
   - Terminal state only after final verification.

### Crash after movement append but before LEDGER_WRITTEN

On retry:

1. Load the existing operation journal by operation ID.
2. Search movements by stable per-item/movement ID, not merely product and quantity.
3. Mark the already-existing movement as found and acknowledge it.
4. Do not reject the operation or append a second movement because the stock cache may not reflect it.
5. Reconcile remaining movements.
6. Continue from LEDGER_WRITTEN, update cache, verify, and complete.

The stock-cache mismatch is a recovery state, not proof of duplicate movement.

### Partial multi-item recovery

For an all-or-nothing operation:

- Each item is `PENDING`, `MOVEMENT_WRITTEN`, `CACHE_UPDATED`, `FAILED`, or `COMPLETED`.
- Existing movements are never appended twice.
- Missing movements are written once.
- Cache updates are then reconciled per item.
- If a terminal failure is unavoidable, append compensating movements according to the operation policy and record `COMPENSATED` for every reversed item.

For a compensating transaction:

- Compensation movement ID must differ from the original and be linked to the original operation.
- Compensation must also be idempotent.
- A compensated item is not deleted from the original ledger.

### Concurrent operations for the same product

All operations affecting the same product must enter a shared serialized lock or backend transaction that includes stock validation and movement append. The retry should not recompute a cache result from stale data.

If a ledger-first design is used:

- Do not update cache based on stale quantity.
- Append movements and reconcile cache by summing movements or processing them in committed sequence.
- Every cache projection stores the last fully processed movement ID/version.

### Terminal failures

An operation becomes terminally failed only after:

- Invalid item or insufficient stock.
- Expired retry window.
- Coordinator unavailable beyond the approved limit.
- Repeated permanent API failure.
- Human or system reconciliation identifies an unrecoverable mismatch.

Terminal failure must preserve evidence and expose the failed phase. It must not silently delete movements or rewrite cache.

## 5. Payment and refund idempotency

### Provider event ingestion

Every provider event must be preserved as original evidence:

- Provider
- Provider account/merchant scope
- Provider event ID
- Event type and provider status
- Provider sequence/version when available
- Payload hash
- Received timestamp
- Processing timestamp
- Operation/result state

Uniqueness is provider-scoped. A provider event ID has no global meaning. The recommended key is `(provider, provider_account_id, event_id)`.

### Duplicate events

- Resolve existing event by provider-scoped key before mutation.
- Identical duplicate returns the previous processing result.
- No payment/refund totals are changed twice.
- A duplicate with a changed payload hash is evidence of conflict and must not overwrite the original event.

### Out-of-order events

No event is accepted solely because it arrived later in wall-clock time. Rules depend on provider event sequence/version and the approved state machine.

- A lower sequence can be recorded but must not reverse a higher independently verified state.
- A higher sequence can advance pending/settled state only under approved provider semantics.
- Unknown sequence is stored and processed for reconciliation, not assumed.

### Conflicting notifications

Conflicting evidence is stored in separate event and conflict records:

- Original event A
- Original event B
- Conflict reason
- Independent verification state
- Human/system resolution

The system must not overwrite one provider event with another. Independently verified settlement means the backend has evidence that the provider or approved reconciliation source confirms settlement. It must not infer settlement merely from a staff UI or success redirect.

### Pending payment

A pending payment creates pending exposure only. It must not increase successful payment total or mark the order PAID.

If a pending event expires or is rejected, remove pending exposure and record the terminal event.

### Overpayment

Successful payment total greater than order total is an overpayment state. The system must reject automatic completion or separately trigger an approved refund/credit workflow.

Pending plus successful payments must not exceed allowed exposure without a policy decision.

### Partial payments

The order may enter `PARTIALLY_PAID` only if successful payments are greater than zero and less than order total, with no unresolved conflicting settlement state.

### Refunds

Each refund request uses a stable refund operation ID and each provider refund uses a provider-scoped refund event ID.

Rules:

- Refund request amount must be positive.
- Refund amount must be in integer satang.
- Refunded total must not exceed successfully settled amount.
- Duplicate refund operation IDs return the previous result.
- Duplicate provider refund events do not count twice.
- Refunds cannot succeed for an amount greater than the available refundable balance.
- Cancelled paid orders require a separate outstanding-refund decision.

### Application crash

Payment/refund processing:

1. Persist provider event and operation journal before state calculation.
2. Advance operation state as events are received.
3. Perform provider verification or finalization.
4. Update payment/refund ledger.
5. Derive order payment state.
6. Reconcile Sheets projection.

On retry, event uniqueness and operation IDs determine whether mutation is replayed or complete.

## 6. Financial invariants

All money is integer satang. JavaScript `Number` must not be used for conversion or arithmetic if a value may exceed `MAX_SAFE_INTEGER`.

### Core formulas

- `order_total_satang`
  - `subtotal_satang - discount_satang + tax_satang`
  - `0 <= discount_satang <= subtotal_satang`
  - `tax_satang >= 0`

- `successful_payment_total_satang`
  - Sum of successful, independently verified payment events
  - Partial and pending events are excluded

- `pending_payment_exposure_satang`
  - Sum of pending provider attempts that have not expired or reached a terminal rejection

- `refunded_total_satang`
  - Sum of successful refund events

- `outstanding_balance_satang`
  - `order_total_satang - successful_payment_total_satang + refunded_total_satang`
  - Negative result indicates overpayment or invalid state

- `refundable_balance_satang`
  - `successful_payment_total_satang - refunded_total_satang`

### Numeric validation

Reject:

- Non-integer values
- Negative prohibited values
- Exponents or locale-formatted strings not explicitly parsed
- Decimal-point or fractional satang values
- Values not representable as exact integers
- Values with absolute magnitude above the approved satang maximum
- JavaScript `Number` values above `MAX_SAFE_INTEGER`

Parsing should use exact integer or BigInt-capable server code and safe string/bounded conversion. Sheets cells containing satang should ideally store protected integer text to avoid client float conversion.

### Valid payment status transitions

The order-level payment status is derived from the ledger and must not be set by an arbitrary status update:

- `UNPAID`
- `PENDING`
- `PARTIALLY_PAID`
- `PAID`
- `OVERPAID`
- `REFUND_PENDING`
- `PARTIALLY_REFUNDED`
- `REFUNDED`
- `CONFLICT`

Derivation proposal:

- `UNPAID` when successful payments and refunds are zero and pending exposure is zero.
- `PENDING` when successful payments are zero and pending exposure is greater than zero.
- `PARTIALLY_PAID` when `0 < successful_payment_total < order_total` and no unresolved conflicting settlement.
- `PAID` when `successful_payment_total == order_total`, `refunded_total == 0`, and pending exposure is zero.
- `OVERPAID` when `successful_payment_total > order_total`.
- `REFUND_PENDING` when approved/refundable refund work exists but provider settlement is unresolved.
- `PARTIALLY_REFUNDED` when `0 < refunded_total < successful_payment_total`.
- `REFUNDED` when `refunded_total == successful_payment_total`.
- `CONFLICT` when provider evidence or independently verified evidence is contradictory.

An order must not become PAID when successful payment equals the order total while unresolved pending attempts could alter the provider result. Any pending exposure at the exact success boundary requires policy approval.

## 7. Recommended architecture

### Proposed architecture

> **SUPERSEDED BY REVISION 1.1 — Google Sheets-only target**
>
> The following proposal was based on an earlier target that allowed a
> transactional backend to remain authoritative. It is retained for comparison
> only. It must not be implemented as the permanent architecture under the
> approved human decision.

The proposed recommendation is:

1. A transactional operational backend is the authoritative store for inventory, orders, payment events, refunds, journal, audit, and critical product/customer state.
2. A centralized mutation service or one horizontally scaled backend service set is the only critical writer.
3. Google Sheets is synchronized as an operational projection/export.
4. A durable operation journal/outbox is committed with the business operation.
5. A projection worker batches and retries approved Sheets writes.
6. Direct application-managed tab edits are restricted or prohibited.

This recommendation requires human approval. It intentionally does not claim that Google Sheets is the sole primary store.

### Why it fits multiple simultaneous staff

- Backend transactions or shared locks protect stock across instances.
- Operation IDs deduplicate retries.
- Provider events are unique provider-by-provider and append-only.
- Per-item journal records allow crash recovery.
- Sheets projection failures do not undo a committed backend operation.

### Concurrent inventory protection

Inventory confirmation is serialized by product/variant or executed in a transaction that prevents stale quantity updates. The movement ledger is append-only. The product cache is a projection and can be rebuilt.

### Multiple application instances

Instance coordination uses shared durable operation records and locks/transactions, not process memory.

### Payment/refund idempotency

Provider events and operation requests use durable unique keys. Original events are never overwritten. Conflicts become explicit records.

### Interrupted operation recovery

A worker or replay endpoint loads the journal, checks existing movements/events, completes missing checkpoints, reconciles cache, and then marks the operation complete or terminally failed.

### Coordination unavailable

The system fails closed for operations that require inventory/payment coordination:

- No new confirmation or refund is accepted if the coordinator cannot durably record STARTED.
- Existing in-progress operations are not projected as completed.
- Staff receive an unavailable/retry response.
- Queued provider events remain pending and are retried.
- UI cache values do not prove a completed backend operation.

### Achievable guarantees

With an approved backend:

- One accepted confirmation per stable operation.
- No duplicate movement/payment/refund caused by retries.
- Serialized or atomic stock state changes.
- Recoverable partial operations.
- Durable audit and conflict evidence.
- Controlled reconciliation with Sheets.

Not achievable:

- A transaction spanning Google Sheets and an external provider.
- Direct Sheets edits and database-style uniqueness without a gateway.
- A guarantee that Sheets reflects backend state at exactly the commit instant.
- A Sheets-only guarantee that no stale range edit is possible.

## 8. Failure and recovery matrix

| Failure | Durable result | Required recovery |
|---|---|---|
| Before journal STARTED | No operation exists | Return retryable failure; no stock/payment mutation |
| STARTED, before stock validation | Operation is pending | Replay validation under shared lock |
| Insufficient stock | Operation failed | No movements; return rejection |
| Movement appended, before LEDGER_WRITTEN | Movement exists; journal incomplete | Find movement by item/movement ID; do not duplicate |
| LEDGER_WRITTEN, cache unchanged | Ledger authority is complete | Reapply cache update and checkpoint |
| Cache updated, verification incomplete | Cache may need reconciliation | Recompute/cache reconcile; complete once verified |
| Multi-item partial movement | Some item checkpoints exist | Process each item independently by per-item ID |
| Sheets outage after backend commit | Backend authoritative state committed | Outbox/retry worker; UI may show pending projection |
| Duplicate confirmation | Existing operation result | Return original result or replay original outcome |
| Provider duplicate event | Original event exists | Acknowledge and do not mutate totals |
| Conflicting provider events | Conflict evidence exists | Keep original events; verify independently; resolve explicitly |
| Duplicate refund | Existing refund operation/event | Return original result; do not count twice |
| Refund over settled amount | Rejected/refusal record | No refund state mutation; preserve reason |
| Provider timeout | Event/operation pending | Retry verification with provider event scope |
| Crash before refund provider call | Refund journal STARTED | Replay provider call with refund operation ID |
| Crash after provider call, before ledger write | Provider event may exist, ledger incomplete | Verify provider event; ingest once |
| Sheets direct edit conflict | Sheet may differ from backend | Stop projection or quarantine conflict; reconcile to backend |
| Coordination unavailable | Operations cannot be durable | Fail closed or defer provider work; do not optimistic-write |

## 9. Google Sheets sole-primary-store conclusion

> **SUPERSEDED BY REVISION 1.1 — approved target is now Sheets-only**
>
> The earlier answer is retained as historical analysis, but it is not the
> recommendation for Revision 1.1.

**Answer: No, not with the stated reliability requirements for multiple simultaneous staff and transactional inventory operations.**

Google Sheets can be a primary ledger only if a separate transactional coordination and recovery model is accepted, and only in a strictly controlled gateway. Google Sheets range writes, Apps Script lock scope, or batching do not provide database transactions across all critical operations.

A strictly Sheets-only operational design would require:

- A single serialized gateway for every writer.
- Durable external or in-sheet operation/journal state.
- Provider scoped event uniqueness.
- Quota-safe recovery and retries.
- Direct-edit prevention at a hard API/workbook boundary.
- Independent backup and reconciliation.

Those requirements are effectively a distributed coordination system around Sheets. If the product remains directionally committed to Google Sheets, the safest compromise is Sheets as a projection/export and a transactional backend as the operational ledger. This must be approved before any implementation.

## 10. Unresolved technical questions

1. Which transactional backend is approved for OperationJournal and critical state?
2. Is Google Sheets allowed to remain a projection only, or must it contain the authoritative accepted record?
3. Is an all-or-nothing confirmation required for all items, or may an operation partially confirm and compensate?
4. Should stock be reserved on DRAFT or deducted only on confirmation?
5. What is the maximum retry window for in-progress operations?
6. What constitutes independently verified settlement for each payment provider?
7. What provider event sequence fields are available and trusted?
8. How are pending payments allowed to expire?
9. How is an overpayment handled automatically or manually?
10. What is the approved partial-refund state model?
11. Are cancelled paid orders blocked until outstanding refunds settle?
12. What is the maximum satang and decimal precision policy?
13. What stable ID format is used for operations and movements?
14. Which actor enum values are canonical?
15. How are stale product/customer versions handled at confirmation?
16. What concurrency key should serialize a product: product ID, variant ID, or both?
17. What happens if one item in a multi-item confirmation fails stock validation while prior items have not committed?
18. What is the reconciliation authority for Sheets if direct edits are detected?

## 11. Human decisions required before Mission 05B

Before implementation planning in Mission 05B, human owners must approve:

- The transactional backend or Sheets-only exception model.
- Centralized mutation service versus Apps Script gateway.
- Google Sheets source-of-truth versus synchronized projection.
- Operation, movement, and journal schemas.
- All-or-nothing versus partial inventory confirmation.
- Stock reservation/confirmation semantics.
- Payment/refund state machines and provider-event uniqueness scope.
- Pending/overpayment/partial payment/partial refund rules.
- Integer satang limits and exact parsing policy.
- Actor enums and audit requirements.
- Direct edit policy and protected range authority.
- Coordination availability and fail-closed behavior.
- Cutover, rollback, and reconciliation ownership.

## Revision 1.1 historical addendum — Transaction and recovery corrections

> **Superseded by the approved Google Sheets sole-operational-database
> revision below.** These backend corrections remain useful comparative
> analysis but are not the target recommendation.

### A. Corrected transaction boundaries

#### A1. Backend transaction boundary

The recommended backend is a transactional database. For order confirmation,
the following changes must commit as one backend transaction:

- Stable operation ID deduplication.
- Stock validation for every product/variant line.
- Inventory deduction for every line.
- Unique inventory movement creation for every line.
- Order status transition to `COMPLETED` or the approved terminal state.
- Order confirmation result.
- Audit evidence for the confirmation.
- One or more outbox events for Google Sheets projection.
- Any backend journal or operation-result fields.

The transaction must abort completely if:

- Any line lacks sufficient stock.
- An inventory or movement write violates a unique constraint.
- The order or operation state has changed incompatibly.
- Audit/outbox creation fails for the operation.
- A write conflict or transient transaction abort prevents a valid commit.

If the transaction commits, the entire confirmation result is authoritative:

- Every stock deduction and movement is committed.
- The order is confirmed.
- Audit evidence and the operation result are durable.
- Outbox events exist for asynchronous Sheets delivery.

There is no independently committed `STARTED`, `LEDGER_WRITTEN`,
`CACHE_UPDATED`, or `COMPLETED` backend phase. Those names may be useful only
for a non-transactional projection or recovery protocol. A committed backend
transaction ends with an authoritative result. A crash after commit leaves the
operation committed and the retry sees the existing operation result; it must
not deduct stock again.

If the transaction aborts, none of its writes are durable. Retry replays from
the operation ID and revalidates current stock. It must not detect or emit a
partial movement as an ordinary success.

#### A2. Google Sheets projection boundary

Google Sheets delivery is asynchronous and is not part of the backend
transaction. A backend commit creates an outbox event; an external projection
worker then:

1. Reads the outbox event.
2. Detects the event ID and target sheet/range.
3. Applies an idempotent projection keyed by stable target or operation IDs.
4. Records delivery attempt/result in the backend.
5. Retries transient errors.
6. Dead-letters permanent failures after approved retry limits.

Sheets projection may fail or lag after the backend commit. That does not undo
the order or inventory deduction. It requires reconciliation, not a backend
compensation transaction.

### B. Corrected all-or-nothing inventory confirmation

#### B1. Confirmed initial model

The initial order-confirmation model should be all-or-nothing:

- DRAFT or other pre-confirmation orders do not deduct or reserve stock.
- On confirmation, validate every tracked product/variant line.
- Use product/variant ID, not display name or SKU alone, to identify stock.
- Confirm that the quantity is a valid positive integer or approved inventory
  unit and that the available quantity is sufficient.
- Serialize or transactionally conflict-check all affected inventory records.
- If every line passes, deduct all quantities, create every unique movement,
  confirm the order, write audit evidence, and create outbox events in one
  backend transaction.
- If any line fails, abort the entire transaction and return
  `INSUFFICIENT_STOCK` or `INVALID_INVENTORY_LINE` with the affected line IDs.
- Do not decrement any successful line when another line lacks stock.

#### B2. Identity and uniqueness

- **Operation ID:** unique confirmation operation key at the API boundary.
- **Per-item operation ID:** unique key for each order item.
- **Inventory movement ID:** unique stable key derived from or equal to the
  per-item operation ID.
- **Transaction conflict:** rerun or abort retry once the latest inventory
  state is loaded.
- **Duplicate confirmation:** a matching operation ID returns the original
  committed result or the original rejection. It never enters stock validation
  again as a new deduction.

A retry after commit must find the operation result and return the same result.
A duplicate request with a different operation ID is a separate request and
must revalidate stock.

#### B3. Backend and projection recovery

Backend crash recovery:

- Before the transaction commits: the transaction is aborted; no inventory,
  order, movement, audit, or outbox result is durable.
- After the transaction commits: every backend change is durable; there is no
  partial inventory state.
- Duplicate delivery/retry is blocked by operation and movement uniqueness.

Sheets projection recovery:

- A missing or stale projection is repaired from the backend record/outbox.
- A duplicate projection delivery must be deduplicated by operation/movement ID.
- A projection conflict with direct edits must be quarantined or reconciled
  against the backend, never silently overwritten.

### C. Refund concurrency and refundable-balance model

#### C1. Required totals

The following totals are exact integer-satang values:

- `settled_total = sum(SUCCESSFUL_SETTLED payment events)`
- `successful_refund_total = sum(SUCCESSFUL_PROVIDER_CONFIRMED refund events)`
- `pending_refund_exposure = sum(PENDING refund reservations that have not expired,
  been cancelled, failed, or provider-verified as terminal)`
- `failed_refund_total = sum(FAILED refund requests)`; it is informational and
  does not reduce refundable balance
- `reserved_refund_total = sum(APPROVED_AND_RESERVED refund operations)`
- `available_refundable_balance = settled_total - successful_refund_total -
  reserved_refund_total`

`reserved_refund_total` includes pending refund requests even if a provider call
has not started, while approved but not yet provider-verified refunds remain
reserved until terminal state.

A refund is rejected if:

- Refund satang is not an exact positive integer.
- Refund satang exceeds `available_refundable_balance`.
- The order is not in an approved refundable state.
- The refund operation ID is already associated with a different amount/order.

#### C2. Atomic reservation

Two simultaneous refund requests must reserve against the same refundable
balance atomically. The backend transaction must:

1. Validate the order and settled/refund totals.
2. Add or increase a reserved refund amount.
3. Create a unique refund operation record.
4. Create the provider refund work/outbox record.
5. Write audit evidence.
6. Commit the reservation and all journal/outbox records together.

The second request fails if the first reservation consumes the balance. The
reservation survives provider timeout or application crash and is reconciled
through the refund operation.

#### C3. Provider success before application recording

If the provider refunds money but the application crashes before processing the
provider event:

- The provider event remains provider-verified evidence, subject to provider
  verification or replay.
- On recovery, the application ingests the provider event by its provider-scoped
  event ID.
- The backend transaction marks the refund operation successful, releases the
  reservation, adds the confirmed refund, and creates the Sheets outbox event.
- A retry must not call the provider refund API again if the provider refund
  operation already exists and has a provider refund ID or verified event.
- The failed application state is recoverable; it must not silently double-issue
  or recreate the refund.

If the provider call outcome is unknown, the refund reservation remains pending
until the provider is queried or an approved timeout/cancel policy resolves it.
Provider success may exist even though no local success notification arrived.

### D. Corrected payment exposure formulas

- `order_total_satang = subtotal_satang - discount_satang + tax_satang`
- `successful_payment_total_satang = sum(successful, independently verified
  settlement events)`
- `pending_payment_exposure_satang = sum(pending attempts not yet terminal or
  expired)`
- `available_payment_capacity_satang = max(order_total_satang -
  successful_payment_total_satang, 0)`
- `overpayment_satang = max(successful_payment_total_satang -
  order_total_satang, 0)`
- `refunded_total_satang = sum(successful provider-confirmed refund events)`
- `pending_refund_exposure_satang = sum(refund reservations not terminal)`
- `available_refundable_balance_satang = successful_payment_total_satang -
  successful_refund_total_satang - reserved_refund_total_satang`
- `outstanding_balance_satang = order_total_satang -
  successful_payment_total_satang + successful_refund_total_satang`

Available refundable balance must never be negative. Outstanding balance may
be negative only for overpayment and must otherwise be an explicit
overpayment/refund state.

#### D1. Simultaneous pending attempts

Multiple payment attempts may both settle. The backend must preserve every
provider event and derive the aggregate successful total. Pending exposure must
be bounded or rejected under an approved policy.

Recommended policy:

- Start pending attempts only within approved available/aggregate payment
  capacity.
- A pending attempt does not itself make an order paid.
- Pending attempts expire at a provider- and operation-defined deadline.
- Cancellation is attempted with a provider operation ID, but provider
  cancellation is not assumed successful.
- Late successful settlement is preserved and converted to overpayment,
  partial-paid, or conflict handling according to provider verification.
- Pending exposure is released only on expiration, cancellation confirmation,
  provider failure, or independently verified terminal settlement.

Payment capacity must not be increased simply because an attempt is cancelled
until the provider confirms the cancellation or its terminal state is otherwise
verified.

### E. Deterministic payment-state precedence

Payment status is derived only from backend ledger facts. No API route may assign
it directly.

| Precedence | State | Derivation |
|---|---|---|
| 1 | `CONFLICT` | Conflicting provider evidence is unresolved or independent verification disagrees |
| 2 | `CANCELLED_WITH_UNRESOLVED_REFUND` | Order cancelled and settled payment exists with pending/refund work unresolved |
| 3 | `CANCELLED` | Order cancelled, no settled payment requiring refund, and no unresolved refund |
| 4 | `REFUND_PENDING` | Successful settlement exists and pending refund exposure is greater than zero |
| 5 | `REFUNDED` | Refunded total equals successful payment total and successful payment is greater than zero |
| 6 | `PARTIALLY_REFUNDED` | Refunded total is greater than zero and less than successful payment total |
| 7 | `OVERPAID` | Successful payment total is greater than order total |
| 8 | `PAID` | Successful payment total equals order total, refunded total is zero, no conflict, and no pending payment/refund exposure |
| 9 | `PARTIALLY_PAID` | Successful payment total is greater than zero and less than order total, with no conflict |
| 10 | `PENDING` | Successful payment total is zero and pending payment exposure is greater than zero |
| 11 | `UNPAID` | No successful or pending payment and no refund exposure |

Additional precedence rules:

- Conflict overrides every derived payment state.
- Cancelled with unresolved refund overrides ordinary refund/paid states.
- Refunded/partially refunded takes precedence over PAID/PARTIALLY_PAID.
- A successful payment exactly matching the order total does not become PAID
  while unresolved conflicting or pending attempts remain according to approved
  payment policy.
- Pending refund exposure prevents a clean PAID or REFUND state only when the
  approved refund state machine requires it.
- Status and payment status are independent; cancellation never automatically
  creates a refund.

### F. MongoDB deployment feasibility

#### F1. Verified repository facts

Verified from [src/lib/mongo/client.ts](G:/Kiro-workspace/giftos/src/lib/mongo/client.ts):

- The repository uses `MongoClient` and a database named `giftos`.
- The connection options set pool, selection, and connect timeouts.
- No `readConcern`, `writeConcern`, or transaction API is configured in source.
- No `withTransaction` or transaction/session code exists.
- Unique and ordinary indexes are declared in
  [src/lib/mongo/indexes.ts](G:/Kiro-workspace/giftos/src/lib/mongo/indexes.ts),
  but no transaction-specific indexes or operation/refund/provider-event indexes
  exist.

The repository configuration references a MongoDB URI environment variable and
does not contain deployment topology settings. The repository cannot verify
whether the Atlas deployment is a replica set or sharded cluster.

#### F2. Deployment requirements

MongoDB transactions require an appropriate deployed topology and supported
MongoDB/driver versions. Replica-set or sharded-cluster configuration is a
deployment fact, not something application package dependencies prove.

Before transaction approval:

- Verify the live deployment topology.
- Verify transactions are enabled and supported.
- Verify database privileges permit transaction writes and required indexes.
- Set explicit read concern, write concern, and retry policy under human approval.
- Test write conflicts and transaction retry behavior in a deployment-matching
  environment.
- Verify snapshot/backup and restore procedures.
- Define operational cost, monitoring, replica lag, and failover behavior.

These facts remain unverified until deployment access or a configuration record
is independently reviewed. This is not a claim that the current MongoDB deployment
supports transactions.

### G. Strengthened outbox and journal design

#### G1. Records committed by a backend transaction

In a critical backend transaction, commit together:

- Business operation record with stable operation ID.
- State/result fields for the operation.
- Inventory movements and stock changes.
- Order status and audit evidence.
- Payment/refund state and provider event references.
- One or more outbox event records.

An operation result is not a sequence of independent journal checkpoints.
An OperationJournal entry is the business-operation and recovery record. It may
also contain recovery checkpoints, but those are descriptive states for an
operation that remains one backend transaction, not independent commits.

#### G2. Outbox event uniqueness

Every outbox event has:

- Stable event ID.
- Operation ID.
- Target entity/tab.
- Payload hash or immutable payload version.
- Event type.
- Created timestamp.
- Delivery status.
- Attempt count.
- Next attempt timestamp.
- Last error code.
- Terminal/dead-letter state.

`event_id` is unique. `operation_id + target + payload version` may be unique
when one logical projection has multiple target representations.

#### G3. Delivery and retry

- Delivery worker claims events with a lease or compare-and-set.
- Transient 429/5xx/network errors use exponential backoff and bounded attempts.
- Permanent validation or credential errors require dead-letter handling.
- A successful delivery stores a verified projection reference/checksum.
- Duplicate delivery is safe because Sheets application writes use operation,
  movement, or event IDs and update/append behavior approved for each tab.

#### G4. Permanent failure

Permanent failure moves an event to `DEAD_LETTERED`, preserving the original
payload and error, and requires an operator/reconciliation action. It must not
rewind or reverse a committed backend operation.

Projection reconciliation compares backend operation/result and outbox state
against approved tab rows. It must not treat a Sheet as proof that the backend
committed.

## 12. Completion status

### Verified

- Existing POS, inventory, order status, and payment representations.
- Absence of refund implementation.
- Absence of transactions, idempotency, OperationJournal, and distributed coordination.
- Absence of Google Sheets integration.

### Technical conclusions

- Google Sheets range operations and batching do not provide database transactions.
- Multiple staff and instances require shared durable coordination.
- Movement append and cache update require crash checkpoints.
- Payment/refund processing requires provider-scoped idempotency and append-only evidence.

### Proposal

- Transactional operational backend with Google Sheets projection.
- Centralized mutation processing and durable journal/outbox.
- Exact satang and explicit state transitions.

### Not implemented

- No implementation, migration, database write, spreadsheet write, dependency change, credential change, or Git state change.

---

# Revision 1.1 — Google Sheets Sole-Operational-Database Direction

## R1. Approved revision and retained findings

The human-approved direction is that Google Sheets will be the primary and
intended sole operational database for GiftOS. MongoDB must not remain a
permanent operational database or undisclosed second source of truth. Existing
verified findings in Sections 1-6 of Revision 1.0 remain valid. In particular,
the current POS uses floating-point calculations and can oversell or clamp
stock, and the repository has no transaction, operation journal, provider-event
uniqueness, or refund implementation.

This revision defines the safest proposed implementation if the Sheets-only
direction is approved by technical review. It does not claim that Google Sheets
provides database transactions or that LockService makes partial writes atomic.

## R2. Sheets-only coordination architecture

### R2.1 Target topology

1. Next.js hosts staff-facing APIs and provider webhooks.
2. A controlled server-side gateway is the only application writer to the
   spreadsheet.
3. Google Apps Script or a server-side Sheets API gateway validates every
   mutation, actor, idempotency key, referential reference, enum, and integer
   satang value.
4. Google Sheets stores all business-domain data: users and roles,
   organizations/settings, categories, products and variants, inventory,
   append-only inventory movements, suppliers, customers and membership,
   wrapping, orders and items, payment attempts/events/refunds, finance,
   expenses, devices, audit logs, and other approved application domains.
5. Staff never receive edit access to application-managed sheets.
6. Every Next.js application instance sends mutations through the same gateway
   and the same durable coordination mechanism.
7. No API route calls the Sheets API or Apps Script mutation endpoint directly
   outside the gateway abstraction.

### R2.2 Minimum coordination mechanism

> **Revision 1.2 resolution:** The external-coordination-store recommendation
> below is superseded for the approved target. Revision 1.2 selects
> Sheets-native coordination. This historical text is retained to show why an
> external store was considered and why it would introduce a second database.
> It must not be implemented as a permanent authoritative store.

`Apps Script LockService` alone is insufficient.

**Mutual exclusion:** `ScriptLock` can fence overlapping executions in the same
Apps Script deployment and is the preferred LockService scope for critical
mutations. `DocumentLock` and `UserLock` do not provide sufficient cross-user,
cross-instance serialization. Lock scope must be per mutation domain or,
conservatively, the script-wide critical-mutation lock.

**Insufficient guarantees:** LockService does not provide:

- atomicity across multiple Sheets API requests;
- rollback after a timeout or partial range write;
- durable operation state independent of the gateway execution;
- protection from direct Sheets or service-account writes;
- provider-call atomicity;
- unique constraints;
- crash recovery if the execution record is lost;
- guaranteed cross-deployment or failover behavior.

The minimum additional mechanism is a durable external coordination record
store for:

- operation STARTED/phase/result records;
- stable operation and per-item/movement keys;
- provider-scoped event keys;
- refund reservation records;
- distributed leases/lock fencing;
- outbox/work/recovery records.

The coordination store must not become a permanent business source of truth.
It may contain only coordination, idempotency, and recovery metadata derived
from immutable request and Sheets results. If a coordinator database is used,
MongoDB is permitted only as temporary migration/rollback infrastructure and
must be retired from operational use after cutover acceptance. The coordination
store selection and retention policy require approval before implementation.

### R2.3 Guarantee classifications

**Can be guaranteed with an approved gateway and durable coordinator:**

- mutual exclusion for accepted gateway executions;
- no duplicate accepted inventory movement/payment/refund by stable ID;
- detection of stale or repeated requests;
- append-only original event preservation;
- refill/reconciliation of a cache from the append-only ledger;
- fail-closed behavior while coordination is unavailable.

**Atomic only when one Sheets API request is applied:** an individual range
write or append can be atomic at the provider's request boundary.

**Not made atomic:** movement append plus cache update, multi-item movement
sets, order state plus payment state plus audit row, provider call plus Sheet
update, or a gateway timeout response.

**Best-effort:** Apps Script availability, Sheets API delivery, quota-based
retry completion, direct-edit detection, and eventual reconciliation.

**Cannot be guaranteed:** cross-request rollback, hard database isolation,
provider/Sheets atomic commits, strong uniqueness against an unauthorized direct
writer, or zero data loss under provider or spreadsheet outage.

## R3. Reassessment of the concurrency scenarios

For Scenarios 1-10 below, the gateway assigns a stable operation key before
processing and serializes mutations through the same lock and durable journal.

| Scenario | Required behavior and persistence sequence |
|---|---|
| 1. Final unit sold twice | `STARTED`, validate all product/variant lines under the shared lock, append one movement per item, update cache/verified ledger, write order completion and audit, then `COMPLETED`. The second request fails stock validation or finds the existing operation result. Never clamp zero. |
| 2. Same inventory item updated twice | Serialize by product/variant key. Append both keyed movements in order if distinct operations. Recompute the cache from the ledger or apply the serialized delta. Audit the resulting revision. |
| 3. Two staff edit one order | Serialize order writes. Preserve a row revision and reject stale writes, or merge only server-approved fields. Payment/inventory-critical fields are derived server-side, never caller-supplied. |
| 4. Simultaneous inventory adjustments | One operation records the keyed movement append and cache reconciliation checkpoint; another waits or revalidates. The append movement is never deleted. |
| 5. Duplicate POS submission | Stable POS operation ID is recorded before mutation. Duplicate returns the original order/result. A browser retry with no operation ID must receive an opaque client token or be treated as a new request. |
| 6. Duplicate payment event | Key `(provider, provider_account_id, event_id)`. Persist original payload/hash first. Repeated identical events return the prior result and add no successful total. |
| 7. Conflicting payment event | Preserve both originals and payload hashes, create conflict evidence, derive `CONFLICT`, and prohibit automatic successful-total update until independent verification. |
| 8. Concurrent refund requests | Reserve refundable capacity atomically in the coordinator; append the approved refund reservation and work item. The second request fails if `reserved + successful + requested > settled`. |
| 9. Crash during multi-step operation | Resume by operation ID. Check each stable movement/event by ID; never infer duplicate from a cache mismatch. Complete missing steps, reconcile, then terminalize or fail explicitly. |
| 10. Gateway timeout after write succeeds | Caller retries with the same operation ID. Coordinator and Sheets reconcile by operation/movement ID and return the original success, pending, or terminal failure, never a second deduction. |

Each retry is idempotent but not necessarily side-effect-free: it may perform
read/verification work, while it must never issue a duplicate movement, payment,
or refund call. If the gateway cannot prove the current state, it leaves the
operation pending/recoverable rather than returning success.

## R4. Durable Sheets operation lifecycle

The proposed lifecycle is:

`STARTED → VALIDATED → MOVEMENTS_WRITTEN → LEDGER_VERIFIED → CACHE_UPDATED → CACHE_VERIFIED → COMPLETED`

This sequence is safe only as a durable recovery protocol, not as a claim of
atomicity. It is reconciled by stable operation and per-item IDs:

- `STARTED`: coordinator writes the immutable request and unique operation ID.
- `VALIDATED`: one gateway execution validates all item lines and stock.
- `MOVEMENTS_WRITTEN`: append-only movement rows exist or are confirmed by
  stable movement ID.
- `LEDGER_VERIFIED`: inventory ledger is checked by movement ID and quantity.
- `CACHE_UPDATED`: product/variant cache rows are updated or marked pending.
- `CACHE_VERIFIED`: cache is recomputed/reconciled against movements.
- `COMPLETED`: only after whole-operation verification.

InventoryMovements remain append-only. A stable movement ID prevents a retry
from appending twice. Stock is never silently clamped. Shortages block the
whole confirmation or the approved per-item policy. The product cache is a
projection, never authority over the append-only ledger.

For multi-item operations, each item has `PENDING`, `MOVEMENT_WRITTEN`,
`VERIFIED`, `FAILED`, or `COMPENSATED`. The whole operation remains
`RECOVERABLE` until every item passes. If compensation is approved instead of
all-or-nothing, every reversal is a separate append-only movement with a unique
compensation ID linked to the original operation.

The crash window between two Sheets requests is prevented by stable IDs and
recovery: before retrying a deduction, the gateway searches by per-item
movement ID and marks existing movements as already written.

## R5. Payment and refund integrity

The original and duplicate provider events must be preserved. The uniqueness
key is `(provider, provider_account_id, event_id)`. Payload hash changes are
conflicts, not overwrites.

`outstanding_balance = order_total - successful_payment_total + successful_refund_total`

This formula remains valid. `successful_refund_total` includes only
provider-confirmed successful refunds; pending refund reservations and failed
refund requests do not reduce it.

Concurrent refund requests reserve refundable capacity:

`available_refundable = settled_payment_total - successful_refund_total - reserved_refund_total`

Pending attempts, late settlement, overpayment, and conflict evidence follow
the deterministic precedence in Revision 1.1 Section E.

Payment-state derivation must use the append-only ledger and resolved
coordinator state. Pending exposure prevents PAID when policy requires
independence. Cancellation never creates a refund automatically.

## R6. Money and spreadsheet data rules

All internal money remains integer satang. JavaScript `Number` conversion is
prohibited for potentially unsafe financial values.

- Nonnegative where the field disallows debt/negative balance.
- Exact integer parsing only.
- Reject fractions and exponent/locale ambiguity.
- Reject values above `Number.MAX_SAFE_INTEGER`.
- Use exact integer/BigInt-capable server code and bounded conversion.
- Sheets integer satang cells should use protected integer-text representation
  and explicit column type expectations.
- Validate every value before writes.
- User-provided text must be written with a value-input mode that prevents
  spreadsheet formula interpretation; never permit an untrusted string to be
  interpreted as `=`, `+`, `-`, `@`, or other formula syntax.
- Preserve opaque IDs as text even when numeric-looking.
- Never use floating-point arithmetic for financial calculations.

## R7. Migration and MongoDB retirement

All existing domains must be mapped, including the legacy tables and collections:
roles/users/settings, categories, products and variants, inventory and stock
movements, suppliers, customers, membership tiers, wrapping packages/materials,
orders/items/transactions, expense categories/expenses, and devices.

The migration plan shall:

1. Inventory SQLite, MongoDB, and existing UI/API entity representations.
2. Preserve immutable legacy IDs in documented mapping tables.
3. Generate ULID/UUID IDs for spreadsheet-native entities.
4. Validate referential integrity and report unresolved references.
5. Convert money and quantities to exact satang/approved integer units.
6. Normalize enum/status values through an approved mapping.
7. Import append-only movements and preserve original timestamps and actors.
8. Reconcile counts, sums, stock, order totals, and ledger/cache totals.
9. Cut over only after human acceptance of reconciliation evidence.
10. Retain MongoDB and SQLite read-only as rollback/migration sources until
    explicit cutover acceptance.
11. Disable application writes to MongoDB after cutover and preserve backups.
12. Remove MongoDB from runtime configuration only after rollback expiry.

The eleven previously proposed tabs are not assumed complete. Schema design must
cover every existing feature and unresolved domain rather than dropping
unmapped suppliers, memberships, devices, wrapping, finance, variants, or audit
requirements.

## R8. Security and gateway controls

- Prefer a least-privileged Google service account or approved Apps Script
  identity with write access only to the GiftOS workbook.
- Store credentials in server-only secret storage; never logs, source, or docs.
- Protect application-managed sheets/tabs/ranges and restrict sharing.
- Staff never receive edit access; spreadsheet links are not mutation endpoints.
- Authorize every mutation by server-side staff role and permission.
- Implement a first-admin bootstrap with durable, one-time approval/recovery
  controls rather than a public count-and-insert race.
- Append audit rows for actor, action, entity, before/after result, operation ID,
  timestamps, and redaction-safe reason.
- Authenticate Next.js calls, verify JWT/session server-side, and bind provider
  webhook signatures and replay windows.
- Add rate limits, request-size limits, abuse throttling, lock acquisition
  timeout, retry ceilings, and dead-letter handling.
- Document Apps Script deployment version, execution permission, quotas,
  access policy, and rollback.
- Rotate credentials and Apps Script deployment secrets with overlap.
- Audit direct spreadsheet changes and quarantine mismatches.

## R9. Performance and operational limits

Sheets API quotas and Apps Script limits are hard operational boundaries.
Requests must batch only after preserving idempotency and checkpoint semantics.
Read amplification must be removed through indexed/tabular data access patterns,
bounded ranges, and reconciliation caches. Throughput is limited by range
operations, lock contention, execution duration, and Sheets/provider quota.

The gateway must monitor lock wait, mutation duration, retry count, 429/5xx
errors, partial phases, dead letters, spreadsheet row growth, and projection
drift. Apps Script executions must be bounded below the platform timeout and
must not hold a lock across provider network calls or human interaction.

Provider work and write recovery should use durable work queues or retried
coordinator jobs. Retry storms require exponential backoff and jitter. High
staff concurrency may require vertical or batch-specific domain locks, but
lock granularity must not bypass the cross-instance operation ID.

Spreadsheet growth requires archival policy, read-range partitions, snapshots,
and restoration/reconciliation runbooks. Sheets-only storage must not be
described as transactionally equivalent to MongoDB or a relational database.

## R10. Final Sheets-only recommendation

> **Revision 1.2 supersedes R10.1 and R10.2.** The recommended target is
> Sheets-native coordination, not an external operational or coordination
> database.

**Recommended target:** Google Sheets is the sole persistent business database.
A controlled gateway mediates every write. Apps Script `LockService` may provide
mutual exclusion, but it is not sufficient alone. A durable external
coordination layer is required for operation identity, leases/fencing,
idempotency, journal/recovery state, and refund reservations.

The coordination store is infrastructure, not a second source of truth: all
accepted business records and app-visible state remain in Sheets. The explicit
technical implementation design remains subject to review and approval.

This design requires operational compromise:

- no database-style atomicity across Sheets ranges;
- reconciliation and recovery jobs are mandatory;
- direct spreadsheet edits are operationally risky and must be prevented;
- provider calls can be confirmed only by provider evidence/reconciliation;
- Sheets may lag or be unavailable while accepted coordination state waits.

MongoDB and SQLite are migration/rollback sources only until cutover acceptance,
not permanent operational authority.

---

# Revision 1.2 — Final Sheets-Native Coordination Architecture

## R11. Resolution of the coordination-database conflict

Revision 1.1 proposed that a durable external record store might supplement
Apps Script `LockService`. After comparing the two designs, Revision 1.2
recommends **Design A — Sheets-native coordination** for the approved
Sheets-only target.

### R11.1 Design A — Sheets-native coordination

The spreadsheet is the sole persistent business and coordination database:

- Protected `OperationJournal` records immutable requests, phases, results,
  actor, timestamps, and terminal state.
- Protected `IdempotencyKeys` records stable operation keys and original
  outcomes.
- Protected `PaymentEvents`, `PaymentAttempts`, `RefundReservations`, and
  `RefundOperations` tabs preserve payment/refund evidence.
- Protected `AuditLogs` records gateway actions.
- One Apps Script mutation gateway uses `ScriptLock` to serialize critical
  mutations.
- Durable workbook records and bounded recovery workers replace a separate
  coordination database.

This design does not claim database transactions. Each spreadsheet range write
is only a provider request boundary. Multi-step operations remain
recoverable because every state transition is recorded and stable keys identify
completed append operations.

### R11.2 Design B — external coordination infrastructure

Design B could place operation, idempotency, lease, refund reservation, queue,
or journal records in a transactional database. It would provide stronger
compare-and-set, uniqueness, leases, and transaction guarantees.

It would also introduce:

- a second durable persistent system;
- a dual-write or asynchronous projection boundary;
- a question of whether the external coordinator or Sheets owns accepted
  business state;
- conflicting authority during coordinator/Sheets outages;
- a migration and backup dependency independent of the spreadsheet;
- possible permanent MongoDB or other database storage, contrary to the
  human direction unless explicitly approved as coordination-only.

Design B is therefore stronger technically but is not the default recommendation
under a Sheets-only decision. It may be reconsidered only if human owners accept
that Google Sheets remains the sole business database while a non-authoritative
coordination service exists, or if required guarantees are found to be
unachievable with the Sheets-native design.

### R11.3 Required limitation

Sheets-native coordination cannot provide:

- atomic all-or-nothing application across multiple Sheets requests;
- rollback after a timeout or partial append;
- database-style uniqueness against a bypassing writer;
- hard cross-deployment locking;
- a guarantee that a crash-free response exactly follows a write;
- provider and spreadsheet atomicity.

Human approval of the trade-off is required before implementation. If stronger
guarantees are required than this design can provide, the implementation may
not proceed without explicit approval of Design B or another agreed
coordination authority.

## R12. Source-of-truth ownership

| Persistent record | Owner | Authority and recovery rule |
|---|---|---|
| Business entities | Google Sheets | Application state is authoritative; stale rows are rejected or reconciled against stable IDs. |
| Inventory movements | Google Sheets `InventoryMovements` | Append-only ledger is authoritative for stock; movements are never deleted or overwritten. |
| Product stock cache | Google Sheets product/variant row | Projection only. Rebuild/reconcile from the append-only movement ledger. |
| Orders and order items | Google Sheets | Accepted order state is authoritative after gateway completion; a partial operation is not confirmation. |
| Payment attempts | Google Sheets `PaymentAttempts` | Identity and terminal state are authoritative evidence. |
| Provider payment events | Google Sheets `PaymentEvents` | Original append-only evidence is authoritative; duplicate/conflict rules are provider-scoped. |
| Refund reservations | Google Sheets `RefundReservations` | Authoritative capacity hold until success, failure, cancellation, or expiry. |
| Refund operations/events | Google Sheets | Operation/result and provider event evidence own refund status. |
| OperationJournal | Google Sheets | Durable phase and recovery authority for gateway operations. |
| Idempotency records | Google Sheets | Original request/result record prevents duplicate mutations. |
| AuditLogs | Google Sheets | Append-only evidence is the audit source. |
| Recovery jobs | Google Sheets recovery work records plus gateway workers | Recovery state is authoritative; workers execute only from stable operation IDs and proofs. |
| Direct spreadsheet edits | Not authoritative | Unauthorized edits are detected, quarantined, or reconciled; they do not become accepted business state. |

On coordinator outage, the gateway fails closed for operations requiring
idempotency, stock validation, or refund reservation. It does not optimistically
write business ranges. On partial spreadsheet write, the gateway or recovery
worker loads `OperationJournal`, searches stable item/event IDs, completes only
missing unambiguous steps, and does not mark confirmation complete until
ledger and cache verification succeeds.

## R13. Authoritative Apps Script gateway

### R13.1 Deployment and routing

- One version-controlled Apps Script project and one approved immutable
  deployment ID are authoritative for mutations.
- Next.js uses only server-side gateway configuration pointing to that
  deployment. Environment configuration may not point to alternate mutation
  deployments.
- Deployment changes require a version/approval record and a rollback target.
  Two deployments must not concurrently perform mutations.
- Read operations may be cached or batched, but no Next.js route may write
  application ranges directly.

### R13.2 Lock behavior

The gateway acquires `ScriptLock` before reading or creating an operation,
reserving stock/refund capacity, appending movements/events, or updating caches.
The lock protects overlapping executions in the same Apps Script deployment.

Lock acquisition timeout should be short enough to avoid Apps Script execution
expiration and retry storms. A failed lock acquisition returns a retryable
unavailable result and no business mutation.

`ScriptLock` is not protection across separate deployments, unrelated scripts,
the Sheets API, direct user edits, or a service-account writer. Lock scope,
deployment configuration, and direct-edit controls are therefore mandatory.

### R13.3 Script termination and stale execution

Before provider or long network work, the gateway completes and checkpoints
durable spreadsheet writes. Provider calls must not occur while a ScriptLock
wait or mutation lock is held longer than necessary.

After a timeout or termination:

1. Use the operation ID to load `OperationJournal`.
2. Detect existing movements/payment/refund event rows by stable IDs.
3. Continue only from the earliest unverified phase.
4. Return pending/recoverable rather than success if proof is unavailable.
5. Reconcile provider or Sheets state through provider verification and bounded
   workbook scans.

Stale executions cannot advance an operation past a newer terminal state.
Operation phase updates use the recorded operation status and stable result
version.

### R13.4 Permissions and direct-write prevention

- Staff receive viewer access only, or no access to application-managed tabs.
- The gateway identity is the only authorized application writer.
- Google service-account keys or OAuth secrets remain server-side.
- Spreadsheet sharing, tab protection, and range protection prevent or alert on
  direct edit.
- The service account has least-privilege access to the GiftOS workbook only.
- Apps Script deployment permissions are reviewed and pinned.
- Unauthorized direct edits are excluded from accepted calculations until
  reconciled by an operator against the append-only ledger.

## R14. All-or-nothing order confirmation

Revision 1.2 recommends all-or-nothing confirmation for the initial policy.

For a stable confirmation operation:

1. Create or find `OperationJournal STARTED` and `IdempotencyKeys` records.
2. Acquire `ScriptLock` for the affected products/variants and order.
3. Validate the order, every item, every stable product/variant ID, quantity,
   and all available stock.
4. Reject the entire operation immediately if any item is invalid or
   insufficient; write a failed result but no stock movements.
5. Append one unique movement for every item in one or repeated Sheets requests.
6. Verify each movement by stable movement ID and verify the aggregate ledger
   expected result.
7. Update or rebuild the product/variant stock cache.
8. Verify the cache against the ledger.
9. Update the order and append audit evidence.
10. Mark `COMPLETED` only after all item and cache checks pass.

No stock is silently clamped to zero. Shortage of any item rejects the whole
operation.

The lack of multi-request transaction support is handled with durable
checkpoints and stable IDs, not by claiming atomicity:

- `STARTED`: no accepted business mutation.
- `VALIDATED`: no accepted stock deduction.
- `MOVEMENTS_WRITTEN`: movements may exist, but confirmation is incomplete.
- `LEDGER_VERIFIED`: inventory is evidenced but cache/order confirmation may
  remain incomplete.
- `COMPLETED`: every movement, cache reconciliation, order, and audit step has
  passed verification.

After a crash:

- Retry must locate all movements by the parent operation and per-item movement
  IDs.
- Existing movements are acknowledged but never appended again.
- Missing movements may be appended once with the stable ID.
- The operation may not be reported as confirmed until the cache, order, and
  audit evidence are verified.
- A terminally unrecoverable mismatch is quarantined and requires reconciliation;
  it must not silently clamp or duplicate stock.

## R15. Payment attempts and refund reservations

### R15.1 Payment identity

Every payment attempt has a global attempt ID. Provider payment identifiers,
when issued, are stored with provider and merchant/account scope.

Provider events are unique by:

`(provider, provider_account_id, event_id)`

An event may have exactly one original payload and hash. Duplicate identical
events return the original processing result. A payload hash mismatch creates a
conflict record and no automatic state transition.

Pending attempts remain in pending exposure. Late success changes successful
payment totals only after independent/provider verification. Pending attempts
expire only at an approved provider-aware deadline.

### R15.2 Refund reservations

A refund operation must reserve capacity under the gateway lock:

`available_refundable = settled_payment_total - successful_refund_total - reserved_refund_total`

Rules:

- A reservation is created before provider refund work.
- The reservation persists across application restarts in `RefundReservations`.
- Pending refund reservations count against refundable capacity.
- Successful refund events reduce refundable capacity through confirmed
  `successful_refund_total`.
- Failed, cancelled, or expired reservations release capacity only through a
  terminal reconciliation step.
- A provider call is not retried from an unknown outcome merely because the
  application restarted; it uses provider refund operation identity and
  reconciliation.
- Provider success followed by application crash is recovered by ingesting the
  provider event by provider-scoped event ID and terminalizing the refund.

Two concurrent refund requests serialize by order. The first creates a
reservation; the second fails if its requested amount exceeds available
capacity. A retry of the first operation returns the original reservation or
result; it does not add a second reservation.

### R15.3 Deterministic payment-state precedence

The order payment state is derived, not caller-supplied:

1. `CONFLICT`
2. `CANCELLED_WITH_UNRESOLVED_REFUND`
3. `CANCELLED`
4. `REFUND_PENDING`
5. `REFUND_FAILED_WITH_RESERVATION_RELEASED`
6. `REFUNDED`
7. `PARTIALLY_REFUNDED`
8. `OVERPAID`
9. `PAID`
10. `PARTIALLY_PAID`
11. `PENDING`
12. `UNPAID`

The table is resolved as follows:

- Any unresolved contradictory provider evidence or independently verified
  disagreement is `CONFLICT`.
- Cancelled with unsettled/remaining refund obligation is
  `CANCELLED_WITH_UNRESOLVED_REFUND`.
- A cancelled order with no unresolved settlement/refund requirement is
  `CANCELLED`.
- A refund reservation awaiting provider terminal evidence is `REFUND_PENDING`.
- A terminal provider failure with a released reservation is
  `REFUND_FAILED_WITH_RESERVATION_RELEASED`.
- Confirmed refunds equal to confirmed settled payments are `REFUNDED`.
- Confirmed partial refunds are `PARTIALLY_REFUNDED`.
- Successful payment above order total is `OVERPAID`.
- Exact settlement with no refund, pending, or conflict is `PAID`.
- Successful settlement below order total is `PARTIALLY_PAID`.
- No successful payment but unresolved pending exposure is `PENDING`.
- Otherwise `UNPAID`.

`REFUND_FAILED_WITH_RESERVATION_RELEASED` is a recovery/audit state, not a
successful refund. No provider-scoped failed event is counted in
`successful_refund_total`.

## R16. Critical-operation failure and recovery matrix

| Point of failure | Durable evidence | Exact recovery |
|---|---|---|
| Before first write | Request may exist at Next.js only; no Sheets evidence | Return retryable failure; no state mutation. |
| After operation record creation | `STARTED`/idempotency row exists | Retry by operation ID; revalidate; never treat the row as confirmation. |
| After first movement/event append | Stable movement/event row exists | Match by stable ID; append missing items only once; do not deduce by cache mismatch. |
| After cache update | Cache/revision evidence exists | Recompute cache from the ledger and verify; do not use cache as authority. |
| After provider success | Provider event or independently verified evidence exists | Ingest once by provider event/refund key; derive state and reservation outcome. |
| After gateway timeout | Partial operation plus timeout evidence | Retry/reconcile by operation ID; report pending until proof is complete. |
| During duplicate retry | Existing original operation/result key | Return original result or resume existing operation; add no duplicate evidence. |
| During coordinator outage | Operation remains unfinalized or unavailable | Fail closed for inventory/refund mutations; retain provider work for bounded reconciliation. |
| During spreadsheet quota exhaustion | Operation may be partial or retryable | Stop mutation, use bounded backoff, checkpoint completed stable IDs, and replay without duplicate writes. |
| During payment provider duplicate | First event or later identical event exists | Preserve original; acknowledge duplicate; add no successful total twice. |
| During conflicting provider event | Original events and conflict record exist | Derive `CONFLICT`; use independent verification; prohibit automatic resolution. |
| During refund provider success before app write | Provider evidence or provider identity exists | Verify, ingest provider event once, release reservation, and update successful refund total. |

All recovery must preserve original evidence. It must not infer success solely
from an HTTP success, a payment redirect, or a stale cache.

## R17. Performance and operational limits

### R17.1 Official platform limits

Official Sheets API and Apps Script documentation should be linked in the
implementation specification rather than approximated as one permanent quota:

- Google Sheets API quotas and usage limits:
  https://developers.google.com/workspace/sheets/api/limits
- Apps Script quotas:
  https://developers.google.com/apps-script/guides/support/quotas
- Apps Script `LockService`:
  https://developers.google.com/apps-script/reference/lock/lock-service

Exact quotas vary by Google account type, Workspace entitlement, deployed
service, and Google-applied enforcement. No live account or quota values were
verified during this read-only review, so exact request-per-minute and daily
runtime values must be treated as unresolved implementation facts.

### R17.2 Verified platform constraints

- A single Sheets API request may apply a range update atomically at that
  request boundary, but separate requests are not one transaction.
- Apps Script `LockService` provides mutual exclusion only within supported
  execution scope and deployment context.
- Apps Script executions have runtime, memory, trigger, daily, and service
  quotas that must be enforced by implementation monitoring.
- Sheets API write throughput is quota-limited; 429 responses are retryable
  failures and not evidence of successful writes.
- Spreadsheet growth increases scan time and can amplify range-read costs.

### R17.3 Estimated workload planning

The following are planning estimates, not platform guarantees:

| Planning metric | Revision 1.2 initial estimate |
|---|---:|
| Peak concurrent staff | 10-25 |
| Critical mutations per minute | 10-30 |
| Items per confirmation | 1-20 |
| Average workbook rows before archiving | 250,000 |
| Maximum gateway lock wait | 10-30 seconds |
| Provider event reconciliation batch | 25-100 events |
| Outbound Sheets write batch | 1-100 cells/range requests, subject to quota and ScriptLock |
| Initial recovery scan | 1-5 spreadsheet partitions/batches |

Actual sizing must come from load tests and live quota measurements. Estimates
must not be used to assert a throughput guarantee.

### R17.4 Operational controls

- Batch adjacent range updates only when stable-ID behavior remains
  independently recoverable.
- Avoid full-sheet reads; use bounded tabs/ranges and append-only partitions.
- Rebuild and reconcile stock from movements outside peak transaction periods.
- Archive older terminal operations and payment evidence according to an
  approved retention policy.
- Use exponential backoff and jitter for 429/5xx/network retry.
- Stop a retry storm at the gateway or Next.js admission layer.
- Monitor lock waits, execution duration, quota failures, row growth, incomplete
  operations, stale caches, refund reservations, and unreconciled direct edits.
- Test backup and restoration from the workbook, exported snapshots, and
  immutable operation evidence.

## R18. Final unresolved items and trade-off

The following require human or technical approval:

- The exact Google account/Workspace quota tier and live limits.
- Maximum lock wait and gateway execution-duration policy.
- Workbook partition and archival thresholds.
- Direct-edit detection and reconciliation authority.
- The recovery worker deployment and scheduling model.
- Provider sequence and independent-verification rules.
- Payment attempt expiry and late settlement policy.
- Refund reservation expiry and cancellation/provider-recheck policy.
- Whether a human can mark a terminally unrecoverable operation reconciled.
- The exact retention and backup schedule.

If these guarantees cannot be accepted, the safe outcome is not to claim
Sheets provides transactions. It is to stop implementation or obtain explicit
approval for a separate coordination infrastructure.
