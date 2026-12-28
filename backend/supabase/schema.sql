-- =====================================================================
-- Sithara Portfolio — Complete Supabase Database & Storage Schema
-- Run this once in: Supabase Dashboard -> SQL Editor -> New Query
-- =====================================================================

-- 1. Profile & Education (single row, id = 1)
create table if not exists public.profile (
  id int primary key default 1,
  brand_name text not null default 'SITHARA',
  first_name text not null,
  last_name text not null,
  full_name text not null,
  role text not null,
  badge text,
  availability text,
  location text,
  university text,
  degree text,
  education_period text,
  education_details text,
  bio text not null,
  about_intro text,
  email text,
  cv_url text,
  stats jsonb default '[]'::jsonb,
  services jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

-- 2. Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  badge text,
  title text not null,
  role_label text,
  short_desc text not null,
  summary text,
  categories text[] default '{}',
  tags text[] default '{}',
  highlights text[] default '{}',
  stack text[] default '{}',
  year text,
  featured boolean default false,
  confidential boolean default false,
  theme text default 'seesay',
  cover_image_url text,
  gallery_urls text[] default '{}',
  github_url text,
  live_url text,
  sort_order int default 0,
  created_at timestamptz default now()
);

-- 3. Skills
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  idx text default '01',
  category text not null,
  items text[] default '{}',
  sort_order int default 0
);

-- 4. Experience
create table if not exists public.experience (
  id uuid primary key default gen_random_uuid(),
  role text not null,
  company text not null,
  period text not null,
  summary text not null,
  sort_order int default 0
);

-- 5. Certificates
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  sort_order int default 0
);

-- 6. Social Links
create table if not exists public.social_links (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  url text not null,
  sort_order int default 0
);

-- 7. Contact Messages Inbox
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  is_read boolean default false,
  created_at timestamptz default now()
);

-- =====================================================================
-- Row Level Security (RLS)
-- =====================================================================
alter table public.profile enable row level security;
alter table public.projects enable row level security;
alter table public.skills enable row level security;
alter table public.experience enable row level security;
alter table public.certificates enable row level security;
alter table public.social_links enable row level security;
alter table public.contact_messages enable row level security;

-- Public read access for portfolio content
drop policy if exists "Public read profile" on public.profile;
create policy "Public read profile" on public.profile for select using (true);

drop policy if exists "Public read projects" on public.projects;
create policy "Public read projects" on public.projects for select using (true);

drop policy if exists "Public read skills" on public.skills;
create policy "Public read skills" on public.skills for select using (true);

drop policy if exists "Public read experience" on public.experience;
create policy "Public read experience" on public.experience for select using (true);

drop policy if exists "Public read certificates" on public.certificates;
create policy "Public read certificates" on public.certificates for select using (true);

drop policy if exists "Public read social_links" on public.social_links;
create policy "Public read social_links" on public.social_links for select using (true);

-- Public insert for contact form
drop policy if exists "Public insert contact_messages" on public.contact_messages;
create policy "Public insert contact_messages" on public.contact_messages for insert with check (true);

-- =====================================================================
-- Supabase Storage Buckets (Images & CV PDFs)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('portfolio-images', 'portfolio-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('resumes', 'resumes', true)
on conflict (id) do nothing;

drop policy if exists "Public read portfolio-images" on storage.objects;
create policy "Public read portfolio-images"
  on storage.objects for select
  using (bucket_id = 'portfolio-images');

drop policy if exists "Public read resumes" on storage.objects;
create policy "Public read resumes"
  on storage.objects for select
  using (bucket_id = 'resumes');
