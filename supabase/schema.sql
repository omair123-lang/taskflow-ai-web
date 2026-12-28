-- ============================================================================
-- TaskFlow AI - Supabase PostgreSQL Schema (100% Free Tier Compatible)
-- Run this entire file in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- Enable UUID extension if not already enabled
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES TABLE (linked to Supabase Auth users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  avatar_url text default '',
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  daily_goal integer not null default 5 check (daily_goal between 1 and 50),
  notifications_enabled boolean not null default true,
  ai_language text not null default 'english' check (ai_language in ('english', 'hinglish', 'hindi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 50),
  color text not null default '#0F766E',
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- ----------------------------------------------------------------------------
-- 3. TASKS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 240),
  description text not null default '',
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  tags text[] not null default '{}',
  due_date timestamptz,
  reminder_at timestamptz,
  recurrence text not null default 'none' check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  position integer not null default 0,
  is_archived boolean not null default false,
  is_trashed boolean not null default false,
  trashed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. SUBTASKS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  is_completed boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 5. INDEXES FOR FAST QUERIES
-- ----------------------------------------------------------------------------
create index if not exists idx_categories_user_id on public.categories (user_id);
create index if not exists idx_tasks_user_id on public.tasks (user_id);
create index if not exists idx_tasks_user_status on public.tasks (user_id, status) where not is_trashed;
create index if not exists idx_tasks_user_due_date on public.tasks (user_id, due_date) where not is_trashed and not is_archived;
create index if not exists idx_subtasks_task_id on public.subtasks (task_id);
create index if not exists idx_subtasks_user_id on public.subtasks (user_id);

-- ----------------------------------------------------------------------------
-- 6. UPDATED_AT TRIGGER FUNCTION
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists set_tasks_updated_at on public.tasks;
create trigger set_tasks_updated_at
  before update on public.tasks
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 7. AUTO-CREATE PROFILE + DEFAULT CATEGORIES ON SIGNUP
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'User'), '@', 1))
  )
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, color)
  values
    (new.id, 'Personal', '#0F766E'),
    (new.id, 'Work', '#2563EB'),
    (new.id, 'Study', '#D97706'),
    (new.id, 'Health', '#059669')
  on conflict (user_id, name) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) - STRICT USER ISOLATION
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tasks enable row level security;
alter table public.subtasks enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- Categories policies
drop policy if exists "Users can manage own categories" on public.categories;
create policy "Users can manage own categories"
  on public.categories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Ensure subtasks has updated_at on existing installations (safe idempotent migration)
alter table public.subtasks add column if not exists updated_at timestamptz not null default now();

drop trigger if exists set_subtasks_updated_at on public.subtasks;
create trigger set_subtasks_updated_at
  before update on public.subtasks
  for each row execute function public.handle_updated_at();

-- Tasks policies (strict ownership including optional category_id ownership check)
drop policy if exists "Users can manage own tasks" on public.tasks;
create policy "Users can manage own tasks"
  on public.tasks for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = auth.uid()
      )
    )
  );

-- Subtasks policies (strict ownership of both subtask and parent task)
drop policy if exists "Users can manage own subtasks" on public.subtasks;
create policy "Users can manage own subtasks"
  on public.subtasks for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 9. ENABLE REALTIME SUBSCRIPTIONS
-- ----------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.tasks;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.subtasks;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.categories;
exception when duplicate_object then null;
end $$;
