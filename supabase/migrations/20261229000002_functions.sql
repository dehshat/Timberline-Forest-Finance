-- Everything the app can do in Together. Each function checks who is asking, whether they belong, and how often they ask.
-- Errors are short codes with a sentence a person can read.

create function private.no(code text, message text) returns void language plpgsql set search_path = '' as $$
begin raise exception '%', message using errcode = 'P0001', hint = code; end $$;

create function private.me() returns uuid language plpgsql stable set search_path = '' as $$
declare u uuid := auth.uid(); begin if u is null then perform private.no('signin', 'Sign in first.'); end if; return u; end $$;

create function private.member(e uuid, u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.expedition_members where expedition_id = e and user_id = u) $$;
create function private.inside(e uuid) returns uuid language plpgsql stable set search_path = '' as $$
declare u uuid := private.me(); begin if not private.member(e, u) then perform private.no('member', 'You''re not part of that world.'); end if; return u; end $$;
create function private.owner(e uuid) returns uuid language plpgsql stable set search_path = '' as $$
declare u uuid := private.inside(e); begin if not exists (select 1 from public.expeditions where id = e and owner_id = u) then perform private.no('owner', 'Only the organiser can do that.'); end if; return u; end $$;

-- At most `most` calls of one action in each window.
create function private.pace(what text, most int, secs int) returns void language plpgsql security definer set search_path = '' as $$
declare k int; u uuid := private.me(); s bigint := floor(extract(epoch from now()) / secs); begin
  insert into private.rate as r (user_id, action, slot) values (u, what, s) on conflict on constraint rate_pkey do update set n = r.n + 1 returning r.n into k;
  if k = 1 then delete from private.rate r where r.user_id = u and r.action = what and r.slot < s; end if;
  if k > most then perform private.no('slow', 'That''s a lot at once. Try again in a while.'); end if;
end $$;

create function private.clean(t text, most int) returns text language sql immutable set search_path = '' as $$
  select left(btrim(regexp_replace(regexp_replace(coalesce(t, ''), '[[:cntrl:]<>]', ' ', 'g'), '\s+', ' ', 'g')), most) $$;

create function private.ping(e uuid, what text) returns void language plpgsql security definer set search_path = '' as $$
begin perform realtime.send(jsonb_build_object('what', what), 'changed', 'world:' || e, true); exception when others then null; end $$;
create function private.note(e uuid, who uuid, what text, d jsonb default '{}') returns void language sql security definer set search_path = '' as $$
  insert into public.world_activity (expedition_id, actor_id, kind, detail) values (e, who, what, d) $$;
create function private.tell(u uuid, e uuid, what text, d jsonb default '{}') returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, expedition_id, kind, detail) values (u, e, what, d);
  delete from public.notifications n where n.user_id = u and n.id < (select id from public.notifications where user_id = u order by id desc offset 199 limit 1);
  begin perform realtime.send(jsonb_build_object('what', what), 'told', 'user:' || u, true); exception when others then null; end;
end $$;
create function private.tell_others(e uuid, me uuid, what text, d jsonb default '{}') returns void language sql security definer set search_path = '' as $$
  select private.tell(user_id, e, what, d) from public.expedition_members m where m.expedition_id = e and m.user_id <> me
    and not exists (select 1 from public.blocked_users b where b.user_id = m.user_id and b.blocked_id = me) $$;

create function private.new_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(nullif(private.clean(new.raw_user_meta_data ->> 'name', 24), ''), 'Traveller'));
  insert into public.user_preferences (user_id) values (new.id); return new;
end $$;
create trigger timberline_new_profile after insert on auth.users for each row execute function private.new_profile();

/* ---------- progress ---------- */
-- One member's share, from the server's own sums: confirmed net savings over their target, never above 1.
create view private.progress as
  select m.expedition_id, m.user_id, a.target, a.status, coalesce(a.visibility, 'private') as visibility, coalesce(s.net, 0) as net, coalesce(s.backed, 0) as backed,
    case when a.target is null then 0 else least(greatest(coalesce(s.net, 0), 0)::numeric / a.target, 1) end as share
  from public.expedition_members m
  left join public.goal_allocations a using (expedition_id, user_id)
  left join lateral (select sum(c.amount) as net, sum(c.amount) filter (where c.evidence <> 'SELF_REPORTED') as backed from public.contribution_events c where c.expedition_id = m.expedition_id and c.user_id = m.user_id) s on true;

-- The average of everyone taking part. One person's money can't finish another person's goal.
create function private.readiness(e uuid) returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce(round(avg(share) * 100, 2), 0) from private.progress where expedition_id = e and status = 'active' $$;
-- When only one other person keeps their share to themselves, an exact average would give it away, so it's rounded down to tens.
create function private.readiness_for(e uuid, u uuid) returns numeric language sql stable security definer set search_path = '' as $$
  select case when (select count(*) from private.progress where expedition_id = e and status = 'active' and user_id <> u and visibility in ('status', 'private')) = 1
    then floor(private.readiness(e) / 10) * 10 else floor(private.readiness(e)) end $$;

create function private.settle(e uuid, who uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r numeric := private.readiness(e); was int; k int; begin
  select best_readiness into was from public.expeditions where id = e for update;
  foreach k in array array[25, 50, 75, 100] loop
    if r >= k and was < k then
      insert into public.achievements values (e, 'ready_' || k) on conflict do nothing;
      if found then perform private.note(e, null, 'milestone', jsonb_build_object('at', k)); perform private.tell_others(e, who, 'milestone', jsonb_build_object('at', k)); end if;
    end if;
  end loop;
  update public.expeditions set best_readiness = greatest(was, floor(r)::int), status = case when status = 'planning' and r >= 100 then 'ready' when status = 'ready' and r < 100 then 'planning' else status end where id = e;
end $$;

/* ---------- worlds ---------- */
create function private.check_object(o jsonb) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(o) = 'object' and (o ->> 'id') ~ '^[a-zA-Z0-9:_-]{1,48}$' and (o ->> 'asset') ~ '^[a-z_]{2,40}$'
    and jsonb_typeof(o -> 'x') = 'number' and jsonb_typeof(o -> 'z') = 'number' and abs((o ->> 'x')::numeric) <= 30 and abs((o ->> 'z')::numeric) <= 30
    and pg_column_size(o) < 5000 and coalesce(char_length(o ->> 'label'), 0) <= 40, false) $$;
