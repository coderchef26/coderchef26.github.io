-- Resume generator (spec: docs/superpowers/specs/2027-01-01-resume-generator-design.md)
--
-- 1. Role details on experience. Null = unknown, never displayed.
-- 2. resume_versions rebuilt as rules that pick roles (it held no rows).
-- 3. Launch versions and the role details the owner confirmed (1 Jan 2027).

alter table public.experience
  add column employment_type text
    check (employment_type in ('full_time','part_time','contract','freelance','casual','voluntary')),
  add column arrangement text
    check (arrangement in ('onsite','hybrid','remote')),
  add column location text,
  add column kind text;

drop table public.resume_versions;

create table public.resume_versions (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  label text not null check (length(trim(label)) between 1 and 60),
  headline text,
  summary text,
  employment_types text[],
  kinds text[],
  exclude_experience text[] not null default '{}',
  exclude_work_items text[] not null default '{}',
  include_projects boolean not null default false,
  published boolean not null default false,
  sort_order integer not null default 0,
  issued_at date not null default current_date
);

alter table public.resume_versions enable row level security;
create policy "public read published" on public.resume_versions
  for select to anon using (published);

insert into public.resume_versions
  (slug, label, employment_types, kinds, include_projects, published, sort_order)
values
  ('software-engineer', 'Software Engineer',
   array['full_time','part_time','contract','freelance','casual'],
   array['software','web'], false, true, 1),
  ('full-profile', 'Full profile', null, null, true, true, 2);

update public.experience set arrangement = 'hybrid'
  where id in ('crv-software-engineer', 'crv-analyst-programmer');
update public.experience set arrangement = 'remote', employment_type = 'freelance'
  where id = 'azmara-labs';
update public.experience set arrangement = 'remote' where id = 'bupa-care-nz';
update public.experience set employment_type = 'part_time' where id = 'pride-lands';
