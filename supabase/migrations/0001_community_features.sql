-- Add Community Columns to Projects
alter table projects add column is_public boolean default false not null;
alter table projects add column remix_count int default 0 not null;
alter table projects add column view_count int default 0 not null;
alter table projects add column forked_from uuid references projects(id) on delete set null;

-- Update RLS Policies for Public Access

-- Projects
create policy "Anyone can view public projects" on projects for select using (is_public = true);

-- Messages
create policy "Anyone can view messages in public projects" on messages for select using (
  exists (select 1 from projects where projects.id = messages.project_id and projects.is_public = true)
);

-- Generations
create policy "Anyone can view generations in public projects" on generations for select using (
  exists (select 1 from projects where projects.id = generations.project_id and projects.is_public = true)
);

-- Assets
create policy "Anyone can view assets in public projects" on assets for select using (
  exists (select 1 from projects where projects.id = assets.project_id and projects.is_public = true)
);
