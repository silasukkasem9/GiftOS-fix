# GiftOS Google Sheets Migration Assessment

Assessment date: 2026-12-26
Assessment scope: read-only repository and configuration inspection
Target spreadsheet: Giftos (`1E5KSi6cdVOmkM6oGlry35nTg-EFMgoI3IBETv6opwyw`)

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1.0 | 2026-12-26 | Initial read-only repository assessment. |
| 1.1 | 2026-12-26 | Expanded for Option B (multiple simultaneous staff), Google Sheets concurrency, Revision 3.3 unresolved issues, full feature coverage, source-of-truth uncertainty, target security, spreadsheet protection, and migration/rollback controls. |

## 1. Executive summary

### Confirmed

- The application is an Next.js App Router POS application with substantial MongoDB implementation work. The current API routes use MongoDB rather than SQLite.
- SQLite is still present as a fallback/legacy implementation and data source: the database file, schema, seed, export, and access helpers remain in the repository.
- A SQLite export exists at [data/sqlite_export.json](G:/Kiro-workspace/giftos/data/sqlite_export.json) with 13 settings, 4 roles, 1 user, 4 categories, 10 products, 10 inventory rows, 4 stock movements, 1 membership tier, 2 orders, 3 order items, and 2 transactions.
- MongoDB migration code exists in [scripts/migrate-sqlite-to-mongo.ts](G:/Kiro-workspace/giftos/scripts/migrate-sqlite-to-mongo.ts), and runtime API routes have been ported to MongoDB.
- No Google Sheets API implementation, spreadsheet client, tab provisioning, or Google credentials configuration was found.
- The 11 application tabs from Mission 03 do not exist as implemented repository artifacts, and no approved Revision 3.3 specification was found in this repository.
- The existing application has no inventory-transaction boundary, no stock-shortage blocking, no draft-order workflow, no provider-scoped payment event model, no audit log, and no operation journal.

### What currently works

- The dashboard and staff pages call authenticated MongoDB-backed API routes.
- Product/category/customer/supplier/membership/wrapping/device/employee/finance/settings CRUD is implemented at least in a basic MongoDB form.
- POS checkout creates an order and embedded order items, creates a one-row embedded transaction when a payment method is supplied, and creates sale stock movements.
- Inventory in/out/adjustment operations update embedded product inventory and append a stock movement.
- MongoDB indexes cover basic uniqueness and query fields.
- A migration script can upsert SQLite export data into MongoDB and perform basic count/revenue validation.

### What is incomplete

- The migration script depends on `data/sqlite_export.json`; no working export script for the name declared in `package.json` was found.
- MongoDB validation tests are conditional and skip entirely without `MONGODB_URI`.
- Several MongoDB migrations, routes, and UI models are incomplete or inconsistent: product variants, wrapping materials, real supplier workflows, refunds, customer points, and auditability are not fully implemented.
- MongoDB is used without MongoDB transactions for order creation, stock deduction, payment recording, and inventory adjustment.
- Google Sheets support is entirely unimplemented.

### What is unsafe

- [src/lib/auth.ts](G:/Kiro-workspace/giftos/src/lib/auth.ts) has a known hard-coded fallback JWT secret and must not be used in production.
- First-admin setup is publicly callable and its count-based check/insert is not atomic.
- A manager can create or demote staff with owner role paths because role authorization is incomplete.
- Middleware only checks whether a cookie exists; API routes verify JWTs independently, but many mutations do not verify role or permission.
- The session cookie is configured with `secure: false`.
- The POS and inventory paths currently allow overselling, stock clamping, and split-write inconsistencies.
- `err.message` is returned to API callers in several routes, potentially exposing implementation and database details.
- MongoDB credentials are stored in untracked environment/credential files and must not enter Git.

### What must change

- Independently approved architecture and tab schemas must precede implementation.
- Implement satang/integer monetary storage and centralized conversion/validation.
- Implement server-only Google Sheets credentials and a repository-style data access abstraction.
- Implement a clear append-only InventoryMovements model and idempotent operations.
- Add separate order and payment statuses, stock confirmation, payment events, audit logs, and operation journaling.
- Preserve SQLite and MongoDB through the migration, add reconciliation, and cut over only after human approval.

### What can be preserved

- Existing Next.js UI and feature areas.
- Existing REST response shapes can be adapted by a compatibility data-access layer.
- Existing user-visible workflows can remain after backend behavior is made consistent.
- Basic role names and staff operations can be mapped to the 11-tab Users model, with permissions reconsidered and approved.
- Existing MongoDB migration mapping and `sqliteId` concepts can inform a replayable Google Sheets migration.

### Decisions required

- Approve or revise Mission 03 Revision 3.3 before implementation.
- Decide Google Sheets column schemas, ID strategy, status enums, date formats, and direct-edit ownership rules.
- Decide whether POS checkout creates a DRAFT/COMPLETED/PENDING order and whether stock is deducted before or at confirmation.
- Decide refund and partial-payment behavior.
- Approve the first-admin bootstrap mechanism and recovery process.
- Decide backup/export cadence and Spreadsheet recovery authority.

### Recommended next implementation mission

Phase 2 architecture approval: produce a signed-off Google Sheets schema and an issue-resolution document, then implement no application changes yet.

## 2. Git and project integrity

### Confirmed facts

- Branch: `main`.
- Tracking: `main` is tracking `origin/main`.
- Remote: `https://github.com/silasukkasem9/Giftos.git`.
- HEAD: `2c362ef` (`first commit`); one earlier commit (`315f19b`, Initial commit from Create Next App) exists in the local recent history.
- The worktree is dirty. Tracked modified files are:
  - [next.config.ts](G:/Kiro-workspace/giftos/next.config.ts)
  - [package-lock.json](G:/Kiro-workspace/giftos/package-lock.json)
  - [package.json](G:/Kiro-workspace/giftos/package.json)
  - [src/app/globals.css](G:/Kiro-workspace/giftos/src/app/globals.css)
  - [src/app/layout.tsx](G:/Kiro-workspace/giftos/src/app/layout.tsx)
  - [src/app/page.tsx](G:/Kiro-workspace/giftos/src/app/page.tsx)
- Untracked implementation and data directories/files include:
  - [atlas-credentials.env](G:/Kiro-workspace/giftos/atlas-credentials.env)
  - [.env.local](G:/Kiro-workspace/giftos/.env.local)
  - [data/](G:/Kiro-workspace/giftos/data/)
  - [scripts/](G:/Kiro-workspace/giftos/scripts/)
  - [src/__tests__/](G:/Kiro-workspace/giftos/src/__tests__/)
  - [src/app/(dashboard)/](G:/Kiro-workspace/giftos/src/app/(dashboard)/)
  - [src/app/api/](G:/Kiro-workspace/giftos/src/app/api/)
  - [src/app/login/](G:/Kiro-workspace/giftos/src/app/login/)
  - [src/components/](G:/Kiro-workspace/giftos/src/components/)
  - [src/lib/](G:/Kiro-workspace/giftos/src/lib/)
  - [src/middleware.ts](G:/Kiro-workspace/giftos/src/middleware.ts)
  - [src/types/](G:/Kiro-workspace/giftos/src/types/)

### Sensitive files

- `.env.local` contains environment variable names for MongoDB and authentication.
- `atlas-credentials.env` contains MongoDB credential variable names and must be treated as sensitive.
- [data/giftos.db](G:/Kiro-workspace/giftos/data/giftos.db), its WAL/SHM files, and [data/sqlite_export.json](G:/Kiro-workspace/giftos/data/sqlite_export.json) contain application data and must not enter Git or be exposed.
- No private Google Sheets key file was found by the repository-name inspection, but neither Google service-account variables nor credentials were identified as implemented.

Untracked files are existing local work and must be preserved. No commit, staging, reset, or cleanup was performed.

## 3. Current project architecture

### Stack

- Next.js 16.5.3 App Router, React 19.
- MongoDB runtime implementation via `mongodb` package.
- Legacy SQLite implementation via `better-sqlite3`.
- JWT auth via `jose`, bcrypt via `bcryptjs`.
- Tailwind and custom CSS.
- Jest and ts-jest tests.

