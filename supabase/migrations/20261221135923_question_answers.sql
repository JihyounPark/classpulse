begin;
alter table public.questions add column correct_index integer
  check (correct_index >= 0 and correct_index < cardinality(options));
grant insert(correct_index), update(course,topic,prompt,options,correct_index)
  on public.questions to authenticated;
create policy update_own on public.questions for update to authenticated
  using (owner_id = (select auth.uid()) and exists(select 1 from public.instructors))
  with check (owner_id = (select auth.uid()) and exists(select 1 from public.instructors));
commit;
