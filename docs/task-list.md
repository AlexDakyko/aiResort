# aiResort: Master Task List

**Status:** Active  
**Updated:** 2026-12-04
**Detailed source:** [Implementation backlog](./implementation-backlog.md)

This is the navigation-level list of all project work. IDs and acceptance
criteria are defined in the implementation backlog. One work item must produce
one small, demonstrable, testable result.

## Status legend

- **Done** — implemented and verified.
- **Partial** — foundation exists, remaining work is listed in the backlog.
- **Next** — ready to become the immediate work focus after prerequisites.
- **Pending** — required work, but its implementation gate is not reached.
- **On hold** — blocked by a phase or approval gate.
- **Blocked** — requires an external decision or due diligence.

## 1. Requirements and product decisions

| ID | Task | Status | Depends on |
|---|---|---|---|
| P0-06 | Approve measurable NFRs and Belarus data-processing requirements | Partial — external legal review pending | P0-05 |
| P1-16 | Decide registration, account recovery, SMS OTP, mismatch and duplicate rules | Done | P0-06 |
| P1-16.1 | Decide how the patient learns a patient card is ready and handle mismatch or duplicate cards | Done | P1-16 |
| P1-16.2 | Approve account recovery and identity-verification rules | Done | P1-16.1 |
| P1-16.3 | Approve OTP lifetime, retry limits and re-send rules for patients and staff | Done | P1-16.1 |
| P1-17 | Approve specialist working hours, slot intervals, breaks and exceptions | Done | P0-06 |
| P1-17.1 | Approve specialist working hours, step size, breaks, leave and temporary exceptions | Done | P1-17 |
| P1-17.2 | Approve free, held, occupied and assigned slot definitions | Done | P1-17.1 |
| P1-17.3 | Approve calendar visibility range, annual calendar updates and September reminder | Done | P1-17.1 |
| P1-17.4 | Implement annual operating-calendar editing and holiday corrections | Pending | P0-02, P1-17.3 |
| P1-17.5 | Send Super Admin a September reminder to prepare next year's calendar | Pending | P1-15, P1-17.4 |
| P1-18 | Approve payment location, deadline handling, cancellation and receipt fields | Done | P0-06 |
| P1-18.1 | Decide payment location and maximum delay before Accountant confirmation | Done | P1-18 |
| P1-18.2 | Approve incorrect-confirmation and administrative-cancellation handling | Done | P1-18.1 |
| P1-18.3 | Approve payment amount, currency, method and receipt-reference fields | Done | P1-18.1 |
| P0-03 | Reconcile MVP requirements with the API contract and remove draft ambiguity | Partial | P1-16 to P1-18 |

## 2. UX and design approval

| ID | Task | Status | Depends on |
|---|---|---|---|
| P1-19.1 | Create the complete screen inventory for Patient, Super Admin and Accountant | Done | P1-16 to P1-18 |
| P1-19.2 | Define navigation, content order and primary actions for every role | Done | P1-19.1 |
| P1-19.3 | Create responsive loading, empty, error and success mockups | Done — 102 loaded and 8 state checks passed in mobile/desktop | P1-19.2 |
| P1-19.4 | Review and obtain explicit approval for every approved mockup | Partial — 17 approved after requested updates; 20 awaiting review | P1-19.3 |

The existing `App.tsx` remains a demonstration prototype and is not in this
approved production UI sequence.

## 3. Architecture and infrastructure

| ID | Task | Status | Depends on |
|---|---|---|---|
| P0-05 | Complete provider due diligence and approve Belarus-hosted architecture | Blocked | P0-06.3 |
| P0-05.3 | Approve deployment topology, backup/restore, cost and legal constraints | Pending | P0-05.2 |
| P0-02 | Create PostgreSQL migrations and the initial synthetic-data foundation | On hold | Requirements and UX gates |
| P0-04 | Complete CI/CD quality gates, integration suites and release approval | Partial | P0-02 and feature layers |

## 4. API and persistent backend

| ID | Task | Status | Depends on |
|---|---|---|---|
| P0-01 | Fastify application and `/health` foundation | Done | None |
| P0-03 | Finalize and validate the versioned OpenAPI contract | Partial | P1-16 to P1-18 |
| P1-01 | Implement one-time first Super Admin bootstrap | Pending | P0-02 |
| P1-02 | Implement login, session lifecycle and server-derived role | Pending | P1-01 |
| P1-03 | Implement patient registration and SMS phone verification | Pending | P1-02, P1-16 |
| P1-04 | Implement server-side role and ownership authorization | Pending | P1-02 |
| P1-05 | Implement SMS staff invitations and staff account activation | Pending | P1-02, P1-04, P1-16 |