Key entry points:

- [src/lib/mongo/client.ts](G:/Kiro-workspace/giftos/src/lib/mongo/client.ts): MongoDB connection.
- [src/lib/mongo/helpers.ts](G:/Kiro-workspace/giftos/src/lib/mongo/helpers.ts): Mongo serialization/query helpers.
- [src/lib/mongo/indexes.ts](G:/Kiro-workspace/giftos/src/lib/mongo/indexes.ts): MongoDB index creation.
- [src/lib/db/index.ts](G:/Kiro-workspace/giftos/src/lib/db/index.ts): legacy SQLite initialization.
- [src/lib/auth.ts](G:/Kiro-workspace/giftos/src/lib/auth.ts): JWT, password, and session helpers.
- [src/app/api/](G:/Kiro-workspace/giftos/src/app/api/): persistent API routes.

## 4. Current database runtime determination

### Confirmed

- Every application API route inspected imports `getMongoDb` from [src/lib/mongo/client.ts](G:/Kiro-workspace/giftos/src/lib/mongo/client.ts).
- The dashboard layout queries MongoDB settings.
- Authentication setup/login queries MongoDB `users`, `roles`, and settings state.
- Products, categories, inventory, orders, customers, employees, suppliers, membership, wrapping, finance, devices, and settings all use MongoDB collections.
- [src/lib/db/index.ts](G:/Kiro-workspace/giftos/src/lib/db/index.ts) is not imported by application API routes or UI pages found during inspection.
- SQLite remains in the repository and can still initialize if explicitly used, but it is not the runtime database for the inspected application routes.

### Operational assumption

- MongoDB is the active runtime if `MONGODB_URI` is configured and the application starts. The client throws during module initialization if the variable is missing.
- An environment file names MongoDB and auth variables, but no live database connection or migration was executed during this read-only assessment.

## 4A. Google Sheets concurrency and operational coordination

### Why Google Sheets alone is not a transactional inventory or payment ledger

The selected operating model is Option B: multiple staff members and, potentially, multiple application instances operate simultaneously. Google Sheets provides range reads and writes, but not the transaction, isolation, row locking, unique-constraint, or atomic compare-and-set guarantees required by a POS inventory and payment system.

The following scenarios expose the risk:

- **Two staff sell the final unit:** Both requests can read quantity `1`, pass the UI stock check, append one order each, and update inventory to `0` or race to negative/incorrect values.
- **Concurrent stock adjustments:** One staff sets quantity to `20` while another adds `5`; Sheet read-modify-write can lose one update depending on timing.
- **Simultaneous order confirmations:** Separate confirmations can each see available stock and append duplicate sale movements. A spreadsheet range update cannot atomically validate stock and reserve/deduct it.
- **Duplicate payment notifications:** A provider retry or staff replay can produce the same payment event twice unless the application has provider-scoped uniqueness before a state change.
- **Duplicate refund requests:** Two requests can append two refund rows or two journal outcomes unless there is a durable refund operation key and state transition rule.
- **Multiple application instances:** Instance-local variables or in-process locks do not coordinate independent Next.js processes, serverless functions, or workers.
- **Application crash:** A crash can occur after an order append, payment append, inventory movement append, or status update but before a later step. Google Sheets batch or range updates do not undo earlier successful writes.

Batching several range requests is only a transport optimization. It does not provide database transactions, isolation, referential integrity, or all-or-nothing semantics. Even an atomic single-cell update does not coordinate multiple dependent writes.

### Approach 1 — centralized serialized write service with durable coordination

**Description:** A small server-side write service (single leader or a distributed lock-backed service) owns all mutations. Each mutation is serialized, loads current state, validates, updates an append-only journal or transactional backend, and projects approved state to Sheets.

**Guarantees:**

- Per-operation serialization and one-winner stock confirmation if implemented with a durable coordination primitive.
- Idempotency using stable operation keys.
- Durable checkpoints and replay/recovery.
- Ability to enforce money and enum validation before Sheets writes.

**Limitations:**

- A leader can become unavailable; failover and fencing are required.
- Distributed coordination is additional infrastructure.
- Spreadsheet availability may still delay or interrupt projection.
- A single service must handle provider webhooks and staff mutation traffic consistently.

**Failure behavior:** On crash, the durable operation record identifies phases and permits replay or compensation. The Sheets projection may be stale until recovery but must not be treated as authoritative proof that the operation completed.

**Deployment implications:** Requires a continuously available service, secret management, metrics, log retention, backup, and an operational runbook. Serverless deployment is possible only with an external distributed lock/lease and durable state.

### Approach 2 — Google Apps Script gateway using `LockService`

**Description:** Staff mutations call an Apps Script web app or a custom gateway. `LockService` serializes mutations within Apps Script, and scripts append or update ranges.

**Guarantees:**

- It can prevent simultaneous script executions from overlapping, assuming LockService scope and invocation behavior are correctly configured.
- It can centralize validation and provide a provider-specific endpoint.
- It keeps mutation logic close to the spreadsheet.

**Limitations:**

- Apps Script quotas, execution duration, retry behavior, deployment permissions, and service availability remain operational constraints.
- LockService does not provide a general transactional database with durable rollback across multiple sheets and external provider calls.
- Its execution lock does not protect unrelated direct Sheets edits or service-account writes made outside the gateway.
- External-provider state and Apps Script state can still diverge.
- Versioning, source control, observability, and deployment governance require deliberate project practices.

**Failure behavior:** A crash or timeout after a partial write may leave journal rows and stock values inconsistent. Recovery requires an explicit checkpoint/journal design. Retried executions must be idempotent.

**Deployment implications:** Requires explicit web-app authorization and a carefully controlled shared account. Apps Script can reduce network hops but is not a substitute for a transactional backend.

### Approach 3 — transactional operational backend integrated with Google Sheets

**Description:** Use a transactional database or durable coordination service as the operational source of truth. Google Sheets is a synchronized business view/export. The backend enforces stock, payment, refund, audit, and journal invariants and projects accepted records to Sheets.

**Guarantees:**

- Atomic order, movement, payment, refund, audit, and journal state transitions within the backend, subject to normal database semantics.
- Unique constraints, compare-and-set updates, transactions, and indexes.
- Provider-event uniqueness and replay protection.
- Crash recovery through committed transactions and durable outbox records.
- Multiple application instances can participate safely if the backend is configured and shared.

**Limitations:**

- Adds infrastructure and ongoing operational cost.
- Spreadsheet and backend can briefly diverge; Sheets must be marked as a projection, not the live authority.
- Google Sheets changes must be reconciled or disallowed for application-managed cells.
- Provisioning and backup are more complex than a direct Sheets-only approach.
- No Google Sheets API technique can force an external provider to participate in the same transaction.

**Failure behavior:** The backend commits accepted operations atomically, then uses an outbox/reconciliation worker to retry Sheets projection. A failed projection is journaled and recoverable, while staff sees the backend state rather than an incorrect spreadsheet state.

**Deployment implications:** Requires database selection/approval, backups, monitoring, migrations, secret management, and a Sheets synchronization worker. It is the strongest architecture if Google Sheets is the requested primary persistent store, but does not preserve multi-service atomicity unless external providers are modeled with journaling.

### Proposed recommendation

**Proposal, not an approved decision:** Use a transactional operational backend as the write authority initially, with Google Sheets as a reconciled projection, and only permit application writes through an authenticated server-side gateway. This is the safest model for Option B, but it conflicts with a literal “Google Sheets is the primary persistent data store” goal unless the backend is limited to coordination and journal data and Sheets projection semantics are formally approved.

If human approval requires Sheets to be the sole persistent store, the approved fallback must be a centralized serialized service or Apps Script gateway with a durable external journal. The 11-tab Sheets-only design as currently described is insufficient by itself.

## 5. Existing database architecture

### SQLite

