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

## Checkpoint 7 Desember 2026

Baseline 839bd0edef4a9dbd76c203d0f99eeacb2f13e14e; 73 branch, 0 PR terbuka. 45 ancestry langsung, 27 head PR merged tetapi original SHA belum menjadi ancestor main. Daftar ini merupakan bukti audit, bukan izin penghapusan tanpa recheck. Deployment belum terverifikasi, branch protection API 403, DELETE ref tidak tersedia. Tidak ada branch dihapus pada sesi ini. Jangan membuat workflow sementara untuk cleanup atau merge ulang source lama.

| Branch | SHA saat audit | Keputusan |
| --- | --- | --- |
| `audit/f01-command-inventory` | `0b16b1714a4a7783956e88e8f898b174bc9c0d0e` | PR #108 merged; merge SHA `991b0e1641b493e5cc8a9a1942190fe96bc006cf` ancestor main; tahan (ahead_by > 0) |
| `audit/sporting-member-guard-v2` | `425f6ca011a10a985c8d89829b16c46bec9b36ed` | PR #107 merged; merge SHA `c5c927cd757c19cfa50e65d5cb4cfab8f6f5acc3` ancestor main; tahan (ahead_by > 0) |
| `design/p0-club-storage` | `53f565b11c91bc5dffb0434cf92c86755165d0e1` | Ancestry langsung; kandidat cleanup setelah recheck |
| `docs/audit-total-20261205` | `54b4e858b30c6a610a7816c4c1a4bc2e72031692` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/beta-direct-match-card` | `12cd6b91ed2b96a33f57fb05c3cb00a1075b1999` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/business-transaction-core` | `244bf7b1813fe8e31bd99d6b127c209f10a769cd` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/business-workspace-foundation` | `99ca3d5cee8f3349c7f9df8ff2c915c286b98510` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/canonical-club-defaults` | `e712874958aedab37fc7621e6dc49ac5476a0a8c` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/canonical-club-invitation` | `a7b08c24e1579646f5e8a8e224ab667aefccc75d` | PR #126 merged; merge SHA `c1e132092a027d111369d5937a50e31c30b87992` ancestor main; tahan (ahead_by > 0) |
| `feat/canonical-club-onboarding` | `4c8447b6484d1bc0ec5594a5921d5f96bd56b68a` | PR #120 merged; merge SHA `d44dd73b3cd6bf6a638be0441051efd9f0cc2874` ancestor main; tahan (ahead_by > 0) |
| `feat/canonical-finance-journal` | `10e53630f215e715591786ce49ed9d6f6ff49166` | PR #127 merged; merge SHA `3c070ab0c9e0c9e059a0d3cdd09d29ff3610808d` ancestor main; tahan (ahead_by > 0) |
| `feat/canonical-open-mabar` | `e89555fbe65e5592f24281ae9130d3c4135dea9f` | PR #129 merged; merge SHA `4fe88976b0178fa9a0a70f86ead283d37200c6e8` ancestor main; tahan (ahead_by > 0) |
| `feat/canonical-player-bio` | `9bba20198a86bc32531c8d12a8aa717dc29a7c48` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/club-caption-composer` | `466bf9afeb24cc37f72a57ae57b7df17c37f9420` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/club-pride-dashboard` | `cd9410943904463f24f55410d7cba2a40cc6cf9c` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/club-profile-photo-consent` | `9465b7db54171a8ccd8f742663db00d16e3c8a79` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/integration-infrastructure` | `edbc58e925c87e099d6a71a1205ae9d2812e5b2e` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/manual-creative-workflow` | `0ce8557b031630d67001b0f76bfc17be081c0bdf` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/official-event-correction` | `b046aa6858cea9bdd2feaf264171248339c4f886` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/p0-persistent-club-roster` | `76aece9e8d9b2a7fe3efe5005f5d5688606aff16` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/platform-integration-control` | `97d84649548746adfb4b095b41eadce62c1f503c` | PR #130 merged; merge SHA `ec8e63a246cb45391d75cea8d24bbfc6216554be` ancestor main; tahan (ahead_by > 0) |
| `feat/product-masterplan-workflow-contract` | `d484d594ef1cf7a99b1b7864fedceb6fdfb01cf7` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/publication-caption-system` | `ab34830d07ca62081dd92edc06e66fdc25624120` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/revenue-catalog-pilot` | `461e3c5e6bbff26582f387f41c1fe869abac54f1` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/sponsorship-manual-workspace` | `38963148824ab6d0b9cc3d76f3bcd70655312814` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/studio-multi-penyedia` | `7e188847d9905a50d647abc1d7e94d7536500256` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/ui-kit-precision` | `3866431a8c907b543de2963ed316d56cdcaca53a` | Ancestry langsung; kandidat cleanup setelah recheck |
| `feat/visual-motion-system` | `ccb1b641ba81def3ace5df6590557719239a7638` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/account-workspace-parity` | `f6eff843760adab1370ae9049f7f521852e0d2cb` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/archive-applied-f01-journal` | `af2a428a089b01eea3f569778733410db9c1176c` | PR #117 merged; merge SHA `e5479b63e8e3c467232da55ac68712205e34c353` ancestor main; tahan (ahead_by > 0) |
| `fix/attendance-checklist` | `579a9806838d1910eba0353422ff9d3a29b39937` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/beta-roster-clock` | `6ec75f7c0d7156149e6eaae1da817f6f8c453d46` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/canonical-release-entry` | `a858c402f22ff4f3fa212aaab2f6365620d4a3b1` | PR #113 merged; merge SHA `f05096ce7936ce49f78214ae5cf9f206041a4b30` ancestor main; tahan (ahead_by > 0) |
| `fix/club-cover-avatar` | `ee7d9ac19845e8dbcf8cb3e857842f6870528a0f` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/club-hub-reference` | `d1f3f230845c83d07015c1a8270c659cb7f6ceb0` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/club-profile-simplify` | `b133f468840052b604fbf801110d4fecaf97d252` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/dashboard-professional-copy` | `77b5b0b796f6915439c0d38241f2e0d6239fce94` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/dashboard-reference` | `21a5186cd4f8e4d5ea6696c2a7acd18739feff98` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/f01-atomic-internal-game` | `3524978d5e10bf41df4d8eb9efb8ec9ad26a4e3a` | PR #109 merged; merge SHA `fff0982c9852a10e158fd78826a22c8cc198deba` ancestor main; tahan (ahead_by > 0) |
| `fix/f01-full-sporting-recovery` | `6e9d7b89d410d8b3c2d65f4b4e13d65422639aba` | PR #112 merged; merge SHA `84adf4d0b0a7d922664748ea6b2eb2b570009586` ancestor main; tahan (ahead_by > 0) |
| `fix/f01-matchday-pilot-gate` | `323833ce6ce33101640061353d0d4707d529db64` | PR #110 merged; merge SHA `8a53ffc8fefe4245283d26d72ee96d432ac70d6e` ancestor main; tahan (ahead_by > 0) |
| `fix/f01-server-recovery` | `6c67b44c9ede591e72afeede7267340094bda28a` | PR #111 merged; merge SHA `5c21b8a2fb739a76fc622f3e1771ec6425ae13bb` ancestor main; tahan (ahead_by > 0) |
| `fix/go-live-direct-write-guard` | `440478b395f0584ef4f2ecc3439034c5911e1cbe` | PR #124 merged; merge SHA `32b7b5627ee6338a3c2a372c18b07ae6d7217437` ancestor main; tahan (ahead_by > 0) |
| `fix/go-live-workspace-readiness` | `e074f8d3c9414d903d3d1a86417cec0978d0a384` | PR #122 merged; merge SHA `312443a32742f78ab12ad777421728e192bc6314` ancestor main; tahan (ahead_by > 0) |
| `fix/journal-session-fencing` | `817c63d67e29236b1cd49d1985bee2e14b130a75` | PR #115 merged; merge SHA `cb4bb6c708a522c10a2cd2022e4cde6450d3a9e8` ancestor main; tahan (ahead_by > 0) |
| `fix/matchday-publication-reference` | `b2b6bd9c56df3fa4b510db26b2e901c6f09eaf15` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/matchday-reference-step1` | `367789d455fc4e3bf563ab5b8ac71e1419dbc4cd` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/official-match-entry` | `6aa0a289ad359dde8b3670cfde6c0ed8470ef269` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/p0-durable-transaction-recovery` | `4b37d04a427750ab5babab219da9f7ab63833a8b` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/p0-extension-parity` | `4b8cb5e92ec39c2962c3b2f7d0c35e3a047907ce` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/p0-migration-contract` | `aea41cfbeea8ccf795decd1f8ddf0021eae07248` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/p0-session-retention` | `9e8020a16c92c1671e82b73a59afc336d30d13ce` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/p0-shared-ui-empty-state-parity` | `b393424f47454ebbbd7b0ef32dfeea388a5e2547` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/reconcile-f02-migration-history` | `a4a569d0bbc1b059da01fedbe665e35b279015f5` | PR #114 merged; merge SHA `3d869732ec234a22833340baba97baa21b8cd551` ancestor main; tahan (ahead_by > 0) |
| `fix/revenue-workflow-output` | `ade618e7595979ef9bf606ed458a6e1bfbc563c8` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/squad-photo-first` | `3e706a2893ee0d493aa42e7b7862ef13495e9aac` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/uat-regression-20261205` | `927e958c2657a08fc9d474559053141d6fee8909` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/ui-composition-match-cards` | `6cae5ebe7b3f966b8845679580c11bb30d3350f0` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/unified-club-home` | `427fb2f6b5279b688f905c752b89277ed42c73c6` | Ancestry langsung; kandidat cleanup setelah recheck |
| `fix/user-facing-workspace-status` | `6a6de11e26fa76bc6c253dc1cb6b6d151ccbf36f` | PR #119 merged; merge SHA `893cd309c0ca0a181b3232ccea8c543e1b9c7754` ancestor main; tahan (ahead_by > 0) |
| `main` | `839bd0edef4a9dbd76c203d0f99eeacb2f13e14e` | Pertahankan main |
| `migration/supabase-foundation` | `80702bceea63732a7806e7a8d69d682985c9d3d1` | Ancestry langsung; pertahankan karena workflow aktif |
| `release/canonical-club-onboarding` | `06d475874ccf024bf26d3d39c1ebb6ce5e140bab` | PR #121 merged; merge SHA `6ba53eb80ed84ed2a9ba650a4f7fd39855e17927` ancestor main; tahan (ahead_by > 0) |
| `release/canonical-finance-activation` | `d4726de19ddd50dc29fedaddce98b60e121df062` | PR #128 merged; merge SHA `6493d3c66155196e7101d5a81031f832e44e0d84` ancestor main; tahan (ahead_by > 0) |
| `release/canonical-open-mabar-activation` | `f862054e6dd90a4768365cfd07d3685346c9529b` | PR #131 merged; merge SHA `c274085bb74e1398c961f85f68c8a322532e2e67` ancestor main; tahan (ahead_by > 0) |
| `release/club-defaults-activation` | `9379a3d6839134945725490e8caeae59de4e5298` | PR #135 merged; merge SHA `4718ca508cdbaae6f71cfacafe45f49d8f321345` ancestor main; tahan (ahead_by > 0) |
| `release/integration-control-activation` | `b52c9b1c68b1190c6523c04261427432b3d172f9` | PR #133 merged; merge SHA `3090c8f38ca12a7998cc00835bb986e9e7a4b71b` ancestor main; tahan (ahead_by > 0) |
| `release/player-bio-activation` | `df10a6c65d6f5e8f446c8fa5445ca17d550c9668` | Ancestry langsung; kandidat cleanup setelah recheck |
| `release/record-demo-guard` | `35b95caa13590e328692b6b4351cc0ff9017f9da` | PR #123 merged; merge SHA `a22d561269ec040b1825e611d6601245a7fd5681` ancestor main; tahan (ahead_by > 0) |
| `release/record-direct-write-guard` | `a9bb8cd570ca823c17b39bf248c2d6ae48a883e6` | PR #125 merged; merge SHA `fef5a8c46002e1eccbfd91541408b3f92450ddb1` ancestor main; tahan (ahead_by > 0) |
| `release/supabase-matchday-uat` | `e2aa9bbe2c74061c05fefedd51c6ef29d8f0801e` | PR #118 merged; merge SHA `ec7a000219710e95346222036b672fcaa7ba81c7` ancestor main; tahan (ahead_by > 0) |
| `release/v1.9.33-club-photos` | `c5d243ace08fc3e1bbf620045ae94c7e3707283d` | Ancestry langsung; kandidat cleanup setelah recheck |
| `test/journal-full-route-coverage` | `424347819f13b19142de4449bf1dd4946f2b0605` | PR #116 merged; merge SHA `47a9b827cf8ca227aadbbccdec0c02e9d764c86f` ancestor main; tahan (ahead_by > 0) |

## Rekonsiliasi ancestry lanjutan — 7 Desember 2026

- `317e7cb750956e1db256a97b81edc0933440b953`: main sebelumnya sebagai first parent, 27 head PR merged sebagai parent tambahan. Tree identik; 27/27 compare ulang ahead_by=0 dan merge-base=head. 45 head lain tetap ancestor via first parent. Semua 72 head non-main pada tabel checkpoint sebelumnya kini kandidat berdasarkan ancestry; alasan tahan karena ahead_by>0 sudah tidak berlaku.
- `820bbd0b65f112eb6ae1250b5e322b52ab4a17a5`: workflow visual existing sekarang menargetkan main, bukan branch migrasi. Verifikasi CI dan dependensi deployment sebelum menghapus branch migrasi maupun branch lain.
- Tidak ada penghapusan. Pertahankan main; validasi ulang tabel SHA historis dan seluruh gate sebelum cleanup resmi. Jangan menyamakan kandidat ancestry dengan izin penghapusan final. Tidak ada perubahan source aplikasi atau database.
