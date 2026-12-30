-- Wasl: tables, security rules and functions. Run once in Supabase > SQL Editor.
create table public.invites (
  email text primary key check (email = lower(email)),
  full_name text not null,
  role text not null default 'student' check (role in ('student','charity','admin','owner')),
  gender text check (gender in ('m','f')),
  level text check (level in ('student','graduate')),
  major text not null default '',
  check (role <> 'student' or (gender is not null and level is not null))
);
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('student','charity','admin','owner')),
  gender text check (gender in ('m','f')),
  level text check (level in ('student','graduate')),
  major text not null default '',
  active boolean not null default true
);
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references public.profiles on delete cascade,
  gender text not null check (gender in ('m','f')),
  kind text not null check (kind in ('update','grad','project','event')),
  body text not null default '' check (length(body) <= 3000),
  location text not null default '' check (length(location) <= 120),
  images text[] not null default '{}' check (cardinality(images) <= 6),
  file text,
  created_at timestamptz not null default now()
);
create table public.collaborators (
  post_id uuid references public.posts on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  primary key (post_id, user_id)
);
create table public.likes (
  post_id uuid references public.posts on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  primary key (post_id, user_id)
);
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  author uuid not null references public.profiles on delete cascade,
  body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles on delete cascade,
  title text not null, description text not null,
  type text not null check (type in ('org','field','teach','tech')),
  starts_at timestamptz not null, place text not null,
  map_url text not null default '' check (map_url = '' or map_url like 'https://%'),
  capacity int not null check (capacity > 0),
  points int not null check (points between 0 and 1000),
  level text not null default 'all' check (level in ('all','student','graduate')),
  gender text not null default 'all' check (gender in ('all','m','f')),
  images text[] not null default '{}',
  created_at timestamptz not null default now()
);
create table public.registrations (
  opportunity_id uuid references public.opportunities on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  attended boolean not null default false,
  primary key (opportunity_id, user_id)
);

-- the signed-in person's role and gender (null when disabled)
create function public.my_role() returns text language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() and active $$;
create function public.my_gender() returns text language sql stable security definer set search_path = public as
$$ select gender from profiles where id = auth.uid() and active $$;

create function public.is_staff() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(my_role() in ('admin','owner'), false) $$;

-- only invited emails can get an account
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare i invites;
begin
  select * into i from invites where email = lower(new.email);
  if not found then raise exception 'not invited'; end if;
  insert into profiles (id, email, full_name, role, gender, level, major)
  values (new.id, i.email, i.full_name, i.role, i.gender, i.level, i.major);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

alter table invites enable row level security;
alter table profiles enable row level security;
alter table posts enable row level security;
alter table collaborators enable row level security;
alter table likes enable row level security;
alter table comments enable row level security;
alter table opportunities enable row level security;
alter table registrations enable row level security;

create policy invites_read on invites for select to authenticated using (is_staff());
create policy invites_owner on invites for all to authenticated using (my_role() = 'owner') with check (my_role() = 'owner');
create policy profiles_read on profiles for select to authenticated using (
  id = auth.uid() or is_staff() or (role = 'student' and my_role() = 'student' and gender = my_gender()));
create policy profiles_admin on profiles for update to authenticated using (is_staff());
revoke update on profiles from anon, authenticated;
grant update (active, level, full_name, major) on profiles to authenticated;

-- names and majors belong to the owner; nobody else may touch the owner's account
create function public.guard_profile() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if my_role() is distinct from 'owner' and (old.role <> 'student' or new.full_name <> old.full_name or new.major <> old.major) then
    raise exception 'owner only';
  end if;
  return new;
end $$;
create trigger guard_profile before update on profiles for each row execute function public.guard_profile();

create policy posts_read on posts for select to authenticated using (
  is_staff() or (my_role() = 'student' and gender = my_gender()));
create policy posts_delete on posts for delete to authenticated using (
  is_staff() or (author = auth.uid() and my_role() = 'student'));
