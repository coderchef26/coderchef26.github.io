-- Skills are derived from the work done in each job, never self-rated.
-- All affected tables were emptied on 2026-12-31, so columns can change freely.
-- Apply in the Supabase SQL editor for project coderchef-portfolio.

-- experience: real dates; year/state become derived in the app.
alter table public.experience
  drop column year,
  drop column state,
  add column start_date date not null,
  add column end_date date,
  add constraint experience_dates check (end_date is null or end_date >= start_date);

-- What was done in each job.
create table public.work_items (
  id text primary key default gen_random_uuid()::text,
  experience_id text not null references public.experience(id) on delete cascade,
  description text not null check (length(trim(description)) between 3 and 400),
  sort_order integer not null default 0
);
create index work_items_experience_idx on public.work_items (experience_id);

-- No hand-set proficiency anywhere.
alter table public.skills
  drop column level,
  drop column years,
  add column github_languages text[] not null default '{}';
alter table public.skill_domains drop column level;

-- Which skills each work item used.
create table public.work_item_skills (
  work_item_id text not null references public.work_items(id) on delete cascade,
  skill_id text not null references public.skills(id) on delete cascade,
  primary key (work_item_id, skill_id)
);
create index work_item_skills_skill_idx on public.work_item_skills (skill_id);

-- Public read, like the rest of the portfolio content; no anon writes.
alter table public.work_items enable row level security;
alter table public.work_item_skills enable row level security;
create policy "public read work_items" on public.work_items for select to anon, authenticated using (true);
create policy "public read work_item_skills" on public.work_item_skills for select to anon, authenticated using (true);

comment on table public.work_items is 'What was done in each job. Skills derive from these via work_item_skills.';
comment on table public.work_item_skills is 'Skills used by a work item. A skill''s standing is computed from these links and public GitHub repos.';
