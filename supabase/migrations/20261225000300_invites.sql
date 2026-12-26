-- Invite links (Phase 5).
-- Run on the live database on 2026-12-25, after approval.
--
-- Everything here is an addition. The app now in the App Store keeps working.
-- The table and function are reachable only through our server.

begin;

-- One row per invite link. The first person to accept becomes a friend at once.
-- Anyone who opens the link after that sends a normal friend request instead,
-- so a link that gets passed around can't add strangers.
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9]{10}$'),
  sender_id uuid not null references public.users(id) on delete cascade,
  -- accepted_at marks a link as used, even if the person later deletes their account.
  accepted_by uuid references public.users(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_invites_sender on public.invites (sender_id, created_at desc);

-- Row security with no policies: the public key can't read or write this table.
alter table public.invites enable row level security;
revoke all on public.invites from anon, authenticated;
grant all on public.invites to service_role;

-- Accepts a link for one person. Using up the link and making the friendship happen
-- together, under a lock, so two people can't both use the same link.
-- outcome: friends, already, requested, own or unknown.
-- changed: false when nothing new happened, so the sender isn't notified twice.
create function public.accept_invite(p_me uuid, p_code text)
returns table (sender uuid, outcome text, changed boolean)
language plpgsql
set search_path = ''
as $$
declare
  v_invite public.invites;
  v_link public.friends;
  v_open boolean;
begin
  select * into v_invite from public.invites i where i.code = p_code for update;
  if v_invite.id is null then
    return query select null::uuid, 'unknown', false;
    return;
  end if;
  if v_invite.sender_id = p_me then
    return query select p_me, 'own', false;
    return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    'castd-friends:' || least(p_me, v_invite.sender_id) || ':' || greatest(p_me, v_invite.sender_id), 0));
  select * into v_link from public.friends f
  where (f.user_id = p_me and f.friend_id = v_invite.sender_id)
     or (f.user_id = v_invite.sender_id and f.friend_id = p_me)
  order by (f.status = 'blocked') desc, (f.status = 'accepted') desc
  limit 1;

  if v_link.status = 'blocked' then
    return query select null::uuid, 'unknown', false;
    return;
  end if;
  if v_link.status = 'accepted' then
    return query select v_invite.sender_id, 'already', false;
    return;
  end if;

  v_open := v_invite.accepted_at is null and v_invite.created_at > now() - interval '30 days';
  -- The sender already asked this person, so a used or old link still counts.
  if v_open or v_link.user_id = v_invite.sender_id then
    if v_link.id is null then
      insert into public.friends (user_id, friend_id, status) values (v_invite.sender_id, p_me, 'accepted');
    else
      update public.friends f set status = 'accepted', updated_at = now() where f.id = v_link.id;
    end if;
    if v_open then
      update public.invites i set accepted_by = p_me, accepted_at = now() where i.id = v_invite.id;
    end if;
    return query select v_invite.sender_id, 'friends', true;
    return;
  end if;

  if v_link.id is null then
    insert into public.friends (user_id, friend_id, status) values (p_me, v_invite.sender_id, 'pending');
  end if;
  return query select v_invite.sender_id, 'requested', v_link.id is null;
end;
$$;

revoke all on function public.accept_invite(uuid, text) from public, anon, authenticated;
grant execute on function public.accept_invite(uuid, text) to service_role;

commit;

-- To undo (friendships already made stay):
--   drop function public.accept_invite(uuid, text);
--   drop table public.invites;
