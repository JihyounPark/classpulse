begin;
create table public.instructors (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true
);
alter table public.instructors enable row level security;
revoke all on public.instructors from public, anon, authenticated;
grant select on public.instructors to authenticated;
create policy own_approval on public.instructors for select to authenticated
using (active and user_id = (select auth.uid())
  and (select auth.jwt()->'app_metadata'->>'provider') = 'google');

create function public.valid_choices(choices text[]) returns boolean
language sql immutable strict set search_path = '' as $$
  select array_ndims(choices)=1 and cardinality(choices) between 2 and 100
    and (select count(distinct btrim(item)) from unnest(choices) item
      where item ~ '[^[:space:]]' and length(item)<=2000) = cardinality(choices)
$$;
create table public.questions (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references public.instructors(user_id),
  course text not null check(course ~ '[^[:space:]]' and length(course)<=200),
  topic text not null default '' check(length(topic)<=200),
  prompt text not null check(prompt ~ '[^[:space:]]' and length(prompt)<=10000),
  options text[] not null check(public.valid_choices(options)),
  created_at timestamptz not null default now()
);
create index questions_owner_created on public.questions(owner_id,created_at desc,id);
alter table public.questions enable row level security;
revoke all on public.questions from public, anon, authenticated;
grant select on public.questions to authenticated;
grant insert(id,course,topic,prompt,options) on public.questions to authenticated;
create policy read_own on public.questions for select to authenticated
using (owner_id = (select auth.uid()) and exists(select 1 from public.instructors));
create policy insert_own on public.questions for insert to authenticated
with check (owner_id = (select auth.uid()) and exists(select 1 from public.instructors));
commit;
