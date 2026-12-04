# Branch consolidation — 4 December 2026

## Decisions

Main before consolidation: a68f971034361042afd980c36f82cf2924dcdaa2. PR88 and its PR85 ancestor merged; exact candidate CI 47322094440 PASS. The three remaining divergent heads are preserved as explicit parents of this consolidation, without restoring obsolete source over current runtime.

| Branch | Preserved tip | Resolution |
| --- | --- | --- |
| design/p0-club-storage | 320dabb8f94f53909caaf8851d315624059b03aa | Keep offline reference modules, tests, sizing tool and architecture note. Retain newer GAS recovery test file from main, which contains the original three test cases. |
| feat/business-transaction-core | 244bf7b1813fe8e31bd99d6b127c209f10a769cd | Superseded by the integrated business runtime on main. Preserve exact old draft and adapter in Git ancestry rather than installing a second transaction engine. Do not replace newer business-core.js or tests. No automatic payment activation. |
| release/v1.9.33-club-photos | c5d243ace08fc3e1bbf620045ae94c7e3707283d | Photo visibility mutation, projection and integrity validation present on main; media.js blob identical. Retain current domain, integrity and media source; preserve release ancestry. |

All storage modules are Node-only offline proof, not loaded into GAS or app.html. Production storage and schema are unchanged. No provider, payment or migration flag changed. No deployment claimed. Run all standard CI checks before merge; validate active GAS/Pages compatibility and backup separately before live activation.

Do not delete any branch until its exact current head is confirmed to have ahead_by=0 relative to main. Preserve main and rollback commit a68f971034361042afd980c36f82cf2924dcdaa2. This record does not itself delete branches.
