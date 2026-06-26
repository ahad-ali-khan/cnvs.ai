-- Add missing name and avatar columns to profiles
alter table profiles add column if not exists full_name text;
alter table profiles add column if not exists avatar_url text;
