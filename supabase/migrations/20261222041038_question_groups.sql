begin;
-- Resolve membership under the caller's existing question RLS.
create function public.owns_group_questions(ids uuid[]) returns boolean
language sql stable security invoker set search_path='' as $$
  select cardinality(ids) = (select count(*) from public.questions where id=any(ids))
$$;
revoke all on function public.owns_group_questions from public,anon,authenticated;
grant execute on function public.owns_group_questions to authenticated;

create table public.question_groups (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references public.instructors(user_id),
  name text not null check(name ~ '[^[:space:]]' and length(name)<=100),
  question_ids uuid[] not null check(cardinality(question_ids)>0 and array_ndims(question_ids)=1),
  created_at timestamptz not null default now()
);
create unique index group_owner_name on public.question_groups(owner_id,lower(btrim(name)));
alter table public.question_groups enable row level security;
revoke all on public.question_groups from public,anon,authenticated;
grant select,insert(id,name,question_ids),update(name,question_ids) on public.question_groups to authenticated;
create policy own_groups on public.question_groups for all to authenticated
using (owner_id=(select auth.uid()) and exists(select from public.instructors))
with check (owner_id=(select auth.uid()) and exists(select from public.instructors)
  and public.owns_group_questions(question_ids));
commit;