create function private.check_blueprint(b jsonb) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(b) = 'object' and octet_length(b::text) <= 24000 and (b ->> 'schemaVersion') ~ '^\d{1,3}$' and (b ->> 'generatorVersion') ~ '^\d{1,3}$'
    and (b ->> 'theme') ~ '^[a-z_]{2,30}$' and (b ->> 'theme') not in ('settlement', 'interior') and (b ->> 'seed') ~ '^\d{1,10}$'
    and jsonb_typeof(b -> 'buildings') = 'array' and jsonb_array_length(b -> 'buildings') between 1 and 12
    and jsonb_typeof(b -> 'wildlife') = 'array' and jsonb_array_length(b -> 'wildlife') <= 6
    and jsonb_typeof(b -> 'objects') = 'array' and jsonb_array_length(b -> 'objects') <= 40 and jsonb_typeof(b -> 'removed') = 'array' and jsonb_typeof(b -> 'moved') = 'object'
    and not exists (select 1 from jsonb_array_elements(b -> 'objects') o where not private.check_object(o)), false) $$;

-- The same edits the app knows, applied here so that nobody can send in a whole new world and call it a small change.
create function private.apply_edit(b jsonb, e jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare i int; op text := e ->> 'op'; id text := e ->> 'id'; list jsonb := b -> 'objects'; begin
  if op in ('remove', 'move') and coalesce(id, '') !~ '^[a-zA-Z0-9:_-]{1,48}$' then perform private.no('edit', 'That can''t be changed.'); end if;
  select ordinality - 1 into i from jsonb_array_elements(list) with ordinality o where o.value ->> 'id' = coalesce(id, e -> 'object' ->> 'id');
  if op = 'add' then
    if not private.check_object(e -> 'object') or i is not null or jsonb_array_length(list) >= 40 then perform private.no('edit', 'That can''t be added.'); end if;
    b := jsonb_set(b, '{objects}', list || jsonb_build_array(e -> 'object'));
  elsif op = 'remove' then
    if i is not null then b := jsonb_set(b, '{objects}', list - i);
    elsif id ~ '^b:' and split_part(id, ':', 2) not in ('home', 'vault', 'gallery', 'map_table', 'campfire', 'planning_table', 'achievements') then b := jsonb_set(b, '{removed}', (b -> 'removed') || to_jsonb(id));
    else perform private.no('edit', 'That one stays.'); end if;
    b := b #- array['moved', id];
  elsif op = 'move' then
    if not coalesce(jsonb_typeof(e -> 'x') = 'number' and jsonb_typeof(e -> 'z') = 'number' and jsonb_typeof(e -> 'rot') = 'number' and abs((e ->> 'x')::numeric) <= 30 and abs((e ->> 'z')::numeric) <= 30, false) then perform private.no('edit', 'That can''t be moved there.'); end if;
    if i is not null then b := jsonb_set(b, array['objects', i::text], (list -> i) || jsonb_build_object('x', e -> 'x', 'z', e -> 'z', 'rot', e -> 'rot'));
    else b := jsonb_set(b, array['moved', id], jsonb_build_array(e -> 'x', e -> 'z', e -> 'rot')); end if;
  elsif op = 'replace' then
    if coalesce(e ->> 'from', '') !~ '^[a-z_]{2,40}$' or coalesce(e ->> 'to', '') !~ '^[a-z_]{2,40}$' or e ->> 'from' in ('campfire', 'planning_table') then perform private.no('edit', 'Those can''t be swapped.'); end if;
    b := jsonb_set(b, '{buildings}', (select jsonb_agg(x order by n) from (select distinct on (x) x, n from (select case when value = e ->> 'from' then e ->> 'to' else value end x, ordinality n from jsonb_array_elements_text(b -> 'buildings') with ordinality) q order by x, n) d));
    b := jsonb_set(b, '{objects}', coalesce((select jsonb_agg(case when value ->> 'asset' = e ->> 'from' then value || jsonb_build_object('asset', e ->> 'to') else value end order by ordinality) from jsonb_array_elements(b -> 'objects') with ordinality), '[]'));
  elsif op = 'light' then
    if coalesce(e ->> 'style', '') not in ('clock', 'golden_hour', 'misty_morning', 'bright_noon', 'moonlit', 'underwater') then perform private.no('edit', 'Unknown light.'); end if;
    b := jsonb_set(b, '{lighting,style}', e -> 'style');
  elsif op = 'wildlife' then
    if coalesce(e ->> 'animal', '') !~ '^[a-z_]{2,30}$' or b -> 'wildlife' ? (e ->> 'animal') then perform private.no('edit', 'They already live here.'); end if;
    b := jsonb_set(b, '{wildlife}', (case when jsonb_array_length(b -> 'wildlife') >= 6 then (b -> 'wildlife') - 0 else b -> 'wildlife' end) || jsonb_build_array(e -> 'animal'));
  else perform private.no('edit', 'That change isn''t known.'); end if;
  if not private.check_blueprint(b) then perform private.no('edit', 'That change doesn''t fit this world.'); end if;
  return b;
end $$;

create function private.sync_objects(e uuid, b jsonb, who uuid, rev int) returns void language sql security definer set search_path = '' as $$
  delete from public.world_objects w where w.expedition_id = e and not exists (select 1 from jsonb_array_elements(b -> 'objects') o where o ->> 'id' = w.object_id);
  insert into public.world_objects as w select e, o ->> 'id', o ->> 'asset', o, who, rev from jsonb_array_elements(b -> 'objects') o
    on conflict (expedition_id, object_id) do update set object = excluded.object, asset = excluded.asset, revision = excluded.revision where w.object <> excluded.object $$;

-- Puts an agreed change into the world. The row lock and the revision check make two changes at once impossible to mix up.
create function private.commit_edit(e uuid, edit jsonb, who uuid) returns int language plpgsql security definer set search_path = '' as $$
declare w public.world_blueprints; b jsonb; begin
  select * into w from public.world_blueprints where expedition_id = e for update;
  b := private.apply_edit(w.blueprint, edit);
  update public.world_blueprints set blueprint = b, revision = w.revision + 1, checksum = md5(b::text), updated_at = now() where expedition_id = e;
  insert into public.world_revisions (expedition_id, revision, edit, author_id) values (e, w.revision + 1, edit, who);
  perform private.sync_objects(e, b, who, w.revision + 1);
  return w.revision + 1;
end $$;

create function private.terms(u uuid) returns void language plpgsql stable set search_path = '' as $$
begin if (select terms_at from public.profiles where id = u) is null then perform private.no('terms', 'Agree to the house rules first.'); end if; end $$;

create function private.seat(e uuid, u uuid, target bigint, vis public.visibility, consent boolean) returns void language plpgsql security definer set search_path = '' as $$
declare s int; begin
  if not coalesce(consent, false) then perform private.no('consent', 'Say yes to sharing your progress first.'); end if;
  if target is null or target < 100 or target > 100000000000 then perform private.no('amount', 'Enter what you plan to save.'); end if;
  perform 1 from public.expeditions where id = e for update;                    -- one at a time, so the ninth person can't slip in
  if (select count(*) from public.expedition_members where user_id = u) >= 20 then perform private.no('many', 'You''re in 20 worlds already. Leave one first.'); end if;
  select g into s from generate_series(0, 7) g where not exists (select 1 from public.expedition_members where expedition_id = e and slot = g) order by g limit 1;
  if s is null then perform private.no('full', 'This world already has eight people.'); end if;
  insert into public.expedition_members (expedition_id, user_id, slot) values (e, u, s);
  insert into public.goal_allocations values (e, u, target, 'active', coalesce(vis, 'percent'), now());
end $$;

/* ---------- account ---------- */
create function public.save_profile(name text default null, look jsonb default null, accept_terms boolean default false, visibility public.visibility default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.me(); n text := private.clean(save_profile.name, 24); begin
  perform private.pace('profile', 30, 3600);
  if save_profile.name is not null and n = '' then perform private.no('name', 'Pick a name with letters in it.'); end if;
  if look is not null and (jsonb_typeof(look) <> 'object' or pg_column_size(look) >= 1000) then perform private.no('look', 'That look can''t be saved.'); end if;
  update public.profiles p set name = coalesce(nullif(n, ''), p.name), look = coalesce(save_profile.look, p.look), terms_at = case when accept_terms then coalesce(p.terms_at, now()) else p.terms_at end where id = u;
  if visibility is not null then update public.user_preferences set default_visibility = visibility where user_id = u; end if;
  perform private.ping(m.expedition_id, 'members') from public.expedition_members m where m.user_id = u;
  return (select jsonb_build_object('id', p.id, 'name', p.name, 'look', p.look, 'terms', p.terms_at is not null, 'visibility', f.default_visibility) from public.profiles p join public.user_preferences f on f.user_id = p.id where p.id = u);
end $$;
create function public.hello(device text, version text default '', generator int default 1) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.me(); begin
  insert into public.device_sessions as d values (u, device, left(version, 20), greatest(1, least(coalesce(generator, 1), 999)), now()) on conflict (user_id, device_id) do update set seen_at = now(), app_version = excluded.app_version, generator = excluded.generator;
  delete from public.device_sessions where user_id = u and seen_at < now() - interval '180 days';
  return public.save_profile();
end $$;
create function public.my_worlds() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'destination', x.destination, 'by', x.target_date, 'status', x.status, 'owner', x.owner_id, 'readiness', private.readiness_for(x.id, m.user_id),
    'revision', w.revision, 'checksum', w.checksum, 'blueprint', w.blueprint, 'count', (select count(*) from public.expedition_members c where c.expedition_id = x.id),
    'unread', (select count(*) from public.group_messages g where g.expedition_id = x.id and g.created_at > m.read_at and g.author_id is distinct from m.user_id and g.hidden_by is null)) order by m.joined_at), '[]')
  from public.expedition_members m join public.expeditions x on x.id = m.expedition_id join public.world_blueprints w on w.expedition_id = x.id where m.user_id = private.me() $$;

