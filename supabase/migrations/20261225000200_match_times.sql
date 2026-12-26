-- Match votes, suggested times and new notification types (Phase 2).
-- Run on the live database on 2026-12-25, with approval.
--
-- Everything here is an addition. The app now in the App Store keeps working.
-- New tables and the function are reachable only through our server.

begin;

-- Times friends suggest once everyone in a match has said yes.
create table public.watch_times (
  id uuid primary key default gen_random_uuid(),
  watch_party_id uuid not null references public.watch_parties(id) on delete cascade,
  starts_at timestamptz not null,
  suggested_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (watch_party_id, starts_at)
);

-- "4 of 5 picked this time".
create table public.watch_time_votes (
  watch_time_id uuid not null references public.watch_times(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (watch_time_id, user_id)
);

-- Row security with no policies: the public key can't read or write either table.
alter table public.watch_times enable row level security;
alter table public.watch_time_votes enable row level security;
revoke all on public.watch_times, public.watch_time_votes from anon, authenticated;
grant all on public.watch_times, public.watch_time_votes to service_role;

-- The table rejects any type not listed here.
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'friend_request_received', 'friend_request_accepted', 'recommendation_added_to_wishlist',
  'mutual_match', 'list_comment', 'list_like', 'list_shared',
  'everyone_in', 'time_suggested', 'night_planned'));

-- Records one answer to a match. Two friends answering at the same moment must end up
-- in one group, so finding or creating the group and saving the answer happen under a lock.
-- lib/matches/rules.ts (pickParty) chooses the group to show in the same way.
create function public.answer_match(
  p_me uuid,
  p_people uuid[],
  p_tmdb_id integer,
  p_media_type text,
  p_title text,
  p_poster_path text,
  p_item_id uuid,
  p_answer text
) returns table (party_id uuid, created boolean)
language plpgsql
set search_path = ''
as $$
declare
  v_party uuid;
  v_created boolean := false;
begin
  if p_answer not in ('pending', 'accepted', 'declined') then
    raise exception 'Unknown answer %', p_answer;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('castd-match:' || p_media_type || ':' || p_tmdb_id, 0));

  select p.id into v_party
  from public.watch_parties p
  left join public.watch_party_participants mine on mine.watch_party_id = p.id and mine.user_id = p_me
  where p.tmdb_id = p_tmdb_id
    and p.media_type = p_media_type
    and p.status <> 'completed'
    and case
      -- An ended group reopens only if nobody new has saved the title since.
      when p.status = 'cancelled' then mine.id is not null and not exists (
        select 1 from unnest(p_people) as person
        where not exists (
          select 1 from public.watch_party_participants q where q.watch_party_id = p.id and q.user_id = person))
      when mine.id is not null then true
      -- Someone who saved the title later joins the group their friend is in.
      else exists (
        select 1 from public.watch_party_participants q
        where q.watch_party_id = p.id and q.user_id = any (p_people) and q.status <> 'declined')
    end
  order by (p.status = 'cancelled'), (mine.id is null), p.created_at desc
  limit 1;

  if v_party is null then
    insert into public.watch_parties (creator_id, item_id, tmdb_id, media_type, title, poster_path, status)
    values (p_me, p_item_id, p_tmdb_id, p_media_type, p_title, p_poster_path, 'pending')
    returning id into v_party;
    v_created := true;
    insert into public.watch_party_participants (watch_party_id, user_id, status)
    select v_party, person, 'pending' from (select distinct unnest(p_people) as person) as people
    where person <> p_me;
  end if;

  insert into public.watch_party_participants (watch_party_id, user_id, status)
  values (v_party, p_me, p_answer)
  on conflict (watch_party_id, user_id) do update set status = excluded.status;

  if p_answer <> 'accepted' then
    delete from public.watch_time_votes v using public.watch_times t
    where v.watch_time_id = t.id and t.watch_party_id = v_party and v.user_id = p_me;
  end if;

  return query select v_party, v_created;
end;
$$;

revoke all on function public.answer_match(uuid, uuid[], integer, text, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.answer_match(uuid, uuid[], integer, text, text, text, uuid, text) to service_role;

commit;

-- To undo:
--   drop function public.answer_match(uuid, uuid[], integer, text, text, text, uuid, text);
--   drop table public.watch_time_votes, public.watch_times;
--   (The three new notification types can stay; nothing else depends on them.)