create policy collab_read on collaborators for select to authenticated using (exists (select 1 from posts p where p.id = post_id));
create policy likes_read on likes for select to authenticated using (exists (select 1 from posts p where p.id = post_id));
create policy likes_add on likes for insert to authenticated with check (
  user_id = auth.uid() and my_role() = 'student' and exists (select 1 from posts p where p.id = post_id));
create policy likes_del on likes for delete to authenticated using (user_id = auth.uid());
create policy comments_read on comments for select to authenticated using (exists (select 1 from posts p where p.id = post_id));
create policy comments_add on comments for insert to authenticated with check (
  author = auth.uid() and my_role() = 'student' and exists (select 1 from posts p where p.id = post_id));
create policy opp_read on opportunities for select to authenticated using (owner = auth.uid() or is_staff());
create policy opp_add on opportunities for insert to authenticated with check (owner = auth.uid() and my_role() in ('charity','owner'));

create function public.search_members(q text) returns table (id uuid, full_name text, email text) language sql stable security definer set search_path = public as
$$ select p.id, p.full_name, p.email from profiles p
   where p.role = 'student' and p.active and my_role() = 'student' and p.gender = my_gender() and p.id <> auth.uid()
     and (position(lower(trim(q)) in lower(p.full_name)) > 0 or position(lower(trim(q)) in p.email) > 0 or trim(q) = '')
   order by p.full_name limit 8 $$;