/* ---------- making and joining a world ---------- */
create function public.create_world(name text, destination text, blueprint jsonb, target bigint, visibility public.visibility default 'percent', consent boolean default false, currency text default 'INR',
  target_date date default null, mode public.integrity_mode default 'casual', approval text default 'vote', idem text default null) returns uuid language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare u uuid := private.me(); e uuid; n text := private.clean(name, 40); b jsonb := blueprint; begin
  perform private.terms(u);
  if idem is not null then select x.id into e from public.expeditions x where x.owner_id = u and x.idem = create_world.idem; if e is not null then return e; end if; end if;
  perform private.pace('create', 10, 86400);
  if n = '' then perform private.no('name', 'Give this world a name.'); end if;
  if not private.check_blueprint(b) then perform private.no('world', 'That world can''t be shared.'); end if;
  if target_date is not null and (target_date <= current_date or target_date > current_date + 14610) then perform private.no('date', 'Pick a day after today.'); end if;
  insert into public.expeditions (owner_id, name, destination, target_date, currency, mode, approval, idem) values (u, n, private.clean(destination, 60), target_date, currency, coalesce(mode, 'casual'), coalesce(approval, 'vote'), left(idem, 80)) returning id into e;
  insert into public.world_blueprints values (e, b, 1, md5(b::text), now());
  insert into public.world_revisions (expedition_id, revision, blueprint, author_id) values (e, 1, b, u);
  perform private.sync_objects(e, b, u, 1);
  perform private.seat(e, u, target, visibility, consent); perform private.note(e, u, 'created'); perform private.settle(e, u);
  return e;
end $$;

create function public.create_invitation(world uuid, uses int default 7, hours int default 72) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.owner(world); t text; c text; i uuid; ends timestamptz := now() + make_interval(hours => greatest(1, least(coalesce(hours, 72), 720))); raw bytea := extensions.gen_random_bytes(10); k int; begin
  perform private.pace('invite', 20, 86400);
  t := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
  c := ''; for k in 0..9 loop c := c || substr('ABCDEFGHJKMNPQRSTVWXYZ23456789AB', (get_byte(raw, k) % 32) + 1, 1); end loop;
  insert into public.expedition_invitations (expedition_id, invited_by, token_hash, code_hash, max_uses, expires_at) values (world, u, extensions.digest(t, 'sha256'), extensions.digest(c, 'sha256'), greatest(1, least(coalesce(uses, 7), 7)), ends) returning id into i;
  return jsonb_build_object('id', i, 'token', t, 'code', substr(c, 1, 5) || '-' || substr(c, 6), 'expires', ends);
end $$;
create function private.find_invitation(secret text) returns public.expedition_invitations language plpgsql security definer set search_path = '' as $$
declare i public.expedition_invitations; h bytea; begin
  perform private.pace('guess', 20, 3600);                                      -- guessing codes runs out fast
  h := extensions.digest(case when char_length(btrim(secret)) <= 13 then upper(regexp_replace(secret, '[^A-Za-z0-9]', '', 'g')) else btrim(secret) end, 'sha256');
  select * into i from public.expedition_invitations v where v.token_hash = h or v.code_hash = h or (v.id::text = btrim(secret) and v.invitee = private.me());
  return i;
