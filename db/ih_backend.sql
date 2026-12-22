-- iPhone Home ERP — cloud backend on the glasby-prints project
-- Isolated ih_* tables. Nothing here touches the prints-warehouse tables.

create table if not exists public.ih_shops (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'آيفون هوم',
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.ih_members (
  shop_id uuid not null references public.ih_shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);

create table if not exists public.ih_docs (
  shop_id uuid not null references public.ih_shops(id) on delete cascade,
  coll text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (shop_id, coll)
);

create index if not exists ih_members_user on public.ih_members(user_id);
create index if not exists ih_docs_shop on public.ih_docs(shop_id);

-- helpers (security definer: read membership without RLS recursion)
create or replace function public.ih_is_member(p_shop uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.ih_members m where m.shop_id = p_shop and m.user_id = auth.uid())
$$;

create or replace function public.ih_my_shop() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select m.shop_id from public.ih_members m where m.user_id = auth.uid() order by m.created_at limit 1
$$;

-- first sign-in of a brand new account: create its own shop, return the id
create or replace function public.ih_bootstrap(p_name text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select m.shop_id into v from public.ih_members m where m.user_id = auth.uid() order by m.created_at limit 1;
  if v is not null then return v; end if;
  insert into public.ih_shops(name, created_by)
  values (coalesce(nullif(btrim(p_name), ''), 'آيفون هوم'), auth.uid())
  returning id into v;
  insert into public.ih_members(shop_id, user_id, role) values (v, auth.uid(), 'owner');
  return v;
end $$;

alter table public.ih_shops enable row level security;
alter table public.ih_members enable row level security;
alter table public.ih_docs enable row level security;

drop policy if exists ih_shops_read on public.ih_shops;
create policy ih_shops_read on public.ih_shops for select using (public.ih_is_member(id));

drop policy if exists ih_shops_update on public.ih_shops;
create policy ih_shops_update on public.ih_shops for update using (public.ih_is_member(id)) with check (public.ih_is_member(id));

drop policy if exists ih_members_read on public.ih_members;
create policy ih_members_read on public.ih_members for select using (user_id = auth.uid() or public.ih_is_member(shop_id));

drop policy if exists ih_docs_rw on public.ih_docs;
create policy ih_docs_rw on public.ih_docs for all using (public.ih_is_member(shop_id)) with check (public.ih_is_member(shop_id));

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.ih_shops, public.ih_members, public.ih_docs to authenticated;
grant execute on function public.ih_is_member(uuid), public.ih_my_shop(), public.ih_bootstrap(text) to authenticated;

-- realtime for live multi-device sync
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ih_docs'
  ) then
    alter publication supabase_realtime add table public.ih_docs;
  end if;
end $$;

-- proof of isolation: counts of the prints-warehouse side (informational)
select 'ih_shops' as t, count(*) from public.ih_shops
union all select 'ih_members', count(*) from public.ih_members
union all select 'ih_docs', count(*) from public.ih_docs;