- Schema: [src/lib/db/schema.sql](G:/Kiro-workspace/giftos/src/lib/db/schema.sql)
- Seed: [src/lib/db/seed.sql](G:/Kiro-workspace/giftos/src/lib/db/seed.sql)
- Access: [src/lib/db/index.ts](G:/Kiro-workspace/giftos/src/lib/db/index.ts)
- Database: [data/giftos.db](G:/Kiro-workspace/giftos/data/giftos.db)
- Export: [data/sqlite_export.json](G:/Kiro-workspace/giftos/data/sqlite_export.json)

Notable SQLite entities include roles, users, settings, categories, products, product variants, inventory, stock movements, suppliers, customers, membership tiers, wrapping packages/materials, orders, order items, transactions, expenses, expense categories, and devices.

Monetary columns use `REAL`. IDs are integer. Inventory quantities use `REAL`. Status values are database CHECK constraints.

### MongoDB

Collections used or populated include:

- `roles`
- `users`
- `settings`
- `categories`
- `products`
- `membership_tiers`
- `suppliers`
- `customers`
- `wrapping_packages`
- `expense_categories`
- `expenses`
- `devices`
- `orders`
- `stock_movements`

Products embed `inventory` with quantity and low-stock threshold. Orders embed `items` and `transactions`.

MongoDB collection indexes are declared in [src/lib/mongo/indexes.ts](G:/Kiro-workspace/giftos/src/lib/mongo/indexes.ts). Basic email, SKU, category, customer, order, movement, and status indexes exist.

### Migration utility

[scripts/migrate-sqlite-to-mongo.ts](G:/Kiro-workspace/giftos/scripts/migrate-sqlite-to-mongo.ts):

- Reads only [data/sqlite_export.json](G:/Kiro-workspace/giftos/data/sqlite_export.json).
- Maps SQLite integer IDs to MongoDB ObjectIds using `sqliteId`.
- Upserts settings and records.
- Migrates orders with embedded items and transactions.
- Migrates stock movements.
- Performs basic collection counts and a paid-order revenue comparison.

Limitations:

- It does not export SQLite itself. [package.json](G:/Kiro-workspace/giftos/package.json) declares `db:export` for `scripts/export-sqlite.js`, but that file was not found.
- Validation is additive (`got >= exp`) rather than exact and does not verify every foreign key or record field.
- ObjectId mapping is best-effort and in-memory; a resumed or partial migration can depend on prior MongoDB state.
- It is not a Google Sheets migration utility.
- It is not a transactionally consistent snapshot or cutover mechanism.

## 6. Existing feature inventory

| Area | Existing implementation | Persistence status | Migration consideration |
|---|---|---|---|
| Dashboard | Revenue, today sales, 7-day sales, product/customer counts, low stock, recent orders | MongoDB aggregates | Keep as derived read views |
| POS | Product/cart/customer/payment UI | MongoDB order create | Needs draft/stock/payment architecture |
| Products | Create/read/update/archive/delete, SKU/barcode/category/pricing/stock fields | MongoDB `products` | Map to Products + append-only inventory |
| Categories | CRUD, active state, product count | MongoDB `categories` | Map to Categories |
| Inventory | Low stock and add/out/set quantity UI | Embedded product inventory + movement collection | Split stock state from append-only movements |
| Stock movements | Sale and manual adjustments | MongoDB `stock_movements` | Map to InventoryMovements |
| Orders | List/detail/filter/status/payment update | MongoDB `orders` with embedded items | Split Orders and OrderItems |
| Wrapping | Package CRUD only | MongoDB `wrapping_packages` | No initial tab; needs approved support entity |
| Wrapping materials | SQLite schema only | Legacy SQLite | No MongoDB route or complete UI found |
| Customers | CRUD/search/loyalty tier/points field | MongoDB `customers` | Map to Customers |
| Membership | Tier CRUD | MongoDB `membership_tiers` | No direct 11-tab entity; decide extension/support model |
| Employees/users | User list/create/update/active role | MongoDB `users` | Map to Users; role model unresolved |
| Suppliers | CRUD/search | MongoDB `suppliers` | No direct 11-tab entity |
| Finance/expenses | Expense categories and expenses | MongoDB collections | No direct tab; needs support-tab decision |
| Devices | CRUD/configuration | MongoDB `devices` | No direct tab; needs support-tab decision |
| Settings | Store settings/key-value updates | MongoDB `settings` | Map to AppSettings |
| Reports | Navigation/page exists | Depends on dashboard/order data | Preserve derived views |
| Authentication | Login/logout/setup/session | MongoDB `users` | Map to Users and approved bootstrap |

### Expanded feature classification

The 11-tab proposal is a core-domain view, not an evidence that the existing application has been fully modeled. The following additional classifications are based on inspected files:

| Feature | Verified existing behavior | Model classification | Required action |
|---|---|---|---|
| Suppliers | CRUD/search/archive in [src/app/api/suppliers/route.ts](G:/Kiro-workspace/giftos/src/app/api/suppliers/route.ts) and [src/app/(dashboard)/suppliers/page.tsx](G:/Kiro-workspace/giftos/src/app/(dashboard)/suppliers/page.tsx) | Additional entity/tab required | Add a Suppliers tab or explicitly approve a deferral. Supplier purchase orders/receipts are not implemented. |
| Expense categories | CRUD/create in MongoDB [src/app/api/finance/categories/route.ts](G:/Kiro-workspace/giftos/src/app/api/finance/categories/route.ts) | Additional entity/tab required | Add ExpenseCategories or another approved support model. |
| Expenses | Create/list/filter in [src/app/api/finance/expenses/route.ts](G:/Kiro-workspace/giftos/src/app/api/finance/expenses/route.ts) | Additional entity/tab required | Add Expenses with integer satang, business date, category, user, receipt/provenance, and approved audit fields. |
| Devices | Device CRUD and simulated UI connection test in [src/app/(dashboard)/devices/page.tsx](G:/Kiro-workspace/giftos/src/app/(dashboard)/devices/page.tsx); MongoDB CRUD in [src/app/api/devices/route.ts](G:/Kiro-workspace/giftos/src/app/api/devices/route.ts) | Additional entity/tab or configuration-store decision | Preserve device configuration. The 11-tab model does not cover devices. |
| Membership tiers | CRUD UI and MongoDB collection | Requires extension or additional entity/tab | Add tier fields to Customers only if an approved normalized design is selected; otherwise retain a MembershipTiers support tab. |
| Customer points | Fields exist in SQLite/MongoDB and UI type, but POS earning/redemption logic is not implemented | Requires extension | Decide point ledger, earning rule, redemption, reversal, and audit; do not migrate a mutable point total without an append-only event strategy. |
| Product variants | SQLite tables exist in [src/lib/db/schema.sql](G:/Kiro-workspace/giftos/src/lib/db/schema.sql), but no active MongoDB migration or UI implementation was found | Requires extension | Extend Products or add approved Variant and variant inventory entities; the initial Products tab must not silently merge variants. |
| Wrapping packages | CRUD implemented in MongoDB and UI | Requires extension or explicit deferral | A package is an order line type, but its tab/entity is absent from the 11-tab proposal. Preserve it or document a supported deferral. |
| Wrapping materials | SQLite schema exists, with stock, unit, and cost fields; no MongoDB collection or route/UI found | Additional entity/tab required | Decide whether materials are a complete application feature. Do not discard the schema without owner approval. |
| Wrapping package BOM | `wrapping_package_materials` exists in SQLite, with package/material quantity | Additional entity/tab required | Add a BOM entity or explicit deferral. Migrate relationships and preserve quantities if the feature is retained. |
| Employees and permissions | MongoDB users plus static/embedded role definitions; UI exists | Requires Users extension | Define role/permission schema, role hierarchy, active state, audit, and revoked claims. |
| Reports | Navigation and dashboard/analytics views exist | Derived feature; no separate canonical entity necessarily required | Keep report queries derived from canonical orders/items/payments/inventory. Archive semantics must be defined. |
| Dashboard | MongoDB-derived metrics and seven-day aggregates | Derived feature | Requires stable money fields and status semantics; no additional storage tab is necessary unless an approved snapshot table is chosen. |
| Store settings | MongoDB/settings and SQLite key/value settings | Extension as AppSettings | Replace free-form key/value writes with typed rows and approval of setting keys. |
| Device test action | UI shows success after a timer; it does not perform a real device test | Deferral decision | Do not treat the test as a functioning feature. Preserve UI only if hardware behavior is separately approved. |
| Membership discounts/redemption | Tier fields exist, but POS discount and points operations are not implemented | Explicitly incomplete | Defer or define a feature design before migration acceptance. |
| Supplier stock purchasing | Supplier master exists, but no purchase/receiving workflow was found | Explicit deferral | Preserve supplier contacts only if human owners approve purchase functionality as out of scope. |