end $$;
create function private.usable(i public.expedition_invitations) returns text language sql stable set search_path = '' as $$
  select case when i.id is null then 'That invitation doesn''t exist. Check the code.' when i.revoked_at is not null then 'That invitation was withdrawn.' when i.expires_at < now() then 'That invitation has run out. Ask for a new one.' when i.uses >= i.max_uses then 'That invitation has been used.' end $$;

-- What someone sees before they decide: enough to know what they'd be joining, and no names besides the organiser's.
create function public.look_at_invitation(secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.me(); i public.expedition_invitations := private.find_invitation(secret); why text := private.usable(i); begin
  if why is not null then return jsonb_build_object('error', why); end if;       -- returned, not raised, so the count of guesses is kept
  return (select jsonb_build_object('world', x.id, 'name', x.name, 'destination', x.destination, 'by', x.target_date, 'currency', x.currency, 'mode', x.mode, 'approval', x.approval, 'organiser', p.name, 'blueprint', w.blueprint,
    'count', (select count(*) from public.expedition_members m where m.expedition_id = x.id), 'member', private.member(x.id, u))
    from public.expeditions x left join public.profiles p on p.id = x.owner_id join public.world_blueprints w on w.expedition_id = x.id where x.id = i.expedition_id);
end $$;
create function public.join_world(secret text, target bigint, visibility public.visibility default 'percent', consent boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.me(); i public.expedition_invitations; why text; begin
  perform private.terms(u); i := private.find_invitation(secret); why := private.usable(i);
  if why is not null then return jsonb_build_object('error', why); end if;
  if private.member(i.expedition_id, u) then return jsonb_build_object('world', i.expedition_id); end if;
  if exists (select 1 from public.blocked_users b join public.expedition_members m on m.user_id = b.user_id where m.expedition_id = i.expedition_id and b.blocked_id = u) then return jsonb_build_object('error', 'You can''t join this world.'); end if;
  update public.expedition_invitations v set uses = uses + 1, answered_at = case when v.invitee = u then now() end where v.id = i.id and v.uses < v.max_uses;
  if not found then return jsonb_build_object('error', 'That invitation has been used.'); end if;
  perform private.seat(i.expedition_id, u, target, visibility, consent); perform private.note(i.expedition_id, u, 'joined'); perform private.tell_others(i.expedition_id, u, 'joined', jsonb_build_object('name', (select p.name from public.profiles p where p.id = u)));
  perform private.settle(i.expedition_id, u); perform private.ping(i.expedition_id, 'members');
  return jsonb_build_object('world', i.expedition_id);
end $$;
create function public.revoke_invitation(invitation uuid) returns void language plpgsql security definer set search_path = '' as $$
declare e uuid; begin select expedition_id into e from public.expedition_invitations where id = invitation; perform private.owner(e); update public.expedition_invitations set revoked_at = now() where id = invitation and revoked_at is null; end $$;

create function private.remove(e uuid, u uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.contribution_events where expedition_id = e and user_id = u;
  delete from public.goal_allocations where expedition_id = e and user_id = u;
  delete from public.expedition_members where expedition_id = e and user_id = u;
end $$;
create function public.leave_world(world uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.inside(world); begin
  if (select count(*) from public.expedition_members where expedition_id = world) = 1 then delete from public.expeditions where id = world; return; end if;
  if (select owner_id from public.expeditions where id = world) = u then perform private.no('owner', 'Hand the world to someone else before you leave.'); end if;
  perform private.remove(world, u); perform private.note(world, u, 'left'); perform private.settle(world, u); perform private.ping(world, 'members');
end $$;
create function public.remove_member(world uuid, member uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.owner(world); begin
  if member = u or not private.member(world, member) then perform private.no('member', 'Pick someone else in this world.'); end if;
  perform private.remove(world, member); update public.expedition_invitations set revoked_at = now() where expedition_id = world and revoked_at is null; -- old links stop working, so they can't walk back in
  perform private.note(world, member, 'removed'); perform private.tell(member, null, 'removed', jsonb_build_object('world', (select x.name from public.expeditions x where x.id = world)));
  perform private.settle(world, u); perform private.ping(world, 'members');
end $$;
create function public.transfer_world(world uuid, member uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.owner(world); begin
  if member = u or not private.member(world, member) then perform private.no('member', 'Pick someone else in this world.'); end if;
  update public.expeditions set owner_id = member, idem = null where id = world; perform private.note(world, member, 'organiser'); perform private.tell(member, world, 'organiser'); perform private.ping(world, 'members');
end $$;
create function public.edit_world(world uuid, name text default null, destination text default null, target_date date default null, approval text default null, status text default null) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare u uuid := private.owner(world); begin
  if status is not null and status not in ('complete', 'closed', 'planning') then perform private.no('status', 'That can''t be set.'); end if;
  if status = 'complete' and private.readiness(world) < 100 then perform private.no('status', 'Not everyone is ready yet.'); end if;
  update public.expeditions x set name = coalesce(nullif(private.clean(edit_world.name, 40), ''), x.name), destination = coalesce(private.clean(edit_world.destination, 60), x.destination), target_date = coalesce(edit_world.target_date, x.target_date), approval = coalesce(edit_world.approval, x.approval), status = coalesce(edit_world.status, x.status) where x.id = world;
  perform private.note(world, u, 'edited'); perform private.ping(world, 'members');
end $$;

/* ---------- commitments and savings ---------- */
create function public.set_commitment(world uuid, target bigint default null, status text default null, visibility public.visibility default null) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare u uuid := private.inside(world); was public.goal_allocations; begin
  perform private.pace('commitment', 30, 3600); select * into was from public.goal_allocations a where a.expedition_id = world and a.user_id = u for update;
  if target is not null and (target < 100 or target > 100000000000) then perform private.no('amount', 'Enter what you plan to save.'); end if;
  update public.goal_allocations a set target = coalesce(set_commitment.target, a.target), status = coalesce(set_commitment.status, a.status), visibility = coalesce(set_commitment.visibility, a.visibility), consent_at = case when set_commitment.visibility is null then a.consent_at else now() end where a.expedition_id = world and a.user_id = u;
  -- The group sees that a commitment changed and which way, never by how much.
  if target is not null and target <> was.target then perform private.note(world, u, case when target > was.target then 'raised' else 'lowered' end); end if;
  if status is not null and status <> was.status then perform private.note(world, u, status); end if;
  perform private.settle(world, u); perform private.ping(world, 'progress');
end $$;

-- Takes a list of savings, each with its own id, so sending the same list twice changes nothing.
create function public.contribute(world uuid, items jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.inside(world); it jsonb; added int := 0; f text; goal bigint; amt bigint; d date; ev public.evidence; before int; begin
  perform private.pace('contribute', 60, 3600);
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) not between 1 and 100 then perform private.no('items', 'Nothing to send.'); end if;
  select a.target into goal from public.goal_allocations a where a.expedition_id = world and a.user_id = u for update;
  select floor(share * 100)::int into before from private.progress where expedition_id = world and user_id = u;
  for it in select value from jsonb_array_elements(items) loop
    if not coalesce((it ->> 'amount') ~ '^-?\d{1,12}$' and (it ->> 'day') ~ '^\d{4}-\d\d-\d\d$' and char_length(it ->> 'id') between 1 and 80, false) then perform private.no('items', 'One of those savings can''t be read.'); end if;
    amt := (it ->> 'amount')::bigint; d := (it ->> 'day')::date; if amt = 0 or abs(amt) > 100000000000 or d > current_date + 1 then perform private.no('items', 'One of those savings can''t be right.'); end if;
    ev := case when it ->> 'evidence' in ('DOCUMENT_SUPPORTED', 'SMS_SUPPORTED') then (it ->> 'evidence')::public.evidence else 'SELF_REPORTED' end;
    f := case when amt > goal then 'larger_than_goal' when amt > 0 and exists (select 1 from public.contribution_events c where c.expedition_id = world and c.user_id = u and c.amount = amt and c.day = d) then 'same_day_same_amount' end;
    insert into public.contribution_events (expedition_id, user_id, idem, amount, evidence, day, flag) values (world, u, it ->> 'id', amt, ev, d, f) on conflict (user_id, idem) do nothing;
    if found then added := added + 1; end if;
  end loop;
  if added > 0 then
    if (select floor(share * 100)::int from private.progress where expedition_id = world and user_id = u) is distinct from before then perform private.note(world, u, 'progress'); end if;
    perform private.settle(world, u); perform private.ping(world, 'progress');
  end if;
  return jsonb_build_object('added', added, 'net', (select net from private.progress where expedition_id = world and user_id = u), 'known', (select coalesce(jsonb_agg(c.idem), '[]') from public.contribution_events c where c.expedition_id = world and c.user_id = u));
end $$;

/* ---------- everything one member may see ---------- */
create function private.hidden(u uuid) returns setof uuid language sql stable security definer set search_path = '' as $$ select blocked_id from public.blocked_users where user_id = u $$;
create function public.world_state(world uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.inside(world); x public.expeditions; begin
  select * into x from public.expeditions where id = world;
  return jsonb_build_object('id', x.id, 'name', x.name, 'destination', x.destination, 'by', x.target_date, 'currency', x.currency, 'mode', x.mode, 'approval', x.approval, 'status', x.status, 'owner', x.owner_id, 'created', x.created_at,
    'readiness', private.readiness_for(world, u),
    'together', (select case when count(*) > 1 and bool_and(visibility = 'exact' or user_id = u) then jsonb_build_object('saved', sum(greatest(net, 0)), 'target', sum(target)) end from private.progress where expedition_id = world and status = 'active'),
    'world', (select jsonb_build_object('blueprint', w.blueprint, 'revision', w.revision, 'checksum', w.checksum) from public.world_blueprints w where w.expedition_id = world),
    'members', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'look', p.look, 'slot', m.slot, 'joined', m.joined_at, 'blocked', p.id in (select private.hidden(u)), 'status', g.status, 'visibility', g.visibility,
        'percent', case when p.id = u or g.visibility in ('exact', 'percent') then floor(g.share * 100) end,
        'saved', case when p.id = u or g.visibility = 'exact' then g.net end, 'target', case when p.id = u or g.visibility = 'exact' then g.target end,
        'backed', case when x.mode = 'supported' and (p.id = u or g.visibility in ('exact', 'percent')) and g.net > 0 then floor(least(greatest(g.backed, 0)::numeric / g.net, 1) * 100) end,
        'stage', case when p.id = u or g.visibility = 'status' then case when g.share >= 1 then 'ready' when g.share > 0 then 'saving' else 'starting' end end) order by m.slot)
      from public.expedition_members m join public.profiles p on p.id = m.user_id join private.progress g on g.expedition_id = m.expedition_id and g.user_id = m.user_id where m.expedition_id = world),
    'messages', (select coalesce(jsonb_agg(q.j order by q.id), '[]') from (select g.id, jsonb_build_object('id', g.id, 'by', g.author_id, 'text', case when g.hidden_by is null then g.body end, 'hidden', g.hidden_by, 'reactions', g.reactions, 'at', g.created_at) j
      from public.group_messages g where g.expedition_id = world and (g.author_id is null or g.author_id not in (select private.hidden(u))) order by g.id desc limit 80) q),
    'polls', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'by', l.author_id, 'kind', l.kind, 'question', l.question, 'options', l.options, 'closed', l.closed_at is not null, 'at', l.created_at,
        'votes', (select coalesce(jsonb_object_agg(v.user_id, v.choice), '{}') from public.group_votes v where v.poll_id = l.id)) order by l.created_at desc), '[]') from (select * from public.group_polls where expedition_id = world order by created_at desc limit 30) l),
    'proposals', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'by', c.author_id, 'edit', c.edit, 'summary', c.summary, 'status', c.status, 'at', c.created_at,
        'votes', (select coalesce(jsonb_object_agg(v.user_id, v.choice), '{}') from public.group_votes v where v.proposal_id = c.id)) order by c.created_at desc), '[]') from (select * from public.world_change_proposals where expedition_id = world order by created_at desc limit 20) c),
    'gifts', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'from', g.from_id, 'to', g.to_id, 'kind', g.kind, 'opened', g.opened_at is not null, 'at', g.created_at) order by g.id desc), '[]') from (select * from public.group_gifts where expedition_id = world order by id desc limit 30) g),
    'activity', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'by', a.actor_id, 'name', p.name, 'kind', a.kind, 'detail', a.detail, 'at', a.created_at) order by a.id desc), '[]') from (select * from public.world_activity where expedition_id = world order by id desc limit 60) a left join public.profiles p on p.id = a.actor_id),
    'achievements', (select coalesce(jsonb_agg(kind), '[]') from public.achievements where expedition_id = world),
    'flags', (select coalesce(jsonb_agg(jsonb_build_object('day', c.day, 'amount', c.amount, 'why', c.flag) order by c.id desc), '[]') from public.contribution_events c where c.expedition_id = world and c.user_id = u and c.flag is not null),
    'invitations', case when x.owner_id = u then (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'uses', i.uses, 'max', i.max_uses, 'expires', i.expires_at, 'friend', p.name) order by i.created_at desc), '[]') from public.expedition_invitations i left join public.profiles p on p.id = i.invitee where i.expedition_id = world and i.revoked_at is null and i.expires_at > now() and i.uses < i.max_uses) end);