create function public.create_post(p_kind text, p_body text, p_location text, p_images text[], p_file text, p_collabs uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare g text := my_gender(); new_id uuid; prefix text := my_gender() || '/' || auth.uid() || '/%';
begin
  if my_role() is distinct from 'student' then raise exception 'not allowed'; end if;
  if exists (select 1 from unnest(coalesce(p_images,'{}') || array_remove(array[p_file], null)) x where x not like prefix) then raise exception 'bad file'; end if;
  if trim(coalesce(p_body,'')) = '' and cardinality(coalesce(p_images,'{}')) = 0 and p_file is null then raise exception 'empty'; end if;
  insert into posts (author, gender, kind, body, location, images, file)
  values (auth.uid(), g, p_kind, coalesce(p_body,''), coalesce(p_location,''), coalesce(p_images,'{}'), p_file) returning id into new_id;
  insert into collaborators (post_id, user_id)
  select new_id, id from profiles where id = any(p_collabs) and role = 'student' and active and gender = g and id <> auth.uid() limit 5;
  return new_id;
end $$;

create function public.respond_collab(post uuid, yes boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if my_role() is distinct from 'student' then raise exception 'not allowed'; end if;
  if yes then update collaborators set status = 'accepted' where post_id = post and user_id = auth.uid();
  else delete from collaborators where post_id = post and user_id = auth.uid(); end if;
end $$;

create function public.list_opportunities() returns table (
  id uuid, owner uuid, title text, description text, type text, starts_at timestamptz, place text, map_url text,
  capacity int, points int, level text, gender text, images text[], taken int, joined boolean, attended boolean)
language sql stable security definer set search_path = public as $$
  select o.id, o.owner, o.title, o.description, o.type, o.starts_at, o.place, o.map_url, o.capacity, o.points, o.level, o.gender, o.images,
    (select count(*)::int from registrations r where r.opportunity_id = o.id),
    mine.user_id is not null, coalesce(mine.attended, false)
  from opportunities o
  join profiles me on me.id = auth.uid() and me.active
  left join registrations mine on mine.opportunity_id = o.id and mine.user_id = me.id
  where me.role in ('admin','owner') or (me.role = 'charity' and o.owner = me.id)
     or (me.role = 'student' and o.gender in ('all', me.gender) and o.level in ('all', me.level))
  order by o.starts_at $$;

create function public.join_opportunity(opp uuid) returns void language plpgsql security definer set search_path = public as $$
declare o opportunities; me profiles;
begin
  select * into me from profiles where id = auth.uid() and active and role = 'student';
  if not found then raise exception 'not allowed'; end if;
  select * into o from opportunities where id = opp for update;  -- one signup at a time per opportunity
  if not found or o.gender not in ('all', me.gender) or o.level not in ('all', me.level) then raise exception 'not allowed'; end if;
  if (select count(*) from registrations where opportunity_id = opp) >= o.capacity then raise exception 'full'; end if;
  insert into registrations (opportunity_id, user_id) values (opp, me.id) on conflict do nothing;
end $$;

create function public.leave_opportunity(opp uuid) returns void language sql security definer set search_path = public as
$$ delete from registrations where opportunity_id = opp and user_id = auth.uid() and not attended $$;

create function public.registrants(opp uuid) returns table (id uuid, full_name text, email text, gender text, level text, attended boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.email, p.gender, p.level, r.attended from registrations r join profiles p on p.id = r.user_id
  where r.opportunity_id = opp and (my_role() = 'owner' or (my_role() = 'charity' and exists (select 1 from opportunities o where o.id = opp and o.owner = auth.uid()))) $$;

create function public.confirm_attendance(opp uuid, member uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(my_role() = 'owner' or (my_role() = 'charity' and exists (select 1 from opportunities where id = opp and owner = auth.uid())), false) then raise exception 'not allowed'; end if;
  update registrations set attended = true where opportunity_id = opp and user_id = member and not attended;
end $$;

-- students only ever see their own gender's board
create function public.leaderboard() returns table (id uuid, name text, points int) language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, coalesce(sum(o.points) filter (where r.attended), 0)::int
  from profiles p left join registrations r on r.user_id = p.id left join opportunities o on o.id = r.opportunity_id
  where p.role = 'student' and p.active and my_role() = 'student' and p.gender = my_gender()
  group by p.id, p.full_name order by 3 desc, 2 $$;

-- notifications: written only by the database itself
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  actor uuid references public.profiles on delete cascade,
  type text not null check (type in ('like','comment','points')),
  post_id uuid references public.posts on delete cascade,
  title text, points int,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table notifications enable row level security;
create policy notes_read on notifications for select to authenticated using (user_id = auth.uid());
create policy notes_mark on notifications for update to authenticated using (user_id = auth.uid());
revoke insert, update, delete on notifications from anon, authenticated;
grant update (read) on notifications to authenticated;

create function public.notify_post() returns trigger language plpgsql security definer set search_path = public as $$
declare who uuid := case when tg_table_name = 'likes' then (to_jsonb(new)->>'user_id')::uuid else (to_jsonb(new)->>'author')::uuid end;
begin
  insert into notifications (user_id, actor, type, post_id)
  select x.u, who, case when tg_table_name = 'likes' then 'like' else 'comment' end, new.post_id
  from (select author as u from posts where id = new.post_id
        union select user_id from collaborators where post_id = new.post_id and status = 'accepted') x
  where x.u <> who;
  return new;
end $$;
create trigger notify_like after insert on likes for each row execute function public.notify_post();
create trigger notify_comment after insert on comments for each row execute function public.notify_post();
create function public.unnotify_like() returns trigger language plpgsql security definer set search_path = public as
$$ begin delete from notifications where type = 'like' and post_id = old.post_id and actor = old.user_id; return old; end $$;
create trigger unnotify_like after delete on likes for each row execute function public.unnotify_like();
create function public.notify_points() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, type, title, points)
  select new.user_id, 'points', o.title, o.points from opportunities o where o.id = new.opportunity_id;
  return new;
end $$;
create trigger notify_points after update on registrations for each row
  when (new.attended and not old.attended) execute function public.notify_points();

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;

-- private file storage: media/<m|f|opp>/<user id>/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 3145728, array['image/jpeg','application/pdf']);
create policy media_read on storage.objects for select to authenticated using (bucket_id = 'media' and (
  public.is_staff() or ((storage.foldername(name))[1] = 'opp' and public.my_role() is not null)
  or (public.my_role() = 'student' and (storage.foldername(name))[1] = public.my_gender())));
create policy media_add on storage.objects for insert to authenticated with check (bucket_id = 'media'
  and (storage.foldername(name))[2] = auth.uid()::text and (
  (public.my_role() = 'student' and (storage.foldername(name))[1] = public.my_gender())
  or (public.my_role() in ('charity','owner') and (storage.foldername(name))[1] = 'opp')));
