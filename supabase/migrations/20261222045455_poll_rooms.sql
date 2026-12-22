begin;
create table public.poll_rooms (
 id uuid primary key default gen_random_uuid(),
 code text unique not null default upper(left(replace(gen_random_uuid()::text,'-',''),10)),
 owner_id uuid not null references public.instructors(user_id),
 source_id uuid not null, grouped boolean not null, label text,
 expires timestamptz not null default clock_timestamp()+interval '2 hours',
 ids uuid[] not null, step integer not null default 1,
 current_poll uuid references public.live_polls(id),
 duration integer check(duration between 1 and 86400),
 automatic boolean not null default false, ended boolean not null default false
);
create unique index room_per_owner on public.poll_rooms(owner_id) where not ended;
create table public.join_limits (bucket boolean primary key, since timestamptz not null, misses integer not null);
alter table public.poll_rooms enable row level security;
alter table public.join_limits enable row level security;
revoke all on public.poll_rooms,public.join_limits from public,anon,authenticated;

-- Only the server advances a room. Anchor to the scheduled deadline even when
-- every tab was suspended. Recheck under a lock when several devices wake up.
create function public.advance_room(room uuid) returns public.poll_rooms
language plpgsql security definer set search_path='' as $$
declare s public.poll_rooms; r public.live_polls; stop_at timestamptz; target integer;
begin
 select * into s from public.poll_rooms where id=room;
 if s.ended or not s.automatic or s.current_poll is null or s.step>=cardinality(s.ids)
    or (select deadline from public.live_polls where id=s.current_poll)>clock_timestamp() then return s; end if;
 select * into s from public.poll_rooms where id=room for update;
 select * into r from public.live_polls where id=s.current_poll;
 if s.ended or not s.automatic or r.deadline>clock_timestamp() or s.step>=cardinality(s.ids) then return s; end if;
 target:=s.step+least(cardinality(s.ids)-s.step,1+floor(extract(epoch from clock_timestamp()-r.deadline)/s.duration))::integer;
 stop_at:=r.deadline+make_interval(secs=>(target-s.step)::double precision*s.duration);
 insert into public.live_polls(owner_id,question_id,prompt,options,revisable,deadline)
 select s.owner_id,id,prompt,options,r.revisable,stop_at from public.questions
 where owner_id=s.owner_id and id=s.ids[target] returning id into strict s.current_poll;
 update public.poll_rooms set step=target,current_poll=s.current_poll,expires=stop_at+interval '30 minutes'
 where id=s.id returning * into s;
 return s;
end $$;
revoke all on function public.advance_room from public,anon,authenticated;

create function public.manage_room(action text,question uuid,grouped boolean,room uuid default null,
 poll uuid default null,seconds integer default null, changes boolean default false,
 automatic boolean default false, selected uuid[] default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); s public.poll_rooms; r public.live_polls; available uuid[];
 title text; result jsonb; active jsonb;