end $$;
-- The edits after a revision, for a phone that was away.
create function public.world_edits(world uuid, after int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform private.inside(world); return (select coalesce(jsonb_agg(jsonb_build_object('revision', r.revision, 'edit', r.edit) order by r.revision), '[]') from public.world_revisions r where r.expedition_id = world and r.revision > after); end $$;

/* ---------- changing the world together ---------- */
create function private.decide(p public.world_change_proposals, yes boolean, who uuid) returns text language plpgsql security definer set search_path = '' as $$
declare s text := case when yes then 'accepted' else 'declined' end; begin
  if yes then begin perform private.commit_edit(p.expedition_id, p.edit, p.author_id); exception when raise_exception then s := 'stale'; end; end if;
  update public.world_change_proposals set status = s, decided_at = now() where id = p.id;
  perform private.note(p.expedition_id, p.author_id, 'change_' || s, jsonb_build_object('what', p.summary)); if p.author_id is not null and p.author_id <> who then perform private.tell(p.author_id, p.expedition_id, 'change_' || s, jsonb_build_object('what', p.summary)); end if;
  perform private.ping(p.expedition_id, 'world'); return s;
end $$;
create function private.count_votes(pid uuid, who uuid) returns text language plpgsql security definer set search_path = '' as $$
declare p public.world_change_proposals; m int; y int; n int; begin
  select * into p from public.world_change_proposals where id = pid for update; if p.status <> 'open' then return p.status; end if;
  select count(*) into m from public.expedition_members where expedition_id = p.expedition_id;
  select count(*) filter (where v.choice = 1), count(*) filter (where v.choice = 0) into y, n from public.group_votes v join public.expedition_members k on k.user_id = v.user_id and k.expedition_id = p.expedition_id where v.proposal_id = pid;
  if y * 2 > m then return private.decide(p, true, who); elsif n * 2 >= m then return private.decide(p, false, who); end if; return 'open';
end $$;
create function public.propose_change(world uuid, edit jsonb, summary text, base int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.inside(world); x public.expeditions; w public.world_blueprints; p uuid; s text; begin
  perform private.pace('propose', 30, 3600); select * into x from public.expeditions where id = world; select * into w from public.world_blueprints where expedition_id = world;
  if base > w.revision then perform private.no('revision', 'Reload this world and try again.'); end if;
  perform private.apply_edit(w.blueprint, edit);                                 -- refuses now what could never be built
  if (select count(*) from public.world_change_proposals where expedition_id = world and author_id = u and status = 'open') >= 5 then perform private.no('many', 'Five of your ideas are still waiting for an answer.'); end if;
  insert into public.world_change_proposals (expedition_id, author_id, edit, summary, base_revision) values (world, u, edit, coalesce(nullif(private.clean(summary, 120), ''), 'A change'), w.revision) returning id into p;
  if x.approval = 'owner' and x.owner_id = u then s := private.decide((select c from public.world_change_proposals c where c.id = p), true, u);
  else
    if x.approval = 'vote' then insert into public.group_votes (proposal_id, user_id, choice) values (p, u, 1); end if; s := case when x.approval = 'vote' then private.count_votes(p, u) else 'open' end;
    if s = 'open' then perform private.tell_others(world, u, 'proposal', jsonb_build_object('what', private.clean(summary, 120))); perform private.ping(world, 'proposals'); end if;
  end if; return jsonb_build_object('id', p, 'status', s);
end $$;
create function public.answer_proposal(proposal uuid, yes boolean) returns text language plpgsql security definer set search_path = '' as $$
declare p public.world_change_proposals; u uuid; x public.expeditions; s text; begin
  select * into p from public.world_change_proposals where id = proposal; u := private.inside(p.expedition_id); if p.status <> 'open' then return p.status; end if; select * into x from public.expeditions where id = p.expedition_id;
  if not yes and p.author_id = u then update public.world_change_proposals set status = 'withdrawn', decided_at = now() where id = p.id and status = 'open'; perform private.ping(p.expedition_id, 'proposals'); return 'withdrawn'; end if;
  if x.approval = 'owner' then perform private.owner(x.id); select * into p from public.world_change_proposals where id = proposal for update; if p.status <> 'open' then return p.status; end if; return private.decide(p, yes, u); end if;
  insert into public.group_votes (proposal_id, user_id, choice) values (p.id, u, yes::int) on conflict (proposal_id, user_id) where proposal_id is not null do update set choice = excluded.choice;
  s := private.count_votes(p.id, u); if s = 'open' then perform private.ping(p.expedition_id, 'proposals'); end if; return s;
end $$;

/* ---------- talk, votes, gifts ---------- */
create function public.send_message(world uuid, body text) returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid := private.inside(world); t text := private.clean(body, 500); i bigint; begin
  perform private.pace('message', 20, 60); perform private.pace('messages', 400, 86400);
  if t = '' then perform private.no('empty', 'Write something first.'); end if;
  if (select count(*) from public.group_messages g where g.expedition_id = world and g.author_id = u and g.body = t and g.created_at > now() - interval '2 minutes') >= 2 then perform private.no('repeat', 'You''ve just said that.'); end if;
  insert into public.group_messages (expedition_id, author_id, body) values (world, u, t) returning id into i;
  update public.expedition_members set read_at = now() where expedition_id = world and user_id = u;
  perform private.ping(world, 'messages'); return i;
end $$;
create function public.react(message bigint, face text) returns void language plpgsql security definer set search_path = '' as $$
declare g public.group_messages; u uuid; begin
  select * into g from public.group_messages where id = message for update; u := private.inside(g.expedition_id); perform private.pace('react', 60, 60);
  if face is not null and face not in ('heart', 'cheer', 'laugh', 'wow', 'agree') then perform private.no('face', 'Pick one of the reactions.'); end if;
  update public.group_messages set reactions = case when face is null or reactions ->> u::text = face then reactions - u::text else reactions || jsonb_build_object(u, face) end where id = message; perform private.ping(g.expedition_id, 'messages');
end $$;
create function public.hide_message(message bigint) returns void language plpgsql security definer set search_path = '' as $$
declare g public.group_messages; u uuid; begin
  select * into g from public.group_messages where id = message; u := private.inside(g.expedition_id);
  if g.author_id is distinct from u then perform private.owner(g.expedition_id); end if;
  update public.group_messages set hidden_by = case when author_id = u then 'author' else 'owner' end, body = '-' where id = message; perform private.ping(g.expedition_id, 'messages');
end $$;
create function public.mark_read(world uuid) returns void language sql security definer set search_path = '' as $$ update public.expedition_members set read_at = now() where expedition_id = world and user_id = private.me() $$;
create function public.create_poll(world uuid, kind text, question text, options jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare u uuid := private.inside(world); o jsonb; i uuid; begin
  perform private.pace('poll', 20, 86400); if jsonb_typeof(options) <> 'array' then perform private.no('options', 'Add some choices.'); end if;
  select jsonb_agg(t order by n) into o from (select private.clean(value, 60) t, ordinality n from jsonb_array_elements_text(options) with ordinality) q where t <> '';
  if coalesce(jsonb_array_length(o), 0) not between (case when kind in ('budget', 'itinerary', 'destination') then 1 else 2 end) and 8 then perform private.no('options', 'Add between two and eight choices.'); end if;
  insert into public.group_polls (expedition_id, author_id, kind, question, options) values (world, u, kind, coalesce(nullif(private.clean(question, 120), ''), 'What do you think?'), o) returning id into i;
  perform private.note(world, u, 'poll', jsonb_build_object('what', private.clean(question, 120))); perform private.tell_others(world, u, 'poll', jsonb_build_object('what', private.clean(question, 120))); perform private.ping(world, 'polls'); return i;
end $$;
create function public.vote(poll uuid, choice int) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare p public.group_polls; u uuid; begin
  select * into p from public.group_polls where id = poll; u := private.inside(p.expedition_id); if p.closed_at is not null then perform private.no('closed', 'That vote has closed.'); end if;
  if choice is null then delete from public.group_votes v where v.poll_id = poll and v.user_id = u; else
    -- A single suggestion is answered with yes (1) or no (0).
    if choice not between 0 and greatest(jsonb_array_length(p.options) - 1, 1) then perform private.no('choice', 'Pick one of the choices.'); end if;
    insert into public.group_votes (poll_id, user_id, choice) values (poll, u, choice) on conflict (poll_id, user_id) where poll_id is not null do update set choice = excluded.choice; end if;
  perform private.ping(p.expedition_id, 'polls');
end $$;
create function public.close_poll(poll uuid) returns void language plpgsql security definer set search_path = '' as $$
declare p public.group_polls; u uuid; begin select * into p from public.group_polls where id = poll; u := private.inside(p.expedition_id); if p.author_id is distinct from u then perform private.owner(p.expedition_id); end if;
  update public.group_polls set closed_at = now() where id = poll and closed_at is null; perform private.ping(p.expedition_id, 'polls'); end $$;
create function public.send_gift(world uuid, member uuid, kind text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.inside(world); begin
  perform private.pace('gift', 20, 86400); if member = u or not private.member(world, member) or member in (select user_id from public.blocked_users where blocked_id = u) then perform private.no('member', 'Pick someone else in this world.'); end if;
  insert into public.group_gifts (expedition_id, from_id, to_id, kind) values (world, u, member, kind); perform private.note(world, u, 'gift', jsonb_build_object('kind', kind, 'to', member)); perform private.tell(member, world, 'gift', jsonb_build_object('kind', kind, 'name', (select p.name from public.profiles p where p.id = u))); perform private.ping(world, 'gifts');
end $$;
create function public.open_gift(gift bigint) returns void language sql security definer set search_path = '' as $$ update public.group_gifts set opened_at = now() where id = gift and to_id = private.me() and opened_at is null $$;
-- Things people do in the world that are worth remembering. Moving about isn't one of them.
create function public.world_act(world uuid, kind text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.inside(world); begin
  perform private.pace('act', 30, 3600); if kind not in ('tree', 'lantern', 'photo', 'celebrate', 'campfire', 'cabin') then perform private.no('act', 'That can''t be done here.'); end if;
  if not exists (select 1 from public.world_activity a where a.expedition_id = world and a.actor_id = u and a.kind = world_act.kind and a.created_at > now() - interval '1 hour') then perform private.note(world, u, world_act.kind); perform private.ping(world, 'activity'); end if;
end $$;

/* ---------- friends, safety, data ---------- */
create function public.friend(person uuid, yes boolean default true) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := private.me(); x uuid := least(u, person); y uuid := greatest(u, person); f public.friendships; begin
  perform private.pace('friend', 40, 86400); select * into f from public.friendships where a = x and b = y;
  if not yes then delete from public.friendships where a = x and b = y; return 'none'; end if;
  if person = u or exists (select 1 from public.blocked_users where (user_id = person and blocked_id = u) or (user_id = u and blocked_id = person)) then perform private.no('friend', 'That person can''t be added.'); end if;
  if f.a is null then
    if not exists (select 1 from public.expedition_members m join public.expedition_members n using (expedition_id) where m.user_id = u and n.user_id = person) then perform private.no('friend', 'You can add people you share a world with.'); end if;
    insert into public.friendships values (x, y, u); perform private.tell(person, null, 'friend', jsonb_build_object('from', u, 'name', (select p.name from public.profiles p where p.id = u))); return 'asked';
  end if;
  if f.accepted_at is null and f.asked_by <> u then update public.friendships set accepted_at = now() where a = x and b = y; return 'friends'; end if;
  return case when f.accepted_at is null then 'asked' else 'friends' end;
end $$;
create function public.my_people() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'friends', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'state', case when f.accepted_at is not null then 'friends' when f.asked_by = private.me() then 'asked' else 'asks' end)), '[]') from public.friendships f join public.profiles p on p.id = case when f.a = private.me() then f.b else f.a end where private.me() in (f.a, f.b)),
    'blocked', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name)), '[]') from public.blocked_users b join public.profiles p on p.id = b.blocked_id where b.user_id = private.me()),
    'invitations', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'world', x.name, 'from', p.name)), '[]') from public.expedition_invitations i join public.expeditions x on x.id = i.expedition_id join public.profiles p on p.id = i.invited_by where i.invitee = private.me() and i.answered_at is null and i.revoked_at is null and i.expires_at > now())) $$;
