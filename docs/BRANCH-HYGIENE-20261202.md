# Branch hygiene — 2 December 2026

Audit baseline `616aed8a1228d3f6992b379d9c0604dc68f31560`: 25 branches, 23 merged PR heads (exact branch-tip match), 1 main, 1 pending banner branch. The uploaded local WebP is tracked in the banner branch. Previous failure was the legacy unit test hardcoding the old asset path; replace that expectation with the new local asset and keep size/header and browser regressions. No changes to GAS or database. Old banner retained for rollback and existing references.

Verified merged PR branches at audit:
- `audit/club-finance-and-signin` — `c18c731a90ff8a29d19737acdb1776b79f91c2c5` (PR #14)
- `audit/open-season-navigation` — `1161f3870b240089d49ddfa082b74c2542f37970` (PR #15)
- `feature/club-setup-first` — `8e2c9a29c52e58f31bf62a8c0ed96e9cc66a7e2b` (PR #23)
- `feature/compact-landing-final` — `5277a88a965074b29f2ce23c509cc0ec49c1ec3e` (PR #20)
- `feature/elegant-landing-live-ring` — `6416c98dc127467aa18e0cedf4a35d52d8d70cbf` (PR #17)
- `feature/internal-workspaces-lifecycle` — `477ced8bf027902a95cfbe65f9025d69b9c8aa14` (PR #21)
- `feature/landing-detail-polish` — `9159746d796fcd47586ee9fe87dff2a033fdc70f` (PR #19)
- `feature/metallic-branding` — `790f0d8de25e1b7f05c23297dd9c43d799a43088` (PR #16)
- `feature/portfolio-style-orbit` — `8b1a20f74cca3da1a96b0ff4dfc4a7012c1f11d4` (PR #18)
- `feature/unified-shell-owner-parity` — `e3bf2117cb2f6593da24439b21fbeb7d957333ba` (PR #22)
- `feature/v034-team-id-player-poster` — `0c5bb073e777217cd99004017cf8ead64cddbefb` (PR #1)
- `feature/v035-football-career` — `59055928989ef6d275de8886d73d144ebcbbcaf0` (PR #2)
- `feature/v036-cuan-hoki-demo` — `93043dc49e83ebd36c9ba2c93dacceb664a69647` (PR #3)
- `feature/v037-matchday-operations` — `6a1c411a77ce3916e0d4b06cbb0c2832c492f87d` (PR #4)
- `feature/v038-cms-workspace` — `9ae467c58546dbfdcd3edef7b49d8afc979dcb0f` (PR #5)
- `feature/v039-governance` — `e40edc7f2d17793c343619e4079cab6d9596dc98` (PR #6)
- `feature/v040-dynamic-cms` — `6c12e040b4bb7ebf732f4cbbfa0aaef1a61eca2a` (PR #7)
- `feature/v041-club-settings` — `e01c3b7771e3012adec323b9706ef06648fcde68` (PR #8)
- `feature/v042-client-matchday` — `d46055c123bc17259730a049105cac8c819dacb6` (PR #9)
- `feature/v042b-fixture-reserves` — `c913399d3d94ca9ad4e53d29ddd671c9a63feb36` (PR #10)
- `feature/v042c-unified-experience` — `c843214b2701b738083e35984db7f14f6cb0682e` (PR #11)
- `feature/v043a-agenda-configuration` — `17e2ffc5b92cae058f063cbb1fee9a94ed992008` (PR #12)
- `feature/v043b-navigation-sharing` — `b0b953d863976374ce90d6f6f03e8a3aff6c3e61` (PR #13)

Cleanup must verify exact remote heads and ancestry against current main, never delete main or branches with unmerged commits. Preserve Git history and PRs. If any branch has advanced, skip it and inspect again.
