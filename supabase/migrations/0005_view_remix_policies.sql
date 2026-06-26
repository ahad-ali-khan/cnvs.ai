-- Enable public projects to have their view_count and remix_count updated by anyone
create policy "Anyone can increment view_count on public projects" on projects for update using (
  is_public = true
) with check (
  is_public = true
);
