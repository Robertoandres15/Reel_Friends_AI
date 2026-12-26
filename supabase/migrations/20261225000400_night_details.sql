-- A night at home: where, on what, and who brings what (Phase 6).
-- Run on the live database on 2026-12-25, after approval.
--
-- Everything here is an addition: four empty columns. The app now in the App Store keeps working.
-- The time itself uses watch_parties.scheduled_date, which exists already and is empty.
-- Episodes use the episode_progress table, which exists already.

begin;

alter table public.watch_parties
  -- Whose place it is, so it can read "Your place" for them and "Priya's place" for everyone else.
  -- auth.users, like the other people columns here.
  add column host_id uuid references auth.users(id) on delete set null,
  -- Anywhere else, in their own words.
  add column place text check (char_length(place) between 1 and 60),
  add column provider_name text check (char_length(provider_name) between 1 and 60);

-- "Bringing dumplings"
alter table public.watch_party_participants
  add column note text check (char_length(note) between 1 and 60);

commit;

-- To undo:
--   alter table public.watch_parties drop column host_id, drop column place, drop column provider_name;
--   alter table public.watch_party_participants drop column note;