create function public.invite_friend(world uuid, person uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.owner(world); begin
  perform private.pace('invite', 20, 86400); if not exists (select 1 from public.friendships where a = least(u, person) and b = greatest(u, person) and accepted_at is not null) or private.member(world, person) then perform private.no('friend', 'Pick a friend who isn''t here yet.'); end if;
  if exists (select 1 from public.expedition_invitations where expedition_id = world and invitee = person and answered_at is null and revoked_at is null and expires_at > now()) then return; end if;
  insert into public.expedition_invitations (expedition_id, invited_by, invitee, max_uses, expires_at) values (world, u, person, 1, now() + interval '14 days'); perform private.tell(person, null, 'invited', jsonb_build_object('world', (select x.name from public.expeditions x where x.id = world), 'name', (select p.name from public.profiles p where p.id = u)));
end $$;
create function public.decline_invitation(invitation uuid) returns void language sql security definer set search_path = '' as $$ update public.expedition_invitations set answered_at = now(), revoked_at = now() where id = invitation and invitee = private.me() and answered_at is null $$;
create function public.block(person uuid, yes boolean default true) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.me(); begin
  if person = u then perform private.no('self', 'That''s you.'); end if;
  if yes then insert into public.blocked_users values (u, person) on conflict do nothing; delete from public.friendships where a = least(u, person) and b = greatest(u, person); else delete from public.blocked_users where user_id = u and blocked_id = person; end if;
end $$;
create function public.report(kind text, reason text, person uuid default null, message bigint default null, world uuid default null) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare u uuid := private.me(); g public.group_messages; begin
  perform private.pace('report', 20, 86400);
  if message is not null then select * into g from public.group_messages where id = message; perform private.inside(g.expedition_id); person := g.author_id; world := g.expedition_id; end if;
  if world is not null then perform private.inside(world); end if;
  insert into public.user_reports (reporter_id, about_id, expedition_id, message_id, copy, kind, reason) values (u, person, world, message, g.body, kind, coalesce(nullif(private.clean(reason, 500), ''), 'No reason given'));
end $$;
create function public.my_notifications() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'world', n.expedition_id, 'where', x.name, 'kind', n.kind, 'detail', n.detail, 'read', n.read_at is not null, 'at', n.created_at) order by n.id desc), '[]') from (select * from public.notifications where user_id = private.me() order by id desc limit 60) n left join public.expeditions x on x.id = n.expedition_id $$;
create function public.read_notifications() returns void language sql security definer set search_path = '' as $$ update public.notifications set read_at = now() where user_id = private.me() and read_at is null $$;
create function public.export_my_data() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.me(); begin perform private.pace('export', 5, 3600); return jsonb_build_object('format', 'timberline-together-1', 'at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where id = u), 'preferences', (select to_jsonb(p) from public.user_preferences p where user_id = u),
    'worlds', public.my_worlds(), 'commitments', (select jsonb_agg(to_jsonb(a)) from public.goal_allocations a where user_id = u), 'savings', (select jsonb_agg(to_jsonb(c)) from public.contribution_events c where user_id = u),
    'messages', (select jsonb_agg(jsonb_build_object('world', expedition_id, 'text', body, 'at', created_at)) from public.group_messages where author_id = u), 'votes', (select jsonb_agg(to_jsonb(v)) from public.group_votes v where user_id = u),
    'gifts', (select jsonb_agg(to_jsonb(g)) from public.group_gifts g where u in (from_id, to_id)), 'people', public.my_people(), 'notifications', public.my_notifications(), 'devices', (select jsonb_agg(to_jsonb(d)) from public.device_sessions d where user_id = u)); end $$;
