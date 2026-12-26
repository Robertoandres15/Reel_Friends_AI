-- Report and block.
-- Run on the live database on 2026-12-26, after approval.
--
-- Everything here is an addition. No existing row or rule changes.
-- The tables and the block function are reachable only through our server.
-- Run this before the code that uses it goes live.

begin;

create table public.blocks (
  blocker_id uuid not null references public.users(id) on delete cascade,
  blocked_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index idx_blocks_blocked on public.blocks (blocked_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  -- A report outlives the account that sent it, but not the account it is about.
  reporter_id uuid references public.users(id) on delete set null,
  reported_id uuid not null references public.users(id) on delete cascade,
  kind text not null check (kind in ('person', 'comment', 'list')),
  -- The comment or list. Empty for a person.
  target_id uuid,
  reason text not null check (reason in ('harassment', 'hate', 'sexual', 'violence', 'spam', 'other')),
  -- What it said at the time, in case it is changed or deleted.
  content text check (char_length(content) <= 2000),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
create index idx_reports_open on public.reports (created_at desc) where handled_at is null;
create index idx_reports_reporter on public.reports (reporter_id, created_at desc);
create index idx_reports_reported on public.reports (reported_id);

-- Row security with no policies: the public key can't read or write these tables.
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
revoke all on public.blocks, public.reports from anon, authenticated;
grant all on public.blocks, public.reports to service_role;

-- Blocks someone, ends the friendship or request, and clears their notices to me, all together.
create function public.block_person(p_me uuid, p_other uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- The same lock as accept_invite, so an invite can't slip in between.
  perform pg_advisory_xact_lock(hashtextextended(
    'castd-friends:' || least(p_me, p_other) || ':' || greatest(p_me, p_other), 0));
  insert into public.blocks (blocker_id, blocked_id) values (p_me, p_other) on conflict do nothing;
  delete from public.friends f
  where (f.user_id = p_me and f.friend_id = p_other) or (f.user_id = p_other and f.friend_id = p_me);
  delete from public.notifications n where n.user_id = p_me and n.from_user_id = p_other;
end;
$$;
revoke all on function public.block_person(uuid, uuid) from public, anon, authenticated;
grant execute on function public.block_person(uuid, uuid) to service_role;

-- No friendship or request between two people while either blocks the other, whichever way it is made.
-- Runs as its owner, because the person asking can't read the blocks table.
create function public.refuse_blocked_friends()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.blocks b
    where (b.blocker_id = new.user_id and b.blocked_id = new.friend_id)
       or (b.blocker_id = new.friend_id and b.blocked_id = new.user_id)
  ) then
    raise exception 'Not allowed' using errcode = 'CB001';
  end if;
  return new;
end;
$$;
revoke all on function public.refuse_blocked_friends() from public, anon, authenticated;
create trigger refuse_blocked_friends before insert or update on public.friends
  for each row execute function public.refuse_blocked_friends();

commit;

-- To undo (friendships ended by a block stay ended):
--   drop trigger refuse_blocked_friends on public.friends;
--   drop function public.refuse_blocked_friends();
--   drop function public.block_person(uuid, uuid);
--   drop table public.reports;
--   drop table public.blocks;
