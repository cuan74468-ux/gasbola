# GASBOLA — Storage architecture decision draft (GB-001/005)

Status: OFFLINE prototype, NOT approved for deployment or data migration. Baseline main 901fc3b3f9b98444f96bdff9d15b693bb8314338. PR73 (169/169 PASS at 7627167) remains independent.

## Evidence
The current 20 x 30,000 character snapshot and one global revision impose a hard 600,000-character limit. Current read-only regular REV42: 21,274 characters; demo REV5: 50,919. Partition/reassemble returned byte-for-byte identical serialized JSON for both, with old integrity validation PASS. No real data committed. A synthetic club used 25 roster entries, 20 agendas, 500 attendance entries, 20 four-team competitions, 120 finished fixtures, 360 goals, 1,046 audit records; no dues/cash, external matches or media. Receipt cap modeled as latest 300 globally. Each club constructed in isolation using exact domain functions, then combined offline; production admission caps are not bypassed on server.

| Clubs | Current snapshot chars | Largest club shard chars | Shared shard chars |
|---:|---:|---:|---:|
| 1 | 589259 | 612053 | 48996 |
| 3 | 1692997 | 613800 | 49354 |
| 10 | 5556081 | 614325 | 50607 |
| 20 | 11074771 | 614911 | 52407 |
| 100 | 55224292 | 616521 | 66811 |

All five reconstructions matched original serialized JSON. Character counts, not byte size or load tests. Record wrappers increase storage overhead. This is a stress scenario, not a growth forecast. Source: tools/simulate-storage-capacity.cjs. The largest club shard itself can exceed 600k, so one fixed snapshot per club is insufficient.

## Alternatives
- Global snapshot + retention: immediate capacity warning and auth retention useful, but never sufficient as a growth architecture; no dropping historical match data.
- Per-club logical storage + paged collections: recommended prototype while retaining Sheets/GAS; separate club-scoped state and shared directory, auth, cross-club sparring and receipt index. Future storage must support per-fixture/season partitions and cold audit history; whole collection chunking alone is not sufficient for efficient queries.
- One independent deployment per client: stronger resource isolation if separate projects/accounts and deployment discipline, but provisioning, auth, upgrades, backups and cross-club features become expensive to operate; no assumption that quota is unlimited or cost permanently zero.
- Relational database: consider when measured transaction volume, concurrency, growth or operational overhead requires it. No migration on popularity or speculative free-tier claims.

## Prototype boundaries
pilot/storage-prototype.cjs splits club records, clubs and scoped audit; shared profiles/receipts/sparring and optional CMS content stay global. Unknown schema or orphan club scope fails closed; original collection order retained. This is a storage transformation, NOT an authorized API projection.
pilot/storage-pages.cjs splits serialized collection payload into Unicode-safe bounded 24,000-character pages by default, with SHA-256 and count checks. Checksums detect corruption relative to trusted manifest, not malicious manifest replacement. No actual Sheets adapter, no cross-club write isolation, no auth grant, no trusted manifest signing, no atomic write generation, no data deletion.

## Implementation gates
1. Inventory exact active and archived schema, media, CMS asset references, accounts, receipts, cross-club sparring and existing backup. Verify permissions. Preserve legacy read path; prototype is not installed in Pilot.gs.
2. Design record/page identifiers independent of row order: tenant + collection + stable record/range + generation. Global directory/identity indexes separate from private scoped views. Use a shared revision only for operations affecting shared data; club-scoped revisions for isolated writes. Determine receipt retention and duplicate/replay policy; no automatic unsafe money retries.
3. Build isolated shadow storage with bounded page counts, checksum manifest, atomic generation publication and safe read of last complete generation. Define consistent multi-club transaction and global index update; GAS ScriptLock still global until a verified alternative exists. Measure actual Sheets/GAS request cost, lock hold time, quotas and recovery under failure; no claims of runtime capacity for 100 clubs.
4. Test copy of current regular/demo states, exact history, ID/ledger/standings parity, partial write failure, repeated migration, concurrent updates, stale manifest, cross-club access, backup and restore. Include historical external scores, logo/media/CMS and archived players. Use fresh private backup and approval; no destructive rollback after new incompatible writes.
5. Only after independent review and explicit approval: freeze writes for controlled migration if necessary, verify candidate read path and compare old/new outputs, keep rollback-safe generation; enable selected pilot clubs first, monitor. Release v1.9.x version bump and backend/frontend compatibility gates. Do not merge this offline prototype as proof of production readiness.

## Current next actions
PR73 remains separate validated foundation candidate. Finish official match workflow and usability in its own candidate. Continue migration adapter only in an isolated environment; preserve existing database and history.

## Generation publication reference protocol (4 Dec 2026)
Added storage-generation.cjs and isolated memory fault tests. A generation is staged immutably, checksum-validated after readback, then the trusted pointer is published with compare-and-swap. A failed write leaves the prior committed generation readable; stale writer, conflicting generation, namespace mismatch and corruption fail closed. Exact retry after publication is idempotent. This is an interface-level proof, not a GAS/Sheets CAS implementation; the adapter must enforce atomicity, auth, bounds, durable pointer and locking, and test real recovery separately. No automated rollback to stale data after corruption. No live data or schema change.

## Existing GAS adapter recovery and authorization fixture
Added tests/gas-runtime-recovery.test.cjs. Executes exact bundled GAS source in Node VM using synthetic in-memory Sheets/session rows, real role/domain/namespace checks and simulated batch failure. Tests recovery across chunk boundaries, stale/invalid session, forged actor, demo routing and roster allowlist. Does not call Google services or prove deployed OAuth/Sheets atomicity. No real records included.

## Consolidation note — 4 December 2026
Historical offline prototype retained for reproducibility only. Current main includes additional private document, media, business, AI job and credit fields not supported by this old prototype; it intentionally fails closed on unknown schema. Do not run it against production snapshots or deploy it as a migration. Current GAS runtime recovery tests in main supersede the three earlier tests on this design branch. The actual storage migration remains a separate future gate.
