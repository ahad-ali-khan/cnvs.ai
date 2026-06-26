-- Add username column
alter table profiles add column if not exists username text unique;

-- Update trigger function
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, username, full_name, avatar_url)
  values (
    new.id,
    split_part(new.email, '@', 1), -- Default username from email
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

-- Enable public read access to profiles (for templates page)
-- Check if policy exists first to avoid error, or just drop and recreate
drop policy if exists "Public profiles are viewable by everyone" on profiles;
create policy "Public profiles are viewable by everyone"
  on profiles for select
  using ( true );

-- Update RLS for update (Users can update own profile)
drop policy if exists "Users can update own profile" on profiles;
create policy "Users can update own profile"
  on profiles for update
  using ( auth.uid() = id );

-- Backfill existing profiles (Best effort. Needs privilege to read auth.users)
-- Note: This might fail in some environments if executed by a user without access to auth.users.
-- Ideally run in Dashboard with service_role.
do $$
begin
  update profiles
  set username = split_part(users.email, '@', 1)
  from auth.users
  where profiles.id = users.id and profiles.username is null;
end $$;
