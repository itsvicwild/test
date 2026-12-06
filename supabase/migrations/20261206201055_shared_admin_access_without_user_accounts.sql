-- Shared administrator access, without individual Auth accounts.
-- The initial passphrase is stored only as a SHA-256 digest in the private schema.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table private.admin_config (
  id smallint primary key default 1 check (id = 1),
  passphrase_sha256 text not null,
  is_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into private.admin_config (id, passphrase_sha256, is_enabled)
values (1, '8d271d2f5b75d3495f233008ed99e722534417eb4963a679420f09602da2e2fb', true);

create table private.admin_sessions (
  session_hash text primary key check (session_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now()
);
create index admin_sessions_expiry_idx on private.admin_sessions (expires_at);

create table private.admin_login_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  attempted_at timestamptz not null default now(),
  succeeded boolean not null default false
);
create index admin_login_attempts_ip_time_idx
  on private.admin_login_attempts (ip_hash, attempted_at desc);

revoke all on private.admin_config, private.admin_sessions, private.admin_login_attempts
  from public, anon, authenticated;
grant all on private.admin_config, private.admin_sessions, private.admin_login_attempts
  to service_role;

alter table private.admin_config enable row level security;
alter table private.admin_sessions enable row level security;
alter table private.admin_login_attempts enable row level security;

create or replace function public.admin_create_session(
  p_passphrase_hash text,
  p_session_hash text,
  p_ip_hash text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expected_hash text;
  v_failed_attempts integer;
begin
  if p_passphrase_hash !~ '^[0-9a-f]{64}$'
     or p_session_hash !~ '^[0-9a-f]{64}$'
     or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  delete from private.admin_login_attempts
  where attempted_at < now() - interval '24 hours';

  select count(*) into v_failed_attempts
  from private.admin_login_attempts
  where ip_hash = p_ip_hash
    and succeeded = false
    and attempted_at > now() - interval '15 minutes';

  if v_failed_attempts >= 8 then
    insert into private.admin_login_attempts (ip_hash, succeeded)
    values (p_ip_hash, false);
    return false;
  end if;

  select passphrase_sha256 into v_expected_hash
  from private.admin_config
  where id = 1 and is_enabled = true;

  if v_expected_hash is null or p_passphrase_hash <> v_expected_hash then
    insert into private.admin_login_attempts (ip_hash, succeeded)
    values (p_ip_hash, false);
    return false;
  end if;

  insert into private.admin_login_attempts (ip_hash, succeeded)
  values (p_ip_hash, true);

  delete from private.admin_sessions where expires_at <= now();
  insert into private.admin_sessions (session_hash, expires_at)
  values (p_session_hash, now() + interval '8 hours');
  return true;
end;
$$;

create or replace function public.admin_check_session(p_session_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_session_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  update private.admin_sessions
  set last_seen_at = now()
  where session_hash = p_session_hash
    and expires_at > now();

  return found;
end;
$$;

create or replace function public.admin_revoke_session(p_session_hash text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.admin_sessions where session_hash = p_session_hash;
$$;

revoke all on function public.admin_create_session(text, text, text) from public, anon, authenticated;
revoke all on function public.admin_check_session(text) from public, anon, authenticated;
revoke all on function public.admin_revoke_session(text) from public, anon, authenticated;
grant execute on function public.admin_create_session(text, text, text) to service_role;
grant execute on function public.admin_check_session(text) to service_role;
grant execute on function public.admin_revoke_session(text) to service_role;

-- The panel validates its shared passphrase in the Edge Function.
-- The legacy research_admins table is retained but no longer participates in access control.
drop policy if exists "research_admins_can_read_own_membership" on public.research_admins;
drop policy if exists "active_research_admins_can_read_sessions" on public.study_sessions;
drop policy if exists "active_research_admins_can_update_review_fields" on public.study_sessions;
drop policy if exists "active_research_admins_can_read_beads_series" on public.study_beads_series;
revoke update (review_status, excluded_from_analysis, exclusion_reason, psychologist_note, reviewed_at, reviewed_by)
  on public.study_sessions from authenticated;

grant select on public.psychologist_results to service_role;
grant select on public.psychologist_item_answers to service_role;
grant select on public.psychologist_beads_series to service_role;
grant select on public.psychologist_beads_observations to service_role;
grant select on public.psychologist_wcst_responses to service_role;
