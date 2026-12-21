alter policy own_approval on public.instructors
using (active and user_id = (select auth.uid())
  and (select auth.jwt()->'app_metadata'->>'provider') = 'email'
  and (select auth.jwt()->'amr') @> '[{"method":"password"}]'::jsonb);
