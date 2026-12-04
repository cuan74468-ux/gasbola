create index formation_drafts_agenda_idx on public.formation_drafts(club_id,agenda_id);
create index match_events_assist_idx on public.match_events(club_id,competition_id,fixture_id,assist_participant_id);