No existing feature should be deleted solely because it is absent from the initial 11-tab list. Unsupported features require an explicit architecture decision and migration preservation strategy.

## 7. Authentication and security assessment

### Confirmed behavior

- Passwords use bcrypt with 12 rounds in [src/lib/auth.ts](G:/Kiro-workspace/giftos/src/lib/auth.ts).
- JWTs use HS256 and expire after 24 hours.
- The session is an `httpOnly` cookie named `giftos_session`.
- [src/middleware.ts](G:/Kiro-workspace/giftos/src/middleware.ts) allows `/login` and `/api/auth`, and otherwise only redirects non-API pages when a token cookie is absent.
- API routes call `getSession()` and reject missing sessions with 401.
- Employee creation and settings update explicitly check owner or manager roles.
- No route uses the `hasPermission()` helper. Permission arrays in the JWT are mostly not enforced.

### Security weaknesses

1. **Insecure fallback secret:** [src/lib/auth.ts](G:/Kiro-workspace/giftos/src/lib/auth.ts) has a hard-coded fallback when `AUTH_SECRET` is absent. Production must fail closed instead of use a default.
2. **Insecure cookie setting:** `secure: false` in [src/app/api/auth/route.ts](G:/Kiro-workspace/giftos/src/app/api/auth/route.ts).
3. **Middleware weakness:** It checks cookie presence but does not verify JWT on middleware, and API routes are responsible for validation.
4. **Stale authorization claims:** Role and permissions are embedded in the JWT for 24 hours. Disabling or changing a user does not immediately revoke the token.
5. **First-admin bootstrap race:** [src/app/api/auth/route.ts](G:/Kiro-workspace/giftos/src/app/api/auth/route.ts) uses `countDocuments()` then `insertOne()`. Two requests can both observe no users. Setup is public and has no human-approved one-time bootstrap secret.
6. **Privilege escalation:** A manager may use the employee creation route to create an owner because the route accepts role_id values and has no role hierarchy rule.
7. **Incomplete authorization:** Many CRUD mutations only verify authentication. For example, employee update and most products/categories/finance/wrapping/device routes do not check permission.
8. **Error disclosure:** Several catch blocks return `err.message`, including auth and health-adjacent code.
9. **CSRF review needed:** SameSite is lax and mutations are cookie-authenticated. The app should adopt CSRF protection or reject unsafe origin/provenance if deployed cross-site.
10. **Public setup and setup-check:** Both are public; setup should be disabled after bootstrap and protected against unaudited retries.

### Recommended security controls

- Fail startup or login when `AUTH_SECRET` is absent or too weak.
- Set `secure: true` under HTTPS and use an explicit cookie/security configuration.
- Load role/permission state from Users on each privileged operation or use short-lived sessions plus server-side revocation.
- Centralize route authorization: owner, manager, cashier, and stock-clerk capability matrices.
- Implement a one-time bootstrap token stored outside the application database or an approved local bootstrap command.
- Add audit records for user changes, role changes, setup, and deactivation.
- Replace public database errors with stable client errors and server-side logs.

### Concrete target security requirements

#### Verified existing risk remediations

The following requirements follow from verified code:

- Startup must reject a missing or weak `AUTH_SECRET`; the hard-coded fallback in [src/lib/auth.ts](G:/Kiro-workspace/giftos/src/lib/auth.ts) must be removed.
- Production login cookies must use `Secure`, `HttpOnly`, a strict/approved `SameSite` policy, and an appropriate domain/path.
- First-admin setup must be a single atomic operation or distributed condition and must become disabled after the first approved bootstrap.
- Employee creation must prohibit a manager or lower role from assigning owner privileges. Only an owner may assign owner; role changes require an approved hierarchy.
- Every mutating route must enforce the server-side permission matrix independently; middleware must not be the authorization boundary.
- Role and permission changes must invalidate or supersede existing JWT access. Authentication should load current active role/permissions or use a short session plus server-side revocation.
- Staff deactivation must prevent login and invalidate active sessions at the next request or through a server-side session revocation mechanism.
- Mutations must validate origin/provenance for browser requests. CSRF protection or signed/request-origin checks must cover cookie-authenticated state changes. SameSite alone is not sufficient evidence for all deployment models.
- AuditLogs must record actor, actor type/ID, action, target entity/ID, before/after version or hash, timestamp, source, operation ID, and outcome.
- API error responses must use stable codes; database, Sheets, credential, stack, and internal identifiers must not be sent to clients.

#### Proposed target controls requiring human approval

- Exact role hierarchy and permission names.
- Session lifetime and revocation SLA after role/deactivation changes.
- CSRF mechanism and deployment origin allowlist.
- Bootstrap method: secret, signed setup command, or human activation outside the public login API.
- Whether audit-log writes are synchronous for security-sensitive actions.
- Password policy and administrator reset/recovery procedure.
- Separate human- and service-account actor enums.

## 8. Business logic trace

### Product creation/update

- Product POST and PUT validate name and price basics and enforce SKU uniqueness as a pre-check.
- Product CRUD is in [src/app/api/products/route.ts](G:/Kiro-workspace/giftos/src/app/api/products/route.ts) and [src/app/api/products/[id]/route.ts](G:/Kiro-workspace/giftos/src/app/api/products/[id]/route.ts).
- Money is JavaScript `Number` in MongoDB/BSON; no integer-satang representation exists.
- SKU uniqueness is application pre-check plus a MongoDB index in [src/lib/mongo/indexes.ts](G:/Kiro-workspace/giftos/src/lib/mongo/indexes.ts).

### Stock adjustment

- Manual adjustment is in [src/app/api/inventory/adjust/route.ts](G:/Kiro-workspace/giftos/src/app/api/inventory/adjust/route.ts).
- Adjustment sets exact quantity; in adds; out and sale subtract.
- Out/sale use `Math.max(0, current - quantity)` rather than reject insufficient stock.
- Inventory update and movement insert are separate writes and are not in a transaction.
- Retry creates duplicate movement and repeats quantity updates; no idempotency key exists.

### POS/order creation

- POS posts cart/customer/discount/payment details to [src/app/api/orders/route.ts](G:/Kiro-workspace/giftos/src/app/api/orders/route.ts).
- Every POS order is inserted with `status: completed` and `paymentStatus: paid` when a payment method is supplied.
- Subtotal/discount/tax/total are computed in JavaScript floats.
- The order and embedded items/transactions are inserted first.
- Stock is then deducted product-by-product and each sale movement is inserted separately.
- Order-number allocation reads then increments a settings field with separate writes.
- No MongoDB transaction/session wraps order, stock, movement, and number operations.
- No stock availability preflight or stock insufficiency rejection exists.
- No DRAFT order state exists.
- No inventory reservation exists.
- No refund or return workflow is implemented.

### Order status updates

- [src/app/api/orders/[id]/route.ts](G:/Kiro-workspace/giftos/src/app/api/orders/[id]/route.ts) allows status and payment-status updates without enum validation.
- Completed-to-cancelled is prohibited, but no stock restoration or audit record exists for other transitions.
- A non-completed order can be marked completed directly with paid status; it does not perform a stock confirmation.

### Customer management

