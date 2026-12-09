# Manual season fixtures candidate
Existing season plan and recovery journal; default OFF. Day matches use slot numbers only; no fake players or scores. Apply after isolated CI. Rollback refuses persisted manual schedules. This slice supports season plans, not standalone agenda plans. Enable originalManualSeasonFixturesCandidate only after verified installation. Real account UAT required.

Also supports standalone agenda plans using optional matches in existing team_preparation. Same feature gate, same journal, no new storage table. Aggregate agenda edits require explicit reset; no silent loss. Rollback refuses either manual season or agenda records.
