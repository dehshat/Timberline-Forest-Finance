-- Timberline Together: accounts, private groups of 2 to 8, shared worlds.
--
-- What is not here: a person's spending, balances, other goals and bank messages. Those stay on their phone.
-- What is here: how much each member committed to a shared goal and what they say they have put towards it. The server needs
-- that to work out progress itself, so an altered app can't simply claim 100%. Other members only ever see what the
-- visibility setting allows.
--
-- Every table has row level security on. The app reads and writes through the functions in the next migration.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.visibility as enum ('exact', 'percent', 'status', 'private');
create type public.integrity_mode as enum ('casual', 'supported');           -- provider-verified waits for a real bank connection
create type public.evidence as enum ('SELF_REPORTED', 'DOCUMENT_SUPPORTED', 'SMS_SUPPORTED'); -- as claimed by the phone, never proof

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default 'Traveller' check (char_length(name) between 1 and 24),
  look jsonb not null default '{}' check (pg_column_size(look) < 1000),
  terms_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.user_preferences (
  user_id uuid primary key references public.profiles on delete cascade,
  default_visibility public.visibility not null default 'percent',
  notify jsonb not null default '{"messages":true,"votes":true,"milestones":true}'
);
create table public.friendships (
  a uuid not null references public.profiles on delete cascade,
  b uuid not null references public.profiles on delete cascade,
  asked_by uuid not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (a, b), check (a < b), check (asked_by in (a, b))
);
create table public.blocked_users (
  user_id uuid not null references public.profiles on delete cascade,
  blocked_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id), check (user_id <> blocked_id)
);
create table public.expeditions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles on delete set null,
  name text not null check (char_length(name) between 1 and 40),
  destination text not null default '' check (char_length(destination) <= 60),
  target_date date,
  currency text not null default 'INR' check (currency in ('INR', 'USD', 'GBP', 'EUR')),
  mode public.integrity_mode not null default 'casual',
  approval text not null default 'vote' check (approval in ('vote', 'owner')),
  status text not null default 'planning' check (status in ('planning', 'ready', 'complete', 'closed')),
  best_readiness int not null default 0,
  idem text,
  created_at timestamptz not null default now(),
  unique (owner_id, idem)
);
create table public.expedition_members (
  expedition_id uuid not null references public.expeditions on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  slot int not null check (slot between 0 and 7),                               -- which cabin is theirs
  joined_at timestamptz not null default now(),
  read_at timestamptz not null default now(),
  primary key (expedition_id, user_id), unique (expedition_id, slot)
);
create index on public.expedition_members (user_id);
create table public.expedition_invitations (
  id uuid primary key default gen_random_uuid(),
  expedition_id uuid not null references public.expeditions on delete cascade,
  invited_by uuid not null references public.profiles on delete cascade,
  invitee uuid references public.profiles on delete cascade,                    -- set when it is for one friend
  token_hash bytea unique, code_hash bytea unique,                              -- only hashes are kept
  max_uses int not null default 7 check (max_uses between 1 and 7),
  uses int not null default 0,
  expires_at timestamptz not null,
  revoked_at timestamptz, answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.expedition_invitations (expedition_id);
create index on public.expedition_invitations (invitee) where invitee is not null;
-- One person's commitment to one shared goal.
create table public.goal_allocations (
  expedition_id uuid not null references public.expeditions on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  target bigint not null check (target between 100 and 100000000000),
  status text not null default 'active' check (status in ('active', 'paused')),
  visibility public.visibility not null default 'percent',
  consent_at timestamptz not null,
  primary key (expedition_id, user_id)
);
-- Added to, never edited. A withdrawal or correction is a new row with a negative amount.
create table public.contribution_events (
  id bigint generated always as identity primary key,
  expedition_id uuid not null references public.expeditions on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  idem text not null check (char_length(idem) between 1 and 80),
  amount bigint not null check (amount <> 0 and abs(amount) <= 100000000000),
  evidence public.evidence not null,
  day date not null,
  flag text,                                                                    -- a private note to its owner, shown to nobody else
  created_at timestamptz not null default now(),
  unique (user_id, idem)                                                        -- one saving counts once, in one world
);
create index on public.contribution_events (expedition_id, user_id);
create table public.world_blueprints (
  expedition_id uuid primary key references public.expeditions on delete cascade,
  blueprint jsonb not null,
  revision int not null default 1,
  checksum text not null,
  updated_at timestamptz not null default now()
);
create table public.world_revisions (
  expedition_id uuid not null references public.expeditions on delete cascade,
  revision int not null,
  edit jsonb,                                                                   -- null for the first one, which holds the whole blueprint
  blueprint jsonb,
  author_id uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  primary key (expedition_id, revision)
);
create table public.world_objects (
  expedition_id uuid not null references public.expeditions on delete cascade,
  object_id text not null check (char_length(object_id) <= 60),
  asset text not null,
  object jsonb not null,
  added_by uuid references public.profiles on delete set null,
  revision int not null,
  primary key (expedition_id, object_id)
);
create table public.world_change_proposals (
  id uuid primary key default gen_random_uuid(),
  expedition_id uuid not null references public.expeditions on delete cascade,
  author_id uuid references public.profiles on delete set null,
  edit jsonb not null check (pg_column_size(edit) < 6000),
  summary text not null check (char_length(summary) between 1 and 120),
  base_revision int not null,
  status text not null default 'open' check (status in ('open', 'accepted', 'declined', 'withdrawn', 'stale')),
  created_at timestamptz not null default now(), decided_at timestamptz
);
create index on public.world_change_proposals (expedition_id, status);
create table public.group_messages (
  id bigint generated always as identity primary key,
  expedition_id uuid not null references public.expeditions on delete cascade,
  author_id uuid references public.profiles on delete set null,
  body text not null check (char_length(body) between 1 and 500),
  reactions jsonb not null default '{}',
  hidden_by text check (hidden_by in ('author', 'owner', 'moderator')),
  created_at timestamptz not null default now()
);
create index on public.group_messages (expedition_id, id desc);
create table public.group_polls (
  id uuid primary key default gen_random_uuid(),
  expedition_id uuid not null references public.expeditions on delete cascade,
  author_id uuid references public.profiles on delete set null,
  kind text not null check (kind in ('poll', 'date', 'budget', 'destination', 'itinerary')),
  question text not null check (char_length(question) between 1 and 120),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 1 and 8),
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.group_polls (expedition_id);
-- Votes on polls and on world changes. Exactly one of the two is set.
create table public.group_votes (
  poll_id uuid references public.group_polls on delete cascade,
  proposal_id uuid references public.world_change_proposals on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  choice int not null check (choice between 0 and 7),
  created_at timestamptz not null default now(),
  check (num_nonnulls(poll_id, proposal_id) = 1)
);
create unique index on public.group_votes (poll_id, user_id) where poll_id is not null;
create unique index on public.group_votes (proposal_id, user_id) where proposal_id is not null;
create table public.group_gifts (
  id bigint generated always as identity primary key,
  expedition_id uuid not null references public.expeditions on delete cascade,
  from_id uuid references public.profiles on delete set null,
  to_id uuid references public.profiles on delete cascade,
  kind text not null check (kind in ('lantern', 'flowers', 'flag', 'cocoa', 'stargazing')),  -- for show only
  opened_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.achievements (
  expedition_id uuid not null references public.expeditions on delete cascade,
  kind text not null,
  earned_at timestamptz not null default now(),
  primary key (expedition_id, kind)
);
-- What happened in a world, for its history. No amounts, ever.
create table public.world_activity (
  id bigint generated always as identity primary key,
  expedition_id uuid not null references public.expeditions on delete cascade,
  actor_id uuid references public.profiles on delete set null,
  kind text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.world_activity (expedition_id, id desc);
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  expedition_id uuid references public.expeditions on delete cascade,
  kind text not null,
  detail jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, id desc);
create table public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles on delete set null,
  about_id uuid references public.profiles on delete set null,
  expedition_id uuid references public.expeditions on delete set null,
  message_id bigint, copy text check (char_length(copy) <= 500),               -- kept so a deleted message can still be judged
  kind text not null check (kind in ('user', 'message', 'world', 'ai')),
  reason text not null check (char_length(reason) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now()
);
create table public.device_sessions (
  user_id uuid not null references public.profiles on delete cascade,
  device_id text not null check (char_length(device_id) between 8 and 64),
  app_version text check (char_length(app_version) <= 20), generator int not null default 1,
  seen_at timestamptz not null default now(),
  primary key (user_id, device_id)
);
create table private.rate (
  user_id uuid not null, action text not null, slot bigint not null, n int not null default 1,
  primary key (user_id, action, slot)
);

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- A second lock behind the functions: direct reads give a person their own rows and nothing else.
grant select on public.profiles, public.user_preferences, public.goal_allocations, public.contribution_events, public.notifications, public.blocked_users, public.device_sessions to authenticated;
create policy own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own on public.user_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.goal_allocations for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.contribution_events for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.blocked_users for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.device_sessions for select to authenticated using (user_id = (select auth.uid()));