- MongoDB customer CRUD is implemented.
- Loyalty tier and points fields exist, but POS does not visibly update points or apply membership discounts.
- Customer identity is primarily snapshot-free: orders retain only a customer ID and not a customer snapshot.

### Payment and refunds

- Existing MongoDB payment records are embedded in `orders.transactions`.
- There is no separate PaymentTransactions collection/tab implementation.
- Payment method is stored as text.
- There is no provider, provider event ID, refund state, idempotency key, or reversal operation.
- A supplied payment method marks the order paid without provider verification.

### Audit

- No AuditLogs or audit-event writes were found.
- Existing stock movement records record user and note, but not a complete action audit.
- Settings, employee, order, payment, and finance changes do not have consistent audit events.

## 9. SQLite-to-Google-Sheets migration challenges

1. **Monetary precision:** SQLite and MongoDB currently use floats/Numbers. Google Sheets cells can introduce display and locale ambiguity. All monetary values must migrate to integer satang.
2. **Identifier migration:** SQLite integers and MongoDB ObjectIds must be converted to stable external IDs. Sheets formulas, direct edits, and future inserts need a consistent ID format.
3. **Sheet write limits:** Google Sheets is slower and more heavily rate-limited than MongoDB/SQLite. Batched writes and bounded operations are required.
4. **Concurrency:** Two clients can append/update without a database transaction. Optimistic locking or operation serialization is necessary.
5. **Append-only movements:** Inventory state must be derived or reconciled from append-only movements, but not silently overwritten.
6. **Data snapshots:** Orders need customer/item snapshots independent of later entity changes.
7. **Partial and interrupted writes:** A sheets row append plus status update plus movement append can partially complete. OperationJournal and idempotency are required.
8. **Data types:** Sheets is not typed consistently. The application must validate IDs, integers, booleans, timestamps, enums, and nulls.
9. **Locale:** Thai decimal/thousand separators and time zones must not be embedded into values.
10. **Recovery:** Sheets is a primary business store but needs an independent export, snapshots, and a documented restore process.
11. **Spreadsheet permissions:** Direct editors can bypass app validation. Schema ownership and edit policy must be explicit.
12. **Embedded Mongo data:** MongoDB orders embed items and transactions; migration must de-normalize only according to approved schemas rather than blindly flattening.
13. **Unsupported legacy records:** Wrapping materials, variants, and unused fields may need explicit migration decisions.

## 10. MongoDB migration status

### Implemented

- Runtime code is ported to MongoDB.
- MongoDB migration script exists and is repeatable by `sqliteId` upsert.
- MongoDB indexes exist for core records.
- SQLite export data is available.
- Conditional MongoDB tests exist.

### Incomplete or unsafe

- The export script named by the package is absent.
- There is no migration dry-run/rollback/snapshot process.
- Basic validation does not verify exact counts or referential integrity.
- Migration upserts preserve existing extra documents and can produce stale or duplicate logical records.
- Runtime operations do not use transactions.
- MongoDB ObjectIds are exposed and used as API IDs.
- Financial calculations remain float-based.
- Payment, audit, journal, and idempotency concepts are absent.
- No Google Sheets migration bridge exists.

## 10A. SQLite and MongoDB source-of-truth uncertainty

The repository does not establish one authoritative business dataset. SQLite and MongoDB are two potentially divergent copies and may have different timestamps, completeness, and mutation histories.

### Evidence required to establish authority

| Domain | Required evidence |
|---|---|
| Users | Snapshot of both sources, password-hash provenance, latest account update, active role, deactivation time, and employee audit evidence. |
| Products | Latest source timestamp, SKU/barcode uniqueness, category references, variant records, images, active state, cost/sell prices, and last known edits. |
| Stock | Immutable source snapshot plus stock_movements/history, source-specific inventory totals, last movement, and inventory adjustment provenance. |
| Customers | Latest profile, contact uniqueness, membership tier/points, order references, and evidence of direct edits or merges. |
| Orders | Canonical order number, source timestamps, status history, item snapshots, customer snapshot, total breakdown, and existing transactions. |
| Payments | MongoDB embedded transactions, legacy SQLite transactions, external provider records if available, provider event IDs, refund/reversal evidence, and reconciliation totals. |
| Inventory movements | Complete movement history, movement IDs, actor IDs, reason, quantity delta/sign, product/variant, source time, and any replay or manual correction. |

The export is not proof of freshness. The SQLite export itself is a point-in-time artifact, and no evidence in this assessment establishes whether MongoDB was populated later or whether subsequent writes occurred in both stores.

### Conflict handling proposal

- Produce immutable snapshots of both sources with hashes and timestamps.
- Define source precedence per domain before comparing records; do not use a repository-wide first/last winner rule.
- Preserve each source record and a migration provenance record instead of silently overwriting.
- Match records first by stable migration/provenance IDs, then approved natural keys such as SKU, order number, email, and provider event ID.
- Quarantine ambiguous duplicates and record them for human resolution.
- Do not invent missing customer snapshots or payment provider IDs.
- Use exact satang conversion and reject legacy values that cannot be converted without ambiguity.
- Require a signed reconciliation report for authoritative totals and count differences.

### Provenance requirements

Each migrated row should retain, at minimum:

- Source system (`sqlite` or `mongodb`)
- Source record ID
- Source snapshot ID or export hash
- Migration batch ID
- Source timestamp and target timestamp
- Mapping or merge resolution
- Conflict status and human resolution record
- Initial/last known state

## 10B. Mission 03 Revision 3.3 unresolved issues review

Revision 3.3 is not approved and was not present as an independent specification in the repository. The following review distinguishes current assessment coverage from required implementation decisions.

| Issue | Current assessment coverage | Missing/unresolved | Resolution required before implementation |
|---|---|---|---|
| Inventory crash recovery and journal checkpoints | Identifies split writes and OperationJournal as required | No checkpoint schema, phase names, lease/timeout, replay policy, or compensation semantics | Approve operation states, checkpoint fields, crash recovery owner, retry deadlines, and escalation behavior |
| Multi-item partial-operation recovery | Identifies that order + stock + movement writes can partially complete | No item-level statuses or accepted/failed movement model | Approve atomic vs compensating behavior and a per-item journal state for each stock line |
| Conflicting payment notifications | Identifies duplicate-provider risk and provider event uniqueness | No conflict precedence, terminal states, or provider disagreement policy | Define accepted event ordering and how success/failure/unknown events conflict |
| Duplicate and out-of-order provider events | Identifies idempotency and replay requirements | No event table, provider scope, event ordering, or terminal-event policy | Define provider-scoped key, event sequence/version, and processing rules |
| Pending payment and overpayment prevention | Identifies separate order/payment statuses and missing pending behavior | No pending-payment timeout, partial-payment limit, or overpayment rule | Approve allowed payment states, payment capture rules, and overpayment handling/refund workflow |
| Refund conflicts and duplicate refunds | Identifies refund records and idempotency as missing | No refund state machine, maximum refunded amount, or duplicate key | Approve refund request/completion/failed states and immutable refund operation ID |
| Initial stock snapshots, including zero-stock products | Identifies stock migration and movement history reconstruction | No seed movement/adjustment semantics or exact handling of products without inventory rows | Define opening-stock movement type/actor/date and whether zero stock is explicitly stored or derived |
| BigInt and JavaScript safe-integer limits | Identifies integer satang but not exact implementation limits | No approved satang range, BigInt serialization, or Google Sheets numeric/text policy | Approve maximum satang and require exact server-side parse/string conversion; reject unsafe values |
| Actor enum consistency | Existing user roles are owner/manager/cashier/stock_clerk, but no canonical actor enum/spelling in a journal | No actor enum, service/system actor, or staff-deactivation rule | Approve actor enum and ownership for staff, system, webhook, migration, and recovery actions |
| Provider-scoped event uniqueness | Recommends provider + event ID but does not have a schema | No composite uniqueness or provider account/client scope | Approve uniqueness scope, for example `(provider, provider_account, event_id)`, and storage format |
| Cancelled orders with outstanding refunds | Notes order cancellation but not refunds | No rule for cancelled paid/refunded/partially paid states or stock reversal | Approve state transitions and whether cancellation is blocked until refunds settle or is tracked as outstanding |
| Payment/refund journal workflows | Recommends PaymentTransactions and OperationJournal | No journal entry shapes or payment/refund relationship model | Approve append-only payment/refund journal and reconciliation/rollback checkpoints |