begin
 perform 1 from public.instructors where user_id=actor for update;
 active:=public.manage_poll('resume',null);
 select * into s from public.poll_rooms where owner_id=actor and not ended;
 if found then
   s:=public.advance_room(s.id);
   select * into s from public.poll_rooms where id=s.id for update;
   select * into r from public.live_polls where id=s.current_poll;
 end if;
 if action='resume' then
   if active ? 'id' and s.current_poll is distinct from (active->>'id')::uuid then
     return jsonb_build_object('blocked',true,'remaining',0);
   end if;
   if s.id is not null and (s.expires<=clock_timestamp() or
      (r.deadline<=clock_timestamp() and s.step=cardinality(s.ids)) or
      (s.current_poll is null and (s.source_id<>question or s.grouped<>grouped))) then
     update public.poll_rooms set ended=true where id=s.id;
     s.id:=null;
   end if;
   if s.id is null then
     if grouped then
       select question_ids,name into strict available,title from public.question_groups where id=question and owner_id=actor;
     else
       select array[id] into strict available from public.questions where id=question and owner_id=actor;
     end if;
     insert into public.poll_rooms(owner_id,source_id,grouped,label,ids)
       values(actor,question,grouped,title,available) returning * into s;
   end if;
 elsif s.id is null or room is distinct from s.id then raise exception 'room unavailable';
 elsif action='start' then
   if s.current_poll is null then
     if s.expires<=clock_timestamp() or active ? 'id' then raise exception 'room unavailable'; end if;
     if s.grouped then
       select question_ids into strict available from public.question_groups where id=s.source_id and owner_id=actor;
       if selected is null or cardinality(selected)=0 or array_ndims(selected)<>1
         or array_lower(selected,1)<>1 or not(selected <@ available) or
         cardinality(selected)<>(select count(*) from public.questions where owner_id=actor and id=any(selected))
       then raise exception 'invalid selection'; end if;
       s.ids:=selected;
     end if;
     result:=public.manage_poll('start',s.ids[1],null,seconds,changes);
     update public.poll_rooms set current_poll=(result->>'id')::uuid,ids=s.ids,duration=seconds,
        automatic=manage_room.automatic and s.grouped,
        expires=clock_timestamp()+make_interval(secs=>seconds)+interval '30 minutes'
        where id=s.id returning * into s;
   end if;
 elsif action='next' then
   if poll is distinct from s.current_poll or poll is null or active ? 'id' or s.automatic
      or s.expires<=clock_timestamp() or r.deadline>clock_timestamp() or s.step>=cardinality(s.ids)
   then raise exception 'round unavailable'; end if;
   result:=public.manage_poll('start',s.ids[s.step+1],null,s.duration,r.revisable);
   update public.poll_rooms set current_poll=(result->>'id')::uuid,step=step+1,
      expires=clock_timestamp()+make_interval(secs=>s.duration)+interval '30 minutes'
      where id=s.id returning * into s;
 elsif action='close' and poll=s.current_poll then
   result:=public.manage_poll('close',null,poll);
   update public.poll_rooms set automatic=false,expires=clock_timestamp()+interval '30 minutes'
     where id=s.id returning * into s;
 elsif action='finish' then
   if poll is distinct from s.current_poll or r.deadline>clock_timestamp() then raise exception 'still open'; end if;
   update public.poll_rooms set ended=true where id=s.id;
   return jsonb_build_object('finished',true,'remaining',0);
 elsif action not in ('status','close') then raise exception 'invalid action';
 end if;
 if s.current_poll is null then
   return jsonb_build_object('prepared',true,'room',s.id,'code',s.code,'remaining',0);
 end if;
 result:=public.manage_poll('status',null,s.current_poll);
 return result || jsonb_build_object('room',s.id,'code',s.code,'automatic',s.automatic,
   'session',case when s.grouped then s.id end,'group_id',case when s.grouped then s.source_id end,
   'group_name',s.label,'position',s.step,'size',cardinality(s.ids));
end $$;
revoke all on function public.manage_room from public,anon,authenticated;
grant execute on function public.manage_room to authenticated;

create function public.join_room(code text) returns uuid language plpgsql security definer set search_path='' as $$
declare room uuid;
begin
 if exists(select from public.join_limits where misses>=120 and since>clock_timestamp()-interval '1 minute')
 then return null; end if;
 select s.id into room from public.poll_rooms s left join public.live_polls r on r.id=s.current_poll
 where s.code=upper(join_room.code) and not s.ended and
 (s.expires>clock_timestamp() or s.automatic) and
 (r.id is null or r.deadline>clock_timestamp() or s.step<cardinality(s.ids));
 if room is null then
   insert into public.join_limits as l values(true,clock_timestamp(),1) on conflict(bucket)
   do update set since=case when l.since<=clock_timestamp()-interval '1 minute' then clock_timestamp() else l.since end,
     misses=case when l.since<=clock_timestamp()-interval '1 minute' then 1 else l.misses+1 end;
 end if;
 return room;
end $$;
revoke all on function public.join_room from public,anon,authenticated;
grant execute on function public.join_room to anon,authenticated;

create function public.room_ballot(poll uuid,participant uuid,seen uuid default null,selection integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.poll_rooms; result jsonb;
begin
 s:=public.advance_room(poll);
 if s.id is null or s.ended or s.expires<=clock_timestamp() or not exists(
   select from public.instructors where user_id=s.owner_id and active)
 then return jsonb_build_object('remaining',0,'waiting',false); end if;
 if s.current_poll is null then return jsonb_build_object('remaining',0,'waiting',true,'lobby',true); end if;
 result:=public.respond_poll(s.current_poll,participant,
   case when seen=s.current_poll then selection end,coalesce(seen=s.current_poll,false));
 if (result->>'remaining')::numeric=0 then
   return jsonb_build_object('remaining',0,'waiting',s.step<cardinality(s.ids),'lobby',false);
 end if;
 return result || jsonb_build_object('round',s.current_poll,'waiting',false,'lobby',false,
    'position',s.step,'size',cardinality(s.ids));
end $$;
revoke all on function public.room_ballot from public,anon,authenticated;
grant execute on function public.room_ballot to anon,authenticated;
commit;
