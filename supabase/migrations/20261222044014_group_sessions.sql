begin;
-- The link refers to one run, never to the reusable question group.
create table public.group_sessions (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.instructors(user_id),
 group_id uuid not null references public.question_groups(id),
 group_name text not null,
 question_ids uuid[] not null,
 position_index integer not null default 1,
 current_poll uuid not null unique references public.live_polls(id),
 duration integer not null check(duration between 1 and 86400),
 ended boolean not null default false
);
create unique index one_group_session on public.group_sessions(owner_id) where not ended;
alter table public.group_sessions enable row level security;
revoke all on public.group_sessions from public,anon,authenticated;

create function public.manage_group_poll(action text, question uuid, poll uuid default null,
 seconds integer default null, changes boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 s public.group_sessions;
 g public.question_groups;
 r public.live_polls;
 result jsonb;
 active jsonb;
begin
 -- Reuse the instructor authentication and active-round checks.
 perform 1 from public.instructors where user_id=actor for update;
 active:=public.manage_poll('resume',null);
 select * into s from public.group_sessions where owner_id=actor and not ended for update;
 if found then
   select * into strict r from public.live_polls where id=s.current_poll;
   if r.deadline<=clock_timestamp() and
     (s.position_index=cardinality(s.question_ids) or r.deadline+interval '30 minutes'<=clock_timestamp()) then
     update public.group_sessions set ended=true where id=s.id;
     if action in ('resume','start') then s.id:=null; end if;
   end if;
 end if;

 if action in ('resume','start') then
   if active ? 'id' and (active->>'id')::uuid is distinct from s.current_poll then
     return jsonb_build_object('blocked',true,'remaining',0);
   end if;
   if s.id is null then
     if action='resume' then return jsonb_build_object('idle',true); end if;
     select * into strict g from public.question_groups where id=question and owner_id=actor;
     result:=public.manage_poll('start',g.question_ids[1],null,seconds,changes);
     insert into public.group_sessions(owner_id,group_id,group_name,question_ids,current_poll,duration)
       values(actor,g.id,g.name,g.question_ids,(result->>'id')::uuid,seconds) returning * into s;
   end if;
 elsif action in ('next','finish') then
   if s.id is null or s.current_poll<>poll or poll is null or s.ended or r.deadline>clock_timestamp()
      or r.deadline+interval '30 minutes'<=clock_timestamp() or active ? 'id'
      or s.position_index>=cardinality(s.question_ids)
   then raise exception 'round unavailable'; end if;
   if action='finish' then
     update public.group_sessions set ended=true where id=s.id;
     return jsonb_build_object('finished',true,'remaining',0);
   end if;
   result:=public.manage_poll('start',s.question_ids[s.position_index+1],null,s.duration,r.revisable);
   update public.group_sessions set position_index=position_index+1,current_poll=(result->>'id')::uuid
     where id=s.id returning * into s;
 elsif action in ('close','status') then
   if s.id is null or poll is null then raise exception 'missing session'; end if;
   if action='close' and s.current_poll=poll then
     result:=public.manage_poll('close',null,poll);
   end if;
 else raise exception 'invalid action'; end if;
 if result is null then result:=public.manage_poll('status',null,s.current_poll); end if;
 return result || jsonb_build_object('session',s.id,'group_id',s.group_id,'group_name',s.group_name,
    'position',s.position_index,'size',cardinality(s.question_ids));
end $$;
revoke all on function public.manage_group_poll from public,anon,authenticated;
grant execute on function public.manage_group_poll to authenticated;

-- Reject delayed submissions from an earlier round; never reinterpret their option index.
create function public.group_ballot(poll uuid, participant uuid, seen uuid default null, selection integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s public.group_sessions;
 r public.live_polls;
 result jsonb;
begin
 select * into s from public.group_sessions where id=poll and not ended for share;
 if not found then return jsonb_build_object('remaining',0); end if;
 select * into strict r from public.live_polls where id=s.current_poll;
 if not exists(select from public.instructors where user_id=s.owner_id and active)
   or r.deadline+interval '30 minutes'<=clock_timestamp()
 then return jsonb_build_object('remaining',0); end if;
 result:=public.respond_poll(s.current_poll,participant,
   case when seen=s.current_poll then selection end, coalesce(seen=s.current_poll,false));
 if (result->>'remaining')::numeric=0 then
   return jsonb_build_object('remaining',0,'waiting',s.position_index<cardinality(s.question_ids));
 end if;
 return result || jsonb_build_object('round',s.current_poll,'waiting',false,
    'position',s.position_index,'size',cardinality(s.question_ids));
end $$;
revoke all on function public.group_ballot from public,anon,authenticated;
grant execute on function public.group_ballot to anon,authenticated;
commit;
