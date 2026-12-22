begin;
create table public.live_polls (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.instructors(user_id),
 question_id uuid not null references public.questions(id),
 prompt text not null, options text[] not null,
 revisable boolean not null, deadline timestamptz not null
);
create index live_owner on public.live_polls(owner_id,deadline desc);
create table public.live_votes (
 poll_id uuid references public.live_polls(id),
 voter uuid, choice integer not null,
 primary key(poll_id,voter)
);
alter table public.live_votes enable row level security;
alter table public.live_polls enable row level security;
revoke all on public.live_votes,public.live_polls from public,anon,authenticated;

-- Only the owner controls a poll. Snapshot the question without any answer key.
create function public.manage_poll(action text, question uuid, poll uuid default null,
 seconds integer default null, changes boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid := auth.uid();
 r public.live_polls;
 totals jsonb;
 observed timestamptz;
begin
 if not exists(select from public.instructors i where i.user_id=uid and i.active
   and auth.jwt()->'app_metadata'->>'provider'='email'
   and auth.jwt()->'amr' @> '[{"method":"password"}]'::jsonb)
 then raise exception 'denied'; end if;
 if action='start' then
   if seconds is null or seconds not between 1 and 86400 then raise exception 'invalid duration'; end if;
   perform 1 from public.instructors where user_id=uid for update;
   select * into r from public.live_polls where owner_id=uid and deadline>clock_timestamp() order by deadline desc limit 1;
   if not found then
     insert into public.live_polls(owner_id,question_id,prompt,options,revisable,deadline)
       select uid,id,prompt,options,changes,clock_timestamp()+make_interval(secs=>seconds)
       from public.questions where id=question and owner_id=uid returning * into strict r;
   end if;
 elsif action='resume' then
   select * into r from public.live_polls where owner_id=uid and deadline>clock_timestamp() order by deadline desc limit 1;
   if not found then return jsonb_build_object('idle',true); end if;
 elsif action='close' then
   update public.live_polls set deadline=least(deadline,clock_timestamp())
    where owner_id=uid and id=poll returning * into strict r;
 elsif action='status' then
   select * into strict r from public.live_polls where owner_id=uid and id=poll;
 else raise exception 'invalid action'; end if;
 -- Wait for in-flight submissions before final count.
 observed:=clock_timestamp();
 if r.deadline<=observed then
   perform 1 from public.live_polls where id=r.id for update;
 end if;
 select jsonb_object_agg(choice,n) into totals from
 (select choice,count(*) n from public.live_votes where poll_id=r.id group by choice) v;
 return jsonb_build_object('id',r.id,'question',r.question_id,'prompt',r.prompt,'options',r.options,
 'changes',r.revisable,'remaining',greatest(0,extract(epoch from r.deadline-observed)),
 'counts',coalesce(totals,'{}'::jsonb));
end $$;
revoke all on function public.manage_poll from public,anon,authenticated;
grant execute on function public.manage_poll to authenticated;

-- A random per-round URL grants only the live projection and one's own response.
create function public.respond_poll(poll uuid, participant uuid, selection integer default null, brief boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.live_polls; mine integer; result jsonb;
begin
 if participant is null then raise exception 'missing participant'; end if;
 select * into r from public.live_polls where id=poll for share;
 if not found or r.owner_id is distinct from auth.uid()
   or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'email'
   or (auth.jwt()->'amr' @> '[{"method":"password"}]'::jsonb) is not true
   or r.deadline<=clock_timestamp() or not exists(
   select from public.instructors where user_id=r.owner_id and active)
 then return jsonb_build_object('remaining',0); end if;
 if selection is not null then
   if selection<0 or selection>=cardinality(r.options) then raise exception 'invalid choice'; end if;
   insert into public.live_votes as v values(poll,participant,selection)
    on conflict(poll_id,voter) do update set choice=excluded.choice
    where r.revisable and v.choice<>excluded.choice;
   if clock_timestamp()>=r.deadline then raise exception 'closed'; end if;
 end if;
 select choice into mine from public.live_votes where poll_id=poll and voter=participant;
 result:=jsonb_build_object('remaining',greatest(0,extract(epoch from r.deadline-clock_timestamp())),
   'mine',mine,'changes',r.revisable);
 if not brief then result:=result||jsonb_build_object('prompt',r.prompt,'options',r.options); end if;
 return result;
end $$;
revoke all on function public.respond_poll from public,anon,authenticated;
grant execute on function public.respond_poll to authenticated;
commit;
