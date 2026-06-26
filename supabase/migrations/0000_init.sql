-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Create Enum for Subscription Tiers
create type subscription_tier as enum ('free', 'pro', 'max', 'ultra');

-- PROFILES
create table profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  tier subscription_tier default 'free' not null,
  failed_payments_count int default 0 not null,
  monthly_prompt_count int default 0 not null,
  total_projects_count int default 0 not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- PROJECTS
create table projects (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  title text not null,
  last_accessed_at timestamp with time zone default timezone('utc'::text, now()) not null,
  is_archived boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- MESSAGES
create table messages (
  id uuid default uuid_generate_v4() primary key,
  project_id uuid references projects(id) on delete cascade not null,
  role text check (role in ('user', 'assistant')) not null,
  content jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- GENERATIONS
create table generations (
  id uuid default uuid_generate_v4() primary key,
  project_id uuid references projects(id) on delete cascade not null,
  message_id uuid references messages(id) on delete cascade not null,
  code text not null,
  version int not null,
  storage_path text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ASSETS
create table assets (
  id uuid default uuid_generate_v4() primary key,
  project_id uuid references projects(id) on delete cascade not null,
  storage_path text not null,
  original_name text not null,
  size_bytes int not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS POLICIES
alter table profiles enable row level security;
alter table projects enable row level security;
alter table messages enable row level security;
alter table generations enable row level security;
alter table assets enable row level security;

-- Profiles: Users can view/update their own profile
create policy "Users can view own profile" on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on profiles for insert with check (auth.uid() = id);

-- Projects: Users can CRUD their own projects
create policy "Users can view own projects" on projects for select using (auth.uid() = user_id);
create policy "Users can create own projects" on projects for insert with check (auth.uid() = user_id);
create policy "Users can update own projects" on projects for update using (auth.uid() = user_id);
create policy "Users can delete own projects" on projects for delete using (auth.uid() = user_id);

-- Messages: Access via project ownership
create policy "Users can view messages in own projects" on messages for select using (
  exists (select 1 from projects where projects.id = messages.project_id and projects.user_id = auth.uid())
);
create policy "Users can insert messages in own projects" on messages for insert with check (
  exists (select 1 from projects where projects.id = messages.project_id and projects.user_id = auth.uid())
);

-- Generations: Access via project ownership
create policy "Users can view generations in own projects" on generations for select using (
  exists (select 1 from projects where projects.id = generations.project_id and projects.user_id = auth.uid())
);
create policy "Users can insert generations in own projects" on generations for insert with check (
  exists (select 1 from projects where projects.id = generations.project_id and projects.user_id = auth.uid())
);

-- Assets: Access via project ownership
create policy "Users can view assets in own projects" on assets for select using (
  exists (select 1 from projects where projects.id = assets.project_id and projects.user_id = auth.uid())
);
create policy "Users can insert assets in own projects" on assets for insert with check (
  exists (select 1 from projects where projects.id = assets.project_id and projects.user_id = auth.uid())
);

-- Automatic Profile Creation Trigger
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id)
  values (new.id);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Automatic Updated_At Trigger
create or replace function update_modified_column()
returns trigger as $$
begin
    new.updated_at = now();
    return new; 
end;
$$ language 'plpgsql';

create trigger update_profiles_modtime before update on profiles for each row execute procedure update_modified_column();
create trigger update_projects_modtime before update on projects for each row execute procedure update_modified_column();
