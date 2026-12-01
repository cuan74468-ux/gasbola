# V023 — User lifecycle and approval contract
## Entry and identity
Public landing -> Google login/registration -> account active, no club required. User can edit sports profile. Creating a club and joining a club are independent. All pilot users may request one owned club (10 non-rejected clubs platform-wide, 150 accounts). No fees in pilot.
## Approval matrix
- New club: applicant is pending OWNER; platform admin approves or rejects. Pending club hidden from directory and private workspace inaccessible. Approval activates club and its owner membership together.
- Existing club: authenticated player searches directory, or opens auth.html?join=CODE and confirms join. Owner or approved MATCH_ADMIN reviews. No membership privileges before approval.
- Owner invites via Tim > Ringkasan / Anggota > Undang anggota; WhatsApp link + backup code. Invite is not automatic approval.
- Owner requests TREASURER/MATCH_ADMIN/MEMBER role changes; platform admin approves. Role review target explicitly separated from request id in candidate v1.8.1, legacy frontend sends same target UUID as idempotency key so deployed v1.1.1 can handle it.
- Season: owner/match admin creates; approved members enroll themselves while open and capacity allows. No per-player review.
- Agenda: owner/match admin creates; players RSVP themselves. Candidate supports caps and committed draw locking.
- Competition: owner/match admin commits draw and records events/actual participants/MOTM; finalized results drive statistics. Candidate adds formats, shared timer and correction.
- Open Mabar (candidate): owner/match admin opens guest slots, approves guest applications; guest has no club membership or finance access.
- Sparring (candidate): owner proposes/accepts interclub challenge; no automatic fixture or payment.
- Finance: owner/treasurer creates dues and records actual receipt/expense. No automatic real payment; member views dues and club cash. Candidate adds audited reversals.
## User guidance
Pending states explicitly identify who approves and where to refresh. No repeated create button when already owning/pending club. Directory searchable. Platform review placed near top for admin. All existing account and club records preserved. Real club approval is an owner action, not a database edit. Candidate backend v1.8.1 is not deployed. Verify actual user journeys before production.