-- Deletes the account and everything only it owned. Worlds with other people in them pass to whoever joined first.
create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.me(); e record; heir uuid; begin
  for e in select m.expedition_id as id, x.owner_id from public.expedition_members m join public.expeditions x on x.id = m.expedition_id where m.user_id = u loop
    select user_id into heir from public.expedition_members where expedition_id = e.id and user_id <> u order by joined_at, slot limit 1;
    if heir is null then delete from public.expeditions where id = e.id; continue; end if;
    if e.owner_id = u then update public.expeditions set owner_id = heir, idem = null where id = e.id; perform private.tell(heir, e.id, 'organiser'); end if;
    update public.group_messages set body = '-', hidden_by = 'author' where expedition_id = e.id and author_id = u;
    perform private.remove(e.id, u); perform private.settle(e.id, heir); perform private.ping(e.id, 'members');
  end loop;
  update public.user_reports set copy = null where about_id = u; delete from private.rate where user_id = u; delete from auth.users where id = u;
end $$;

-- For whoever looks after the service, with the service key from a trusted machine. The app can't call these.
create function public.moderate(report uuid, action text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.user_reports; begin select * into r from public.user_reports where id = report;
  if action = 'remove' and r.message_id is not null then update public.group_messages set body = '-', hidden_by = 'moderator' where id = r.message_id; elsif action = 'suspend' and r.about_id is not null then update auth.users set banned_until = now() + interval '100 years' where id = r.about_id; elsif action <> 'dismiss' then raise exception 'unknown action'; end if;
  update public.user_reports set status = case when action = 'dismiss' then 'dismissed' else 'actioned' end where id = report; if r.expedition_id is not null then perform private.ping(r.expedition_id, 'messages'); end if; end $$;

/* ---------- who may call what ---------- */
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' loop
    if f.proname = 'moderate' then execute format('grant execute on function %s to service_role', f.sig); else execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;

/* ---------- live channels: only for members, never public ---------- */
create function private.may_listen(topic text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if topic = 'user:' || auth.uid() then return true; end if;
  if topic ~ '^world:[0-9a-f-]{36}$' then return private.member(substr(topic, 7)::uuid, auth.uid()); end if;
  return false;
end $$;
grant usage on schema private to authenticated;
grant execute on function private.may_listen(text) to authenticated;
create policy "members hear their world" on realtime.messages for select to authenticated using (private.may_listen((select realtime.topic())));
create policy "members move and wave" on realtime.messages for insert to authenticated with check (extension in ('broadcast', 'presence') and (select realtime.topic()) like 'world:%' and private.may_listen((select realtime.topic())));
