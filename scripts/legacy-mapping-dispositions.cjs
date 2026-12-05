'use strict';
// A disposition is an engineering finding, not approval or proof of destination parity.
const reviewed={
 'regular:clubs.businessDraft':['OPEN','Owner-only read projection and dashboard display now available from reconciled private snapshot; editable Business Center parity remains open. No activated offer or financial approval.'],
 'regular:clubs.inviteCode':['ARCHIVE_ONLY','Retain privately in source archive; deliberately do not reactivate legacy invitation codes. Generate new invitations only through authorized RPC.'],
 'regular:clubs.privateSetup':['OPEN','Owner-only read projection preserves original privateSetup flag, without granting operational access. Pending setup editor parity remains open.'],
 'regular:days.archiveReason':['ARCHIVE_ONLY','Retain original reason in exact snapshot and history; target agenda row has archived_at but no reason column. Do not synthesize an audit event or actor.'],
 'regular:days.cancelReason':['ARCHIVE_ONLY','Retain original cancellation reason in exact snapshot and history; target agenda status already mapped.'],
 'regular:seasons.archiveReason':['ARCHIVE_ONLY','Retain original reason in exact snapshot and history; target season has archived_at but no reason column.'],
 'regular:seasons.cancelReason':['ARCHIVE_ONLY','Retain original cancellation reason in exact snapshot and history; target season cancelled_at mapped.'],
 'regular:seasons.entries.date':['ARCHIVE_ONLY','Preserve original enrollment date in raw archive; target season entry has no original enrollment date column. Do not substitute import time.'],
 'regular:seasons.leaguePlan.kind':['ARCHIVE_ONLY','Retain original legacy plan kind; target has plan_format and explicitly mapped plan fields. No invented normalized kind.'],
 'regular:seasons.leaguePlan.name':['ARCHIVE_ONLY','Retain original plan name in archive; do not overwrite season name or create a competition from draft metadata.'],
 'regular:seasons.squadLogos':['OPEN','All four season squad image uploads match source ETags. Permanent transaction now binds exact source season/slot and authorized club membership; real authenticated retrieval and display remain to verify.'],
 'regular:transform.invite_disabled':['TRANSFORMED','Admission mode CLOSED; no legacy invitation reactivation.'],
 'regular:transform.missing_jersey_colors':['TRANSFORMED','Use explicit neutral fallback colors where absent; preserve source absence and allow owner to edit.'],
 'regular:transform.roster_number_assigned':['TRANSFORMED','Assign stable sequential roster numbers within club; keep original jersey number separate.'],
 'regular:transform.entry_position_from_roster':['TRANSFORMED','Where historical entry has no position use the linked roster position; label as inferred, not original.'],
 'regular:transform.legacy_agenda_internal_match':['TRANSFORMED','Map legacy non-external agenda to INTERNAL_MATCH; original fields remain available in archive.'],
 'regular:module.cycles':['MAPPED','Integrated finance adapter reconciles dues cycles in the same transaction.'],
 'regular:module.dues':['MAPPED','Integrated finance adapter reconciles original invoice amounts and paid status without new payment events.'],
 'regular:module.cash':['MAPPED','Integrated finance adapter reconciles original cash records and totals without synthetic transactions.'],
 'regular:module.audit':['MAPPED','Exact ordered audit payloads archived privately; no replay into active mutation ledger.'],
 'regular:module.receipts':['MAPPED','Exact ordered receipt payloads archived privately; no replay into active mutation ledger.'],
 'demo:demo profile and owner entitlement':['OPEN','Entitlement-bound, isolated read-only demo projection and dashboard panel implemented; full demo mutation parity and authenticated imported-data UAT remain open.'],
 'demo:legacy invite code':['ARCHIVE_ONLY','Retain privately; demo invitation remains disabled.'],
 'demo:business draft':['OPEN','Read-only demo payment choice from exact source snapshot implemented; source offers empty, unexpected nonempty offers rejected. Editable demo business parity remains open.'],
 'demo:finance cycle/dues/cash':['MAPPED','Integrated finance adapter reconciles demo totals in isolated namespace.'],
 'demo:audit/receipts':['MAPPED','Original ordered payloads archived in isolated demo namespace.'],
 'demo:media':['OPEN','Demo source has zero active images and one profile tombstone; no fake image generated. Regular media bindings and separate Drive brand assets still require verification before cutover.'],
 'demo:source competition kind and format':['TRANSFORMED','Preserve arbitrary existing fixtures with CUSTOM representation; original kind remains in exact snapshot. Do not regenerate historical league schedule.'],
 'demo:historical event timestamps and clean sheets':['TRANSFORMED','Source events only contain minute; occurred_at is an estimate from fixture start plus minute. Clean-sheet history not asserted where missing; preserve source absence.'],
 'demo:scheduled fixture played/motm metadata':['TRANSFORMED','Scheduled fixtures must have no asserted played or MOTM values before import; reject nonempty source metadata instead of silently dropping it.']
};
function dispositions(keys){
 if(!Array.isArray(keys)||new Set(keys).size!==keys.length||keys.some(k=>typeof k!=='string'))throw Error('INVALID_REVIEW_KEYS');
 return keys.map(key=>{const entry=Object.hasOwn(reviewed,key)?reviewed[key]:null;return {key,status:entry?.[0]??'OPEN',finding:entry?.[1]??'Unrecognized source field or module; inspect and reconcile before import.'}});
}
module.exports={dispositions};
