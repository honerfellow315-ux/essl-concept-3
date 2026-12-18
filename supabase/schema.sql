-- =====================================================================
-- ESSL website CMS — database schema (Supabase / Postgres)
-- Safe to run on an empty project. Mostly idempotent: re-running is fine.
-- Run this first, then supabase/seed.sql.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Core tables
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'editor' check (role in ('super_admin', 'editor')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.site_settings (
  key         text primary key,
  value       jsonb not null default '{}'::jsonb,
  updated_by  uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.pages (
  slug            text primary key,
  title           text not null,
  content         jsonb not null default '{}'::jsonb,
  seo_title       text,
  seo_description text,
  og_image        text,
  updated_by      uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.services (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  title           text not null,
  short           text not null default '',
  image           text,
  alt             text,
  intro           jsonb not null default '[]'::jsonb,     -- string[]
  includes        jsonb not null default '[]'::jsonb,     -- { title, text }[]
  why             jsonb not null default '[]'::jsonb,     -- string[]
  featured        boolean not null default false,
  sort_order      integer not null default 0,
  published       boolean not null default true,
  seo_title       text,
  seo_description text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.faqs (
  id          uuid primary key default gen_random_uuid(),
  scope       text not null default 'global' check (scope in ('global', 'service')),
  service_id  uuid references public.services(id) on delete cascade,
  question    text not null,
  answer      text not null,
  sort_order  integer not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint faqs_scope_service_chk check (
    (scope = 'service' and service_id is not null) or (scope = 'global' and service_id is null)
  )
);

create table if not exists public.people (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  role        text,
  bio         text,
  photo_url   text,
  sort_order  integer not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.csr_items (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  body        text,
  image_url   text,
  category    text,                                        -- charities | fundraising | environment | workplace
  sort_order  integer not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.accreditations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  note        text,
  logo_url    text,
  href        text,
  sort_order  integer not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.news_posts (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  title           text not null,
  excerpt         text,
  blocks          jsonb not null default '[]'::jsonb,      -- ArticleBlock[]
  image_url       text,
  status          text not null default 'draft' check (status in ('draft', 'published')),
  published_at    timestamptz,
  seo_title       text,
  seo_description text,
  author_id       uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.media (
  id          uuid primary key default gen_random_uuid(),
  bucket      text not null default 'media',
  path        text not null,
  url         text not null,
  name        text,
  alt         text,
  mime        text,
  size_bytes  bigint,
  width       integer,
  height      integer,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (bucket, path)
);

create sequence if not exists public.enquiry_ref_seq start 1001;

create table if not exists public.enquiries (
  id          uuid primary key default gen_random_uuid(),
  reference   text not null unique
              default ('ESSL-' || to_char(now(), 'YYMM') || '-' || nextval('public.enquiry_ref_seq')),
  kind        text not null default 'contact' check (kind in ('contact', 'quote')),
  name        text not null,
  email       text not null,
  phone       text,
  company     text,
  service     text,
  message     text,
  extra       jsonb not null default '{}'::jsonb,
  source_page text,
  status      text not null default 'new' check (status in ('new', 'in_progress', 'contacted', 'completed')),
  assigned_to uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.enquiry_notes (
  id           uuid primary key default gen_random_uuid(),
  enquiry_id   uuid not null references public.enquiries(id) on delete cascade,
  author_id    uuid references auth.users(id) on delete set null,
  author_email text,
  note         text not null,
  created_at   timestamptz not null default now()
);

create table if not exists public.coverage_areas (
  service     text not null check (service in ('manned_guarding', 'stewards', 'key_holding')),
  area_code   text not null,
  enabled     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (service, area_code)
);

create table if not exists public.redirects (
  id          uuid primary key default gen_random_uuid(),
  from_path   text not null unique check (from_path like '/%'),
  to_path     text not null,
  status_code integer not null default 301 check (status_code in (301, 302, 307, 308)),
  enabled     boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references auth.users(id) on delete set null,
  actor_email text,
  action      text not null,
  entity      text,
  entity_id   text,
  summary     text,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. Indexes
-- ---------------------------------------------------------------------
create index if not exists idx_services_sort        on public.services (sort_order);
create index if not exists idx_faqs_scope           on public.faqs (scope, sort_order);
create index if not exists idx_faqs_service         on public.faqs (service_id);
create index if not exists idx_people_sort          on public.people (sort_order);
create index if not exists idx_csr_category         on public.csr_items (category, sort_order);
create index if not exists idx_accred_sort          on public.accreditations (sort_order);
create index if not exists idx_news_status_date     on public.news_posts (status, published_at desc);
create index if not exists idx_media_created        on public.media (created_at desc);
create index if not exists idx_enquiries_status     on public.enquiries (status);
create index if not exists idx_enquiries_created    on public.enquiries (created_at desc);
create index if not exists idx_enquiries_kind       on public.enquiries (kind);
create index if not exists idx_enquiry_notes_enq    on public.enquiry_notes (enquiry_id, created_at);
create index if not exists idx_coverage_service     on public.coverage_areas (service, enabled);
create index if not exists idx_redirects_enabled    on public.redirects (enabled);
create index if not exists idx_activity_created     on public.activity_logs (created_at desc);
create index if not exists idx_activity_actor       on public.activity_logs (actor_id);

-- ---------------------------------------------------------------------
-- 3. Helper functions
-- ---------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active);
$$;

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_active and p.role = 'super_admin'
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.set_updated_by()
returns trigger
language plpgsql
as $$
begin
  new.updated_by = auth.uid();
  return new;
end;
$$;

-- Create a profile row for every new auth user. The very first user becomes super_admin.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  assigned_role text := 'editor';
begin
  if not exists (select 1 from public.profiles) then
    assigned_role := 'super_admin';
  end if;
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    assigned_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Role / active-state guard.
-- * Regular users can never change their own role, email or active flag.
-- * Service role / SQL editor (auth.uid() is null) is allowed through.
-- * The system must always keep at least one active super admin.
create or replace function public.profiles_guard()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  other_admins integer;
begin
  if tg_op = 'UPDATE' then
    if auth.uid() is not null and not public.is_super_admin() then
      if new.role is distinct from old.role
         or new.is_active is distinct from old.is_active
         or new.email is distinct from old.email
         or new.id is distinct from old.id then
        raise exception 'Only a super admin can change role, email or active status';
      end if;
    end if;
    if old.role = 'super_admin' and old.is_active
       and (new.role <> 'super_admin' or not new.is_active) then
      select count(*) into other_admins from public.profiles
       where role = 'super_admin' and is_active and id <> old.id;
      if other_admins = 0 then
        raise exception 'At least one active super admin must remain';
      end if;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if old.role = 'super_admin' and old.is_active then
      select count(*) into other_admins from public.profiles
       where role = 'super_admin' and is_active and id <> old.id;
      if other_admins = 0 then
        raise exception 'At least one active super admin must remain';
      end if;
    end if;
    return old;
  end if;
  return new;
end;
$$;

-- Fill actor details on activity logs automatically.
create or replace function public.activity_logs_fill_actor()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    new.actor_id := auth.uid();
    select email into new.actor_email from public.profiles where id = auth.uid();
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Triggers
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles','site_settings','pages','services','faqs','people','csr_items','accreditations',
    'news_posts','media','enquiries','coverage_areas','redirects'
  ] loop
    execute format('drop trigger if exists trg_%1$s_updated_at on public.%1$s', t);
    execute format(
      'create trigger trg_%1$s_updated_at before update on public.%1$s
         for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

drop trigger if exists trg_site_settings_updated_by on public.site_settings;
create trigger trg_site_settings_updated_by before insert or update on public.site_settings
  for each row execute function public.set_updated_by();

drop trigger if exists trg_pages_updated_by on public.pages;
create trigger trg_pages_updated_by before insert or update on public.pages
  for each row execute function public.set_updated_by();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard before update or delete on public.profiles
  for each row execute function public.profiles_guard();

drop trigger if exists trg_activity_fill_actor on public.activity_logs;
create trigger trg_activity_fill_actor before insert on public.activity_logs
  for each row execute function public.activity_logs_fill_actor();

-- ---------------------------------------------------------------------
-- 5. Row level security
-- ---------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.site_settings   enable row level security;
alter table public.pages           enable row level security;
alter table public.services        enable row level security;
alter table public.faqs            enable row level security;
alter table public.people          enable row level security;
alter table public.csr_items       enable row level security;
alter table public.accreditations  enable row level security;
alter table public.news_posts      enable row level security;
alter table public.media           enable row level security;
alter table public.enquiries       enable row level security;
alter table public.enquiry_notes   enable row level security;
alter table public.coverage_areas  enable row level security;
alter table public.redirects       enable row level security;
alter table public.activity_logs   enable row level security;

-- Wipe previously created policies so this file can be re-run safely.
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname from pg_policies
     where schemaname = 'public'
       and tablename in ('profiles','site_settings','pages','services','faqs','people','csr_items',
                         'accreditations','news_posts','media','enquiries','enquiry_notes',
                         'coverage_areas','redirects','activity_logs')
  loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- profiles --------------------------------------------------------------
create policy profiles_select_self_or_staff on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());
create policy profiles_update_self on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_super_admin_all on public.profiles
  for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- site_settings (public read, super admin write) -----------------------
create policy site_settings_public_read on public.site_settings
  for select to anon, authenticated using (true);
create policy site_settings_super_admin_write on public.site_settings
  for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- pages (public read, staff write) -------------------------------------
create policy pages_public_read on public.pages
  for select to anon, authenticated using (true);
create policy pages_staff_write on public.pages
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- content tables with a `published` flag --------------------------------
create policy services_public_read on public.services
  for select to anon using (published);
create policy services_staff_all on public.services
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy services_auth_read_published on public.services
  for select to authenticated using (published);

create policy faqs_public_read on public.faqs
  for select to anon using (published);
create policy faqs_staff_all on public.faqs
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy faqs_auth_read_published on public.faqs
  for select to authenticated using (published);

create policy people_public_read on public.people
  for select to anon using (published);
create policy people_staff_all on public.people
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy people_auth_read_published on public.people
  for select to authenticated using (published);

create policy csr_public_read on public.csr_items
  for select to anon using (published);
create policy csr_staff_all on public.csr_items
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy csr_auth_read_published on public.csr_items
  for select to authenticated using (published);

create policy accreditations_public_read on public.accreditations
  for select to anon using (published);
create policy accreditations_staff_all on public.accreditations
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy accreditations_auth_read_published on public.accreditations
  for select to authenticated using (published);

create policy news_public_read on public.news_posts
  for select to anon using (status = 'published' and (published_at is null or published_at <= now()));
create policy news_staff_all on public.news_posts
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy news_auth_read_published on public.news_posts
  for select to authenticated using (status = 'published' and (published_at is null or published_at <= now()));

-- media (public read, staff write) -------------------------------------
create policy media_public_read on public.media
  for select to anon, authenticated using (true);
create policy media_staff_write on public.media
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- enquiries: NO anonymous access. Public submissions go through a server
-- function that uses the service-role key (which bypasses RLS).
create policy enquiries_staff_select on public.enquiries
  for select to authenticated using (public.is_staff());
create policy enquiries_staff_update on public.enquiries
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy enquiries_super_admin_delete on public.enquiries
  for delete to authenticated using (public.is_super_admin());

create policy enquiry_notes_staff_select on public.enquiry_notes
  for select to authenticated using (public.is_staff());
create policy enquiry_notes_staff_insert on public.enquiry_notes
  for insert to authenticated with check (public.is_staff() and author_id = auth.uid());
create policy enquiry_notes_delete_own_or_admin on public.enquiry_notes
  for delete to authenticated using (public.is_super_admin() or (public.is_staff() and author_id = auth.uid()));

-- coverage_areas (public read, super admin write) ----------------------
create policy coverage_public_read on public.coverage_areas
  for select to anon, authenticated using (true);
create policy coverage_super_admin_write on public.coverage_areas
  for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- redirects (public read enabled rows, super admin everything) ---------
create policy redirects_public_read on public.redirects
  for select to anon using (enabled);
create policy redirects_super_admin_all on public.redirects
  for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- activity_logs: staff can insert, only super admin can read -----------
create policy activity_staff_insert on public.activity_logs
  for insert to authenticated with check (public.is_staff());
create policy activity_super_admin_select on public.activity_logs
  for select to authenticated using (public.is_super_admin());

-- ---------------------------------------------------------------------
-- 6. Dashboard statistics view (RLS of `enquiries` applies: staff only)
--    Columns: metric ('status' | 'kind' | 'day'), key, count
-- ---------------------------------------------------------------------
create or replace view public.public_enquiry_stats
with (security_invoker = true) as
  select 'status'::text as metric, status as key, count(*)::bigint as count
    from public.enquiries group by status
  union all
  select 'kind'::text, kind, count(*)::bigint
    from public.enquiries group by kind
  union all
  select 'day'::text, to_char(created_at at time zone 'Europe/London', 'YYYY-MM-DD'), count(*)::bigint
    from public.enquiries
   where created_at >= now() - interval '30 days'
   group by 2;

revoke all on public.public_enquiry_stats from anon;
grant select on public.public_enquiry_stats to authenticated;

-- ---------------------------------------------------------------------
-- 7. Storage bucket "media" (public read, staff write)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 8388608,
        array['image/jpeg','image/png','image/webp','image/svg+xml','application/pdf'])
on conflict (id) do update
  set public = true,
      file_size_limit = 8388608,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','image/svg+xml','application/pdf'];

drop policy if exists media_objects_public_read   on storage.objects;
drop policy if exists media_objects_staff_insert  on storage.objects;
drop policy if exists media_objects_staff_update  on storage.objects;
drop policy if exists media_objects_staff_delete  on storage.objects;

create policy media_objects_public_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'media');
create policy media_objects_staff_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_staff());
create policy media_objects_staff_update on storage.objects
  for update to authenticated using (bucket_id = 'media' and public.is_staff())
  with check (bucket_id = 'media' and public.is_staff());
create policy media_objects_staff_delete on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_staff());

-- ---------------------------------------------------------------------
-- 8. Table privileges (RLS above decides the rest)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.site_settings, public.pages, public.services, public.faqs, public.people,
                public.csr_items, public.accreditations, public.news_posts, public.media,
                public.coverage_areas, public.redirects to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on public.public_enquiry_stats from anon;
grant usage, select on all sequences in schema public to authenticated;