These unresolved issues are dependencies, not implementation details that may be guessed by the coding agent.

## 11. Existing Google Sheets integration status

**No implementation or spreadsheet mutation was found.**

There are no:

- Google API client dependencies.
- Google Sheets route handlers.
- Spreadsheet service-account setup.
- Tab creation/provisioning code.
- Range read/write helpers.
- Retry/rate-limit/error handling.
- Concurrency or idempotency mechanism.
- Spreadsheet backup or recovery code.

The spreadsheet ID and name are external mission inputs only. The repository cannot confirm credentials or editor permissions.

No spreadsheet tabs, cells, values, or tab order were modified during this assessment.

## 12. Spreadsheet integration prerequisites

Before implementation, a server-side service account must have editor access to the Giftos spreadsheet. The application must be able to read and update exactly the approved application tabs while existing overview tabs `ชีต1` and `ชีต2` remain untouched.

Recommended server-only environment variables:

- `GOOGLE_SHEETS_SPREADSHEET_ID`
- `GOOGLE_SERVICE_ACCOUNT_EMAIL`
- `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`
- Optional `GOOGLE_SHEETS_API_SCOPE`

The private key must remain server-only, must not be committed, and must not be included in browser bundles or reports. The final names and secret manager mechanism require human approval.

Required capability:

- Google Sheets API v4 credentials with a service account.
- Editor permission shared to the spreadsheet.
- Spreadsheet ID allow-listing.
- A server-side range adapter.
- Structured API error handling.
- Exponential backoff for transient 429/5xx failures.
- Batch reads/writes where appropriate.
- Explicit conflict and partial-write handling.
- Separate read-only export/backup process.

Knowing the Spreadsheet ID is not evidence of permission.

## 12A. Target spreadsheet protection and access policy

The live spreadsheet must not be accessed or modified during this assessment. The following is a proposed access-control design requiring human approval.

- **Explicit tab allowlisting:** Only approved application tabs may receive application writes. No route or provisioning script may enumerate or mutate an undeclared sheet.
- **Overview sheets:** `ชีต1` and `ชีต2` must remain untouched, unrenamed, un-reordered, undeleted, and outside any write range.
- **Workbook write boundary:** The service account must not be granted permission to replace or delete the workbook. It should be a controlled editor only for the named workbook and environment.
- **Protected ranges:** Use protected ranges and sheet protections for application-owned headers, IDs, calculated columns, and immutable audit/movement fields. Protection reduces accidental edits but is not a security boundary: authorized editors, owners, and service-account credentials can still bypass or edit protections.
- **Tab creation/deletion:** Disable automation from creating, deleting, renaming, or reordering tabs. Provisioning must require a separate, reviewed script and explicit approved tab manifest.
- **Header ownership:** Freeze and protect the first/header row. Runtime writes must identify a tab by stable allowlisted title and validate exact required headers before a mutation.
- **Direct edit policy:** Application-managed tabs should be read-only for ordinary staff. If owners require direct edit access, direct edits must be prohibited for IDs, status fields, money, quantities, operation keys, and reconciliation columns. Direct edits should be detected and reconciled rather than silently overwritten.
- **Service account isolation:** Use one service account per environment or clearly separated credentials if the business approves; do not use personal accounts for production application writes.
- **Workbook permissions:** Sharing editor access to the whole workspace or domain may expose the workbook beyond the application. Grant least privilege and audit sharing changes.
- **Backup:** Before any future implementation write or migration, export a timestamped read-only workbook snapshot and retain source/target checksums. If direct Sheets backups are available, validate them independently.
- **Recovery:** A recovery runbook must identify how to stop writers, freeze projections, restore a snapshot, replay the journal, and reconcile accepted operations.
- **Audit:** Record sharing changes, tab changes, range changes, direct edits where detectable, service-account writes, and migration batch writes outside the application audit model.

## 13. Existing application-to-spreadsheet mapping

| Existing domain | Proposed 11-tab destination | Mapping note |
|---|---|---|
| System roles/users | Users | Roles and permissions may remain user fields or require an approved role model |
| Categories | Categories | Direct |
| Products/variants | Products | Variants currently unsupported and need an approved schema decision |
| inventory and stock_movements | InventoryMovements | Inventory quantity should be derived or reconciled; movement is append-only |
| customers/membership_tiers/points | Customers | Tier and points fields need approved Customers columns |
| orders | Orders | Store order snapshots, status, totals, timestamps, and refs |
| order_items and wrapping package items | OrderItems | Wrapping and product items need a consistent item model |
| settings | AppSettings | Replace key/value ambiguity with typed, validated rows |
| audit/access/system actions | AuditLogs | Not implemented today; new Phase 1 requirement |
| transactions | PaymentTransactions | Split from Orders and add provider event IDs/status/refunds |
| interrupted operations/retries | OperationJournal | New recovery and idempotency ledger |

This table is a recommendation, not evidence of approved 3.3 behavior.

## 14. Missing spreadsheet entities or unsupported features

Confirmed missing or underrepresented:

- AuditLogs
- PaymentTransactions
- OperationJournal
- Provider-scoped payment event IDs
- Refund and reversal structures
- Idempotency keys for inventory/payment/order operations
- Integer satang fields
- Order confirmation stock checks
- DRAFT order support
- Customer snapshot fields
- Order item snapshot fields
- Append-only inventory movement semantics
- Retry/recovery state
- Variant support in active MongoDB APIs
- Wrapping materials and package-material BOM
- Supplier purchase/receiving workflows
- Expense categories and expenses support decision
- Device configuration support decision
- Membership discount and point redemption behavior
- Reports as derivations from canonical source data
- Dedicated role/permission entity or approval decision

Features outside the 11 tabs must not be removed. They need approved support rows/tabs or a documented non-tab persistence decision.

## 15. Data migration and preservation strategy

### Recommended migration sequence

1. Freeze business writes and produce immutable SQLite and MongoDB snapshots.
2. Export SQLite using a read-only, repeatable extractor.
3. Inventory all logical entities and reconcile MongoDB as a second source.
4. Decide source-of-truth precedence for records that differ between SQLite and MongoDB.
5. Generate stable external IDs for all entities and map old IDs.
6. Convert all monetary values to integer satang and reject conversion ambiguity.
7. Derive or reconstruct initial InventoryMovements and reconcile resulting quantities.
8. De-normalize MongoDB embedded items/transactions into Orders, OrderItems, and PaymentTransactions according to schema approval.
9. Migrate users/password hashes, but rotate/reissue secrets and immediately disable expired or unknown accounts.
10. Import in reference-order: Users, Categories, Products, Customers, AppSettings, Orders, OrderItems, InventoryMovements, payments, audit, journal.
11. Add a migration-only import ID or provenance field to every row.
12. Export pre-cutover Sheets snapshot and run independent reconciliation.
13. Keep MongoDB and SQLite read-only fallbacks until explicit acceptance.

No migration should run before architecture approval and a signed cutover/recovery plan.

## 15A. Expanded migration and rollback requirements

### Stable ID and mapping

- Generate a stable external ID strategy only after human approval.
- Preserve source IDs in provenance fields rather than as the sole runtime identifier.
- If natural-key matching is used, retain collision and merge decisions; never merge by email/name/phone without a review rule.
- Preserve every order number and prevent duplicate allocation during cutover.
- Preserve original timestamps in ISO 8601 with an approved timezone representation.
- Assign migration IDs separately from business operation IDs.

### Exact reconciliation

