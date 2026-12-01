# V024 — Release integrity and controlled activation
Audit 2026-12-01: live data revision 1, three accounts, one pending club and one pending owner; no operational matches/cash yet. A private complete spreadsheet copy was created and checked (34 tabs, rev 1). No IDs, account emails, invite codes or backup URL in public repository.
## Candidate v1.9.0
- Preserve the live v1.1.1 snapshot and additive missing guest/sparring arrays. No data deletion or automatic club approval.
- Integrity validator rejects inconsistent references, duplicate memberships/receipts/dues, owner state mismatch, invalid roster references and negative cash before atomic commit.
- Owner-only editor function auditPilotRelease reads existing state and accounts and logs counts/error categories, not personal data. It is a read-only preflight, not a repair function.
- Role review uses a fresh idempotency UUID on new server and legacy target UUID on old server. Server checks approved club and owner of originating request.
## Release procedure
1. CI must pass at immutable commit. Recheck private backup and current rev; if writes occurred, take new checkpoint or keep separate verified current copy. A Drive file copy is not an atomic point-in-time database transaction during concurrent writes.
2. In existing Apps Script editor replace only Code.gs with pinned bundle. Do not change OAuth settings, DB ID, secrets, or flags. Save; run auditPilotRelease from editor. Require PASS and matching current counts. Do not run setupPilot again.
3. Edit existing deployment, new version v1.9.0; do not create a new endpoint. Verify GET version/flags. Real UAT: platform approval, club owner invite, member approval, role review, two accounts RSVP, draw, actual results and finance. Keep test actions explicitly consented; no seed records.
4. If failure before any new mutations, restore previous deployment. If writes have occurred, stop mutations and evaluate compatibility before rollback. Do not blindly replace live DB from backup. Backup copy does not back up script properties/secrets or deployment versions. Restore rehearsal on isolated copy not yet done.
## Remaining risks
Pilot capacity and global lock/revision, historical data retention, real media API test, multi-account UAT, full MABOLIN parity not demonstrated. No production or paid launch claim.