## 5. Patient, procedure and scheduling foundation

| ID | Task | Status | Depends on |
|---|---|---|---|
| P1-06 | Implement patient search and unambiguous room/result selection | Pending | P0-02, P1-04 |
| P1-07 | Implement procedure details and specialist profiles | Pending | P0-02, P1-04 |
| P1-08 | Implement specialist working calendars and available slot calculation | Pending | P0-02, P1-07, P1-17 |
| P1-09 | Implement atomic assignment of a free procedure by Super Admin | Pending | P1-04, P1-06, P1-08 |
| P1-10 | Implement the patient's read-only personal schedule | Pending | P1-09, P1-07 |

## 6. Booking, payment and notifications

| ID | Task | Status | Depends on |
|---|---|---|---|
| P1-11 | Implement atomic paid booking through the next payment business-day close | Pending | P1-02, P1-08, P1-17.4, P1-18 |
| P1-12 | Implement patient cancellation of active temporary bookings | Pending | P1-11 |
| P1-13 | Implement Accountant confirmation of offline payment | Pending | P1-04, P1-11, P1-18 |
| P1-14 | Implement idempotent automatic booking expiration | Pending | P1-11 |
| P1-15 | Implement role-specific notifications and read state | Pending | P1-11, P1-13 |
| P1-18.4 | Implement default cashier settings and snapshot location/deadline on each booking | Pending | P0-02, P1-17.4, P1-18.1 |
| P1-18.5 | Implement audited payment-confirmation correction and Super Admin cancellation | Pending | P1-09, P1-11, P1-13, P1-18.2 |

## 7. Quality engineering

| ID | Task | Status | Depends on |
|---|---|---|---|
| P0-04.2 | Add PostgreSQL integration tests to CI | Pending | P0-02 |
| P0-04.3 | Extend 100% coverage gate to all first-party production code | Pending | New production modules |
| P0-04.4 | Verify successful and intentionally failing CI workflows | Pending | P0-04 |
| QA-01 | Add API contract and negative authorization tests for every role | Pending | P0-03 and P1 API stories |
| QA-02 | Add Playwright web E2E and responsive browser coverage | Pending | Approved mockups and UI stories |
| QA-03 | Run accessibility, keyboard and assistive-technology acceptance checks | Pending | Approved mockups |
| QA-04 | Run scheduling concurrency, booking deadline and failure-injection tests | Pending | P1-11 to P1-14, P1-18.5 |
| QA-05 | Run full regression and release acceptance before production | Pending | P1 and P2 MVP scope |

QA task IDs are proposed grouping IDs until they are decomposed into numbered
backlog subtasks.

## 8. Media, operations and release

| ID | Task | Status | Depends on |
|---|---|---|---|
| P2-01 | Implement approved media upload, publishing and deactivation | Pending | P0-05 |
| P2-02 | Configure backups and complete a restore/reconciliation drill | Pending | P0-05 |
| REL-01 | Create staging deployment and smoke-test workflow | Pending | P0-05 and P0-04 |
| REL-02 | Complete security review, secret handling and audit-log review | Pending | Production backend |
| REL-03 | Complete browser, mobile-width, performance and load acceptance checks | Pending | P0-06 and production UI |
| REL-04 | Obtain manual production approval and deploy through protected environment | Pending | REL-01 to REL-03 |
| P3-01 | Research competitors and alternatives to the paper schedule | Pending | No dependency; non-blocking |

## 9. Recommended execution order

1. P0-06 — approve NFR and data-processing constraints.
2. P1-16, P1-17, P1-18 — close registration, scheduling and payment decisions.
3. P0-03 — reconcile the OpenAPI contract.
4. P1-19 — approve role-based mockups.
5. P0-05 — complete provider due diligence.
6. P0-02 — implement migrations and PostgreSQL foundation.
7. P1-01 through P1-05 — implement identity and role authorization.
8. P1-06 through P1-10 — implement the Super Admin assignment and patient schedule flows.
9. P1-11 through P1-15 — implement booking, payment, expiration and notifications.
10. P2-01 and P2-02 — complete media and recovery.
11. QA and REL tasks — complete system, accessibility, load and production acceptance.

Execution must not advance past an approval gate merely because preceding
prototype code exists.