- Reconcile exact row counts, logical record counts, foreign-key references, and active/archived state.
- Reconcile product SKU/barcode uniqueness and customer identity rules.
- Reconcile order count, item count, subtotal, discount, tax, total, and payment totals.
- Reconcile inventory opening quantity plus every movement against closing quantity.
- Compare source and destination revenue, refunds, outstanding balances, expenses, and customer points only after semantics are approved.
- Quarantine zero/ambiguous conversions and missing references instead of coercing them.
- Produce a machine-readable reconciliation report and a human-readable exception report.

### Integer-satang conversion

- Parse source values exactly before converting. Do not convert by `parseFloat` or by string locale coercion in JavaScript without a decimal library and approved policy.
- Store satang as integer or exact decimal text. Do not use `Number` for source conversion if the value exceeds JavaScript safe-integer limits.
- Define the maximum supported satang value and reject overflow.
- Do not store Thai thousands/decimal punctuation as numeric data.
- Reconcile totals from source and target using exact BigInt or decimal arithmetic.
- Google Sheets API numeric cells may be subject to JavaScript/Sheets numeric limitations. If exact satang cannot be guaranteed in numeric cells, store the integer as a protected string and parse it only on the server.

### Inventory history reconstruction

- Determine whether source inventory is authoritative or whether movement history is authoritative.
- If movement history is complete, derive opening and closing inventory and flag unexplained gaps.
- If movement history is incomplete, create a clearly labeled migration opening snapshot movement for each product/variant, including zero-stock products.
- Include actor enum and provenance for migration snapshot movements.
- Do not infer historical sales or adjustments without source evidence.
- Reconcile inventory state per product/variant before and after the migration.

### Order and payment snapshots

- Store order item name, unit price, discount, line total, and variants/wrapping at order time.
- Store customer snapshot fields or an immutable customer reference policy.
- Split order status from payment status.
- Rebuild PaymentTransactions from SQLite and MongoDB evidence, but do not synthesize provider event IDs.
- Cancelled/refunded/partial orders require explicit state and outstanding-refund decisions.
- Preserve original legacy transaction rows in migration provenance even if no provider event exists.

### Migration provenance

- Every target row must identify source and batch provenance where applicable.
- Migration writes must use idempotent batch/row keys.
- Retain a manifest of source snapshot hashes, row mappings, conflicts, exceptions, and target row IDs.
- Keep rejected rows in a non-destructive exception store.
- Do not reuse ordinary runtime operation IDs for migration batches.

### Backup verification

- Snapshot SQLite database files and export JSON before migration.
- Snapshot MongoDB collections or database state before writes.
- Export/backup the target workbook before cutover.
- Verify snapshot checksums and record restoration tests.
- Keep backups outside the source worktree and preserve access controls.

### Cutover criteria

- Architecture and Revision 3.3 decisions are approved.
- Source snapshots are immutable and reconciled.
- Target has exact schema and tab allowlist.
- Critical reconciliation reports have no unresolved exceptions.
- Security, auth, and permission tests pass.
- A rollback runbook and rollback owner are approved.
- Human approval explicitly authorizes switching the production data source.

### Rollback criteria

- Required cutover criteria are unmet.
- Any unresolved mismatch in orders, paid/refunded payments, inventory totals, users, or migration provenance is detected.
- Target write failures exceed the approved retry/recovery threshold.
- Direct or automated writes create unapproved tabs/range changes.
- Source data or backup verification fails.

### Rollback procedure

1. Stop application writes to Sheets.
2. Preserve all OperationJournal and migration exception records.
3. Switch the application back to the preserved SQLite/MongoDB source only after human approval.
4. Use the latest verified snapshots and reconciliation evidence.
5. Record the reason, actor, time, affected orders/movements/payments, and recovery actions.
6. Do not overwrite or delete legacy SQLite/MongoDB data during rollback.
7. Obtain fresh acceptance before attempting another cutover.

## 16. Proposed target architecture

### Application boundary

- Next.js server routes are the only writers.
- Browser code receives JSON APIs and no credentials.
- Google Sheets API access is server-side.
- All writes go through a `Repository`/data-access abstraction that can enforce validation and idempotency.
- Existing UI remains; API response serialization preserves compatibility where practical.

### Core invariants

- All money is integer satang in storage and calculations.
- Order status and payment status are separate and enum-constrained.
- DRAFT orders do not reserve or deduct stock.
- Confirmation verifies stock atomically/serializably and appends movements before completion or records compensating/recovery work.
- InventoryMovements is append-only.
- AuditLogs receives security and business mutations.
- OperationJournal records a unique operation key and every stage/outcome.
- PaymentTransactions use provider plus provider event ID for deduplication.
- Retries are safe and do not duplicate stock or payments.

### Google Sheets-specific design requirements

- Batch reads.
- Range layouts based on schema and stable header row.
- Stable row IDs.
- Optimistic revision/checksums or row-version fields.
- Serialized mutations for operation classes that require consistency.
- Exponential retry for transient 429/5xx.
- Dead-letter/recovery journal for permanent failures.
- Independent nightly/export backups.
- Spreadsheet direct edits restricted or reconciled from an explicit owner policy.

## 17. Recommended implementation phases

### Phase 1 — Repository and architecture assessment

Status: complete.

Deliverables:

- This assessment.
- Preserve the dirty worktree and local data.
- No source or spreadsheet changes.

### Phase 2 — Architecture approval

Before coding:

- Approve/replace Revision 3.3.
- Define exact tab schemas and enums.
- Decide money, IDs, snapshots, stock, payments, refunds, audit, journal, and bootstrap.
- Define direct-edit policy and support-tab strategy.

### Phase 3 — Google Sheets integration foundation

- Add server-only credentials and secrets.
- Add spreadsheet API dependency.
- Implement read/write abstraction and 11-tab schema.
- Implement retries, validation, and OperationJournal.
- Do not alter existing data or switch runtime yet.

### Phase 4 — Business data migration

- Build dry-run export and exact reconciliation.
- Move read domains one at a time.
- Keep SQLite/MongoDB intact.
- Verify each feature and restore snapshot on failure.

### Phase 5 — Authentication, transactions, and operational safety

- Fix fallback secret/cookies/bootstrap/authorization.
- Implement satang and payment models.
- Implement inventory confirmation and idempotency.
- Implement audit and recovery.

### Phase 6 — Verification and cutover

- Run full tests and reconciliation.
- Export/backup MongoDB/SQLite and Sheets.
- Human approval required before changing the production data source.
- Cut over one domain or all domains using a rollback plan.

## 18. Risks and failure scenarios

| Risk | Impact | Mitigation |
|---|---|---|
| Spreadsheet API outage | Writes/read fail | Retry, journal, queue recovery, preserve data |
| 429/rate limit | Partial operations | Backoff, batching, serialized mutations |
| Concurrent writes | Lost updates or duplicates | IDs, revision, lock/serialization, idempotency |
| Partial POS operation | Order exists without stock/payment or reverse | OperationJournal and compensating/recovery workflow |
| Overselling | Negative or inconsistent stock | Preflight stock and confirmation gate |
| Float/decimal corruption | Financial mismatch | Integer satang and exact validation |
| Direct spreadsheet edits | Bypass app validation | Restrict editing or reconciliation/detection |
| Credential leak | Unauthorized data access | Secret manager, least privilege, rotation |
| Auth secret change/absence | Login invalid or account takeover | Startup validation, secret rotation plan |
| Setup race | Multiple/unauthorized admins | Atomic/approved one-time bootstrap |
| Stale JWT permissions | Unauthorized access after role change | Revalidate role server-side |
| Migration mismatch | Data loss or duplication | Snapshots, exact reconciliation, provenance |
| Refund double-processing | Incorrect money/stock | Separate provider event ID and idempotency |
| Sheet data corruption | Business data loss | Backup/export and restore procedure |
| Unapproved 3.3 implementation | Product rework or wrong behavior | Phase 2 approval gate |

## 19. Tests required before migration acceptance

### Repository/static checks

- Fresh install and existing-database startup behavior.
- Build, lint, and test suites.
- Exact MongoDB/SQLite route inventory.
- Secret and credential scan.
- Verify no browser bundle contains server credentials.

### Migration integrity

