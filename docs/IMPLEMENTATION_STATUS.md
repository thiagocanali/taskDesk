# Implementation status

Updated 2026-11-26. Delivery states distinguish implementation, review, integration
and hosted activation. Source in an open PR is IN_REVIEW, not DONE.
The master plan supplied on 2026-11-26 is the product direction; existing
AGENTS.md safety/review gates remain in force.

## Active batch — rendered UI audit, tokens and dashboard accessibility (2026-12-27)

| ID | Phase / priority | Task | Dependencies | State | Acceptance / evidence | Files |
| --- | --- | --- | --- | --- | --- | --- |
| TD-300 | 03/16 / P1 | Rendered responsive, keyboard and contrast audit | Local preview with a synthetic account | IN_REVIEW | Mobile 390×844 and desktop 1350×817, light/dark; 0 contrast failures in 224 dashboard and 14 login text nodes per theme; findings in AUDIT.md | AUDIT.md |
| TD-301 | 03 / P1 | Semantic design tokens and dark theme | TD-300 | IN_REVIEW | UI colors come from tokens; `prefers-color-scheme` dark theme; native controls follow `color-scheme`; search field styled | style.css, index.html |
| TD-302 | 16 / P1 | Keyboard, focus and screen-reader fixes | TD-301 | IN_REVIEW | Skip link; task-specific action names; aria-expanded/controls; focus moved into edit and restored; inline delete confirmation replaces `window.confirm`; decorative glyphs hidden | TaskDashboard.vue, App.vue, specs |
| TD-303 | 01/17 / P2 | UTC-safe date helpers extracted and tested | — | IN_REVIEW | Due-date display uses UTC; boundary tests including UTC+14; task serializer unit-tested | task-dates.ts, task-dates.spec.ts |
| TD-304 | 17 / P2 | Per-task history loading and search-clear event | — | IN_REVIEW | Concurrent history requests keep their own loading state; clearing search reapplies | TaskDashboard.vue, TaskDashboard.spec.ts |
| TD-305 | 18 / P0 | Validation of this batch | TD-300–304 | IN_REVIEW | Typecheck, 72 web + 69 API tests (16 PostgreSQL integration tests delegated to CI), production build and `audit:prod` | — |

This batch is front-end only: no API, schema, migration, authentication or hosted
configuration change. It does not verify a hosted deployment, real assistive
technology or 200% zoom. The sections below remain historical records.

## Previous batch — foundation audit and authentication (PR #24)
| ID | Phase / priority | Task | Dependencies | State | Acceptance / evidence | Files |
| --- | --- | --- | --- | --- | --- | --- |
| TD-100 | 00 / P0 | Reconcile main, PRs, CI and infrastructure | Read-only connectors | IN_REVIEW | Audit identifies real code vs hosted state; no duplicate PR | AUDIT.md |
| TD-101 | 00 / P0 | Persistent roadmap, status and debt inventory | TD-100 | IN_REVIEW | All master phases mapped; blockers and next action recorded | ROADMAP.md, TECHNICAL_DEBT.md |
| TD-102 | 02 / P0 | Shared account attempt budget | PostgreSQL; additive migration | IN_REVIEW | Exactly ten admissions across concurrent clients; expiry resets; RLS; errors fail closed | attempts.ts, schema.prisma, shared_auth_attempts migration |
| TD-103 | 02 / P0 | Connect shared throttle to auth routes | TD-102 | IN_REVIEW | 429 + Retry-After before credentials; 503 on store error; logout independent | routes.ts, attempts.test.ts |
| TD-104 | 01 / P1 | Preserve tokens during temporary identity outages | Existing independent auth | IN_REVIEW | Preserved incoming 3d7c0ea: network/503/429 retain token; guarded retry; 401 clears | auth.ts, App.vue, related specs |
| TD-105 | 18 / P0 | Regression and integration coverage | TD-102–104 | IN_REVIEW | Local tests/types/build pass; final CI runs migrations and all PostgreSQL tests | attempts*.test.ts, auth.neon.spec.ts |
| TD-106 | 02 / P0 | Document release, retention and rollback | TD-102–105 | IN_REVIEW | Migration before code, shared-store outage policy, privacy and rollback documented | SECURITY.md, DEPLOYMENT.md, ARCHITECTURE.md |
| TD-107 | 19 / P0 | Validate final PR head and review boundaries | TD-100–106 | IN_PROGRESS | Final-head CI successful; no automatic auth merge/production activation | PR #24 |

The session-restoration implementation from concurrent commit 3d7c0ea was preserved rather than overwritten or reimplemented.
The source implementation was validated locally on the synchronized PR snapshot,
not on an old conversation state. A local synchronization commit is bookkeeping
only and is not published as product history. The backup stash is retained.

## Previously implemented (do not repeat)
Main 30d30c5 includes manual task CRUD/history, atomic persistence, strict inputs,
owner isolation, bounded pagination, title/description search, sorting, server
summaries, UTC due-date handling, readiness, Supabase mode and optional independent
credentials/sessions. PR #24 already includes closed registration, unknown-user
password work, local logout safety and provider isolation. Those PR fixes are
not yet integrated into main.

## Blocked release tasks
| ID | Priority | Task | Blocker | Acceptance / next action |
| --- | --- | --- | --- | --- |
| TD-108 | P0 | Hosted database and identity cutover | Target/credentials and explicit deployment approval | Use dedicated isolated DB, complete Prisma history, two-user hosted flow; preserve Supabase |
| TD-109 | P1 | Wider abuse prevention | Trusted client IP/platform enforcement not validated | Shared request limits without trusting arbitrary forwarded headers |
| TD-110 | P1 | Verification and recovery | Provider/delivery/consent design | Single-use expiring tokens; no enumeration; no real emails sent implicitly |
| TD-111 | P1 | Retention and restoration | Operational design and review | Cleanup attempts/sessions safely; restore drill with disposable data |

## Next batch after review
1. IN_REVIEW: request IDs, structured metadata-only diagnostics and response-contract tests in stacked branch feat/api-request-diagnostics; see API_OBSERVABILITY.md (TD-200–204).
2. IN_REVIEW in the same diagnostics branch: extracted API client, bounded requests, typed correlation errors and cancellation of obsolete reads; see API_OBSERVABILITY.md (TD-205–209).
3. Write the cookie/session ADR before changing storage or transport.
4. IN_REVIEW: rendered responsive/keyboard audit, design tokens, dark theme and dashboard accessibility fixes (TD-300–305); real assistive technology and 200% zoom still unverified.
5. Add browser E2E to CI with a disposable database, without paid services.

Do not start email integration or AI until the foundation/privacy gates and the
separate integration phase are explicitly opened. Do not enable auto-merge on
this authentication/migration batch. Continue independent tasks when hosting is
blocked. Resume from PR #24, verify its current head, then follow this ledger.
