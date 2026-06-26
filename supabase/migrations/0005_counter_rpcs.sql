-- Create RPC functions for atomic counter increments

-- Increment view count
create or replace function increment_view_count(project_id uuid)
returns void as $$
begin
  update projects
  set view_count = view_count + 1
  where id = project_id and is_public = true;
end;
$$ language plpgsql security definer;

-- Increment remix count
create or replace function increment_remix_count(project_id uuid)
returns void as $$
begin
  update projects
  set remix_count = remix_count + 1
  where id = project_id and is_public = true;
end;
$$ language plpgsql security definer;