- Row counts for every source and destination entity.
- Exact IDs and foreign-key referential integrity.
- Stable repeated migration with no duplicates.
- Satang conversion for every monetary field and zero precision loss.
- Customer/item snapshots after source entity edits.
- Date/time and timezone round trips.
- UTF-8 and Thai text round trips.
- Order total equals subtotal minus discount plus tax.
- Inventory opening + movements = closing quantity.
- No negative inventory in the migrated state.
- Missing/ambiguous legacy variants and wrapping materials are reported rather than silently dropped.

### Authentication

- No fallback secret.
- Setup is impossible after bootstrap.
- Concurrent setup creates exactly one owner.
- Secure cookie configuration.
- Permission matrix for every route.
- Manager cannot create/grant owner unless approved.
- Disabled/deleted users lose access.
- JWT claims do not override server-side current role.
- CSRF/origin behavior.

### POS/inventory/payment

- DRAFT order cannot deduct stock.
- Confirmation blocks insufficient stock.
- Concurrent confirmations cannot oversell.
- Same operation key returns the same result.
- Retry cannot duplicate an order/item/movement/payment.
- Interrupted order write recovers safely.
- Cancellation reverses only approved effects.
- Refund produces one PaymentTransaction/reversal.
- Provider event IDs deduplicate.
- Partial payment and refund states reconcile.

### Google Sheets operations

- Read/write to a test spreadsheet only.
- Tab names and existing overview sheets are untouched.
- Header drift and missing columns fail safely.
- 429 and transient 5xx retry correctly.
- Permanent API failure leaves OperationJournal in an actionable state.
- Direct-edit conflict detection.
- Batch write partial failure recovery.
- Export/backup and restore test.
- Concurrency test across multiple browser/API sessions.

### Cutover acceptance

- 100% reconciliation of source and destination totals.
- Independent human review of inventory and customer/order snapshots.
- Human approval recorded before production source change.
- Rollback to SQLite/MongoDB tested.
- Post-cutover monitoring and read reconciliation passed.

## 20. Outstanding questions requiring human decisions

1. Is Revision 3.3 approved, or should specific sections be revised and re-reviewed?
2. Which spreadsheet tabs are application-managed? Must all direct edits be prohibited on application tabs?
3. What exact column headers, data types, and status enums are required for each tab?
4. Will IDs be UUIDs, ULIDs, ObjectId-derived strings, or spreadsheet-specific IDs?
5. What is the canonical timestamp format and timezone?
6. Should all monetary values be represented in satang as integers? What is the approved conversion rule for legacy floats?
7. What are the allowed order statuses and confirmation transitions?
8. Are POS checkouts DRAFTs or immediately completing orders?
9. Does stock reserve on DRAFT/processing or deduct only on confirmation?
10. How should insufficient stock be reported and handled in the UI?
11. What payment providers and payment methods are in scope?
12. How are provider event identifiers supplied and verified?
13. How are partial payments, refunds, reversals, and chargebacks represented?
14. Should customers store loyalty tier/points, or is that outside the current approved entity model?
15. How should wrapping packages/material/BOM and product variants be represented?
16. Where do suppliers, expenses, devices, membership tiers, and reports belong in the target architecture?
17. What is the approved role/permission model and privilege hierarchy?
18. What one-time first-admin bootstrap method is approved?
19. Which spreadsheet account owns credential and permission administration?
20. What backup interval and retention policy are required?
21. What is the rollback authority and cutover approval owner?
22. Which MongoDB/SQLite database is canonical for missing or conflicting data?
23. When migration is accepted, may legacy SQLite/MongoDB remain preserved but read-only?
24. Are direct edits to existing overview sheets `ชีต1` and `ชีต2` forbidden forever?

## 20A. Revision 1.1 findings and dependencies

### 1. Newly verified findings

- The active runtime route set uses MongoDB for POS, inventory, users, and application entities.
- The SQLite schema contains product variants, wrapping materials, and wrapping package materials that have no complete active MongoDB route/API implementation.
- Supplier, expense, device, membership, wrapping, and variant features have additional entities or unresolved target-model decisions.
- The Employee UI uses static role IDs 1–4 and the Employee API maps those IDs directly to role names/permission arrays.
- The live MongoDB/SQLite source freshness and authority cannot be established from repository evidence.
- Devices include a UI-level simulated test rather than evidence of real device connectivity.
- No Google Sheets implementation or live spreadsheet access was found or attempted.

### 2. Findings that remain unverified

- MongoDB dataset contents and live record counts.
- Whether SQLite export is newer or older than MongoDB.
- Whether the SQLite database or MongoDB contains authoritative customer points or memberships.
- Whether external payment provider integrations exist outside this repository.
- Whether the target service account has spreadsheet access.
- Whether existing overview tabs and application tabs already contain protected ranges or direct-edit data.
- Whether Revision 3.3 exists outside the repository or is approved elsewhere.

### 3. Newly identified architectural risks

- Sheets range operations cannot safely implement concurrent inventory/payment transactions.
- A crash between orders, movements, payments, journal updates, and refunds can leave inconsistent business state.
- Option B requires a shared coordination mechanism; multiple staff and instances invalidate all lock assumptions based only on an in-process process.
- The existing POS has no draft/confirmation stock gate and may oversell or clamp stock.
- Provider events, refunds, cancelled orders, and overpayments have no implementable key/state model in the current code.
- Legacy float values can exceed or lose precision if migrated without exact decimal/satang handling.
- Direct spreadsheet edits can bypass application invariants even if protected ranges are used.

### 4. Recommended decisions requiring human approval

- Whether Revision 3.3 is approved or must be revised.
- Whether Google Sheets is the sole store or is projected from a transactional operational backend.
- The exact inventory and payment serialization mechanism.
- Provider and payment semantics.
- Stock snapshot, DRAFT, confirmation, cancellation, refund, and overpayment rules.
- Stable ID and satang schemas.
- Source precedence for SQLite versus MongoDB.
- Support entities/tabs for suppliers, expenses, devices, membership, variants, wrapping materials/BOM, and reports.
- Spreadsheet sharing, service accounts, protected ranges, direct-edit policy, backup, and restore ownership.
- Production cutover and rollback authority.

### 5. Dependencies before implementation

- Signed architecture approval.
- Spreadsheet permission and credential provisioning.
- Approved 11-tab + support entity schema.
- Approved actor, role, status, provider-event, and operation enums.
- Approved source-of-truth reconciliation rules.
- Implemented or selected transaction coordination backend.
- Exact satang and safe-integer policy.
- Backup and recovery environment.
- Human authorization to perform only read-only work until implementation approval.

## 21. Final assessment

### What currently works

- MongoDB-backed application pages and API routes.
- Basic CRUD for core POS entities.
- Basic POS order and inventory flows.
- Legacy SQLite schema, seed, export, and initial data.
- MongoDB migration script and basic migration validation.

### What is incomplete

- Google Sheets integration.
- Exact and approved 11-tab schemas.
- Exact source/destination reconciliation.
- Product variants and wrapping material workflows.
- Membership/points/payment/refund behavior.
- Audit and operation recovery.

### What is unsafe

- Hard-coded JWT fallback.
- Public/incomplete first-admin bootstrap.
- Insecure cookie setting.
- Incomplete authorization checks.
- Overselling/clamping behavior.
- Split-write order/inventory/payment operations.
- Float monetary storage.
- Unreviewed untracked credential files.

### What must change

- Architecture approval.
- Google Sheets server adapter.
- Satang, status, snapshot, movement, journal, payment, and audit redesign.
- Security and transaction/recovery redesign.
- Exact migration and cutover controls.

### What can be preserved

- Existing UI and feature areas.
- Core API route structure.
- Business domain concepts.
- Existing MongoDB and SQLite data after snapshots.

### Decisions required

The outstanding questions in Section 20 must be answered by human architecture owners.

### Recommended next implementation mission

Do not implement Google Sheets code yet. The recommended next mission is **Phase 2 — Architecture Approval**, with an approved schema and a resolved behavior specification, followed by a separate implementation authorization.
