begin;
alter table public.poll_rooms add column entry_closed boolean not null default false;
create index closed_room_round on public.poll_rooms(current_poll) where entry_closed;
create or replace function public.manage_quiz(action text,question uuid default null,grouped boolean default false,
 room uuid default null,poll uuid default null,seconds integer default null,changes boolean default false,
 automatic boolean default false,selected uuid[] default null,room_title text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s public.poll_rooms; result jsonb; candidate text; copy jsonb; actor uuid:=auth.uid();
begin
 if action in ('rooms','results') then
   perform public.manage_poll('resume',null);
   if action='rooms' then
     select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'name',r.room_title,
       'opened',r.opened_at,'size',r.step) order by r.opened_at desc),'[]') into result
     from public.poll_rooms r join public.live_polls p on p.id=r.current_poll and p.owner_id=actor
     where r.owner_id=actor and r.opened_at is not null and p.deadline<=clock_timestamp()
       and (r.ended or r.step=cardinality(r.ids) or r.expires<=clock_timestamp());
     return result;
   end if;
   select * into strict s from public.poll_rooms where id=room and owner_id=actor
     and opened_at is not null and (ended or step=cardinality(ids) or expires<=clock_timestamp());
   perform 1 from public.live_polls where id=s.current_poll and owner_id=actor
     and deadline<=clock_timestamp() for update;
   if not found then raise exception 'not closed'; end if;
   -- Adapt an in-memory row for the existing owner-only review, without reopening a room.
   if not s.grouped then s.result_ids:=array[s.current_poll]; end if;
   s.grouped:=true; s.ended:=true; s.ids:=s.ids[1:s.step]; s.label:=s.room_title;
   return public.group_review(s);
 end if;
 if action='close_entry' then
   perform public.manage_poll('resume',null);
   perform 1 from public.instructors where user_id=actor for update;
   update public.poll_rooms r set entry_closed=true
     where r.id=room and r.owner_id=actor and not r.ended;
   if not found then raise exception 'room unavailable'; end if;
   action:='status';
 end if;
 if action='start' then
   perform public.manage_poll('resume',null);
   perform 1 from public.instructors where user_id=actor for update;
   update public.poll_rooms r set room_title=coalesce(nullif(btrim(manage_quiz.room_title),''),r.room_title)
     where r.id=room and r.owner_id=actor and not r.ended and r.current_poll is null;
 end if;
 result:=public.manage_room(action,question,grouped,room,poll,seconds,changes,automatic,selected);
 if not result ? 'room' then return result; end if;
 select * into strict s from public.poll_rooms where id=(result->>'room')::uuid and owner_id=actor;
 if result ? 'prepared' and s.room_title is null then
   if not s.grouped then
     select jsonb_build_object('id',q.id,'prompt',q.prompt,'options',q.options,
       'correct_index',q.correct_index,'kind',q.kind,'course',q.course,'topic',q.topic)
     into strict copy from public.questions q where q.id=s.source_id and q.owner_id=actor;
   end if;
   for attempt in 1..32 loop
     candidate:=lpad(((('x'||left(gen_random_uuid()::text,8))::bit(32)::bigint)%1000000)::text,6,'0');
     begin
       update public.poll_rooms r set code=candidate, question_copy=copy,
         room_title=left(coalesce(nullif(s.label,''),nullif(copy->>'prompt',''),'Quiz'),80)
         where r.id=s.id returning * into s;
       exit;
     exception when unique_violation then
       if attempt=32 then raise; end if;
     end;
   end loop;
 end if;
 if result ? 'prepared' then
   result:=result||jsonb_build_object('code',s.code,'copy',s.question_copy);
 end if;
 return result||jsonb_build_object('title',s.room_title,'entry_closed',s.entry_closed);
end $$;
create or replace function public.join_room(code text) returns uuid language plpgsql security definer set search_path='' as $$
declare room uuid;
begin
 if exists(select from public.join_limits where misses>=120 and since>clock_timestamp()-interval '1 minute')
 then return null; end if;
 select s.id into room from public.poll_rooms s left join public.live_polls r on r.id=s.current_poll
 where s.code=upper(join_room.code) and not s.ended and not s.entry_closed and
 (s.expires>clock_timestamp() or s.automatic) and
 (r.id is null or r.deadline>clock_timestamp() or s.step<cardinality(s.ids));
 if room is null then
   insert into public.join_limits as l values(true,clock_timestamp(),1) on conflict(bucket)
   do update set since=case when l.since<=clock_timestamp()-interval '1 minute' then clock_timestamp() else l.since end,
     misses=case when l.since<=clock_timestamp()-interval '1 minute' then 1 else l.misses+1 end;
 end if;
 return room;
end $$;
create or replace function public.room_ballot(poll uuid,participant uuid,seen uuid default null,selection integer default null, reply text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.poll_rooms; result jsonb; r public.live_polls;
begin
 s:=public.advance_room(poll);
 if s.id is null or s.ended or s.expires<=clock_timestamp() or not exists(
   select from public.instructors where user_id=s.owner_id and active)
 then return jsonb_build_object('remaining',0,'waiting',false); end if;
 if participant is null then raise exception 'missing participant'; end if;
 if not exists(select from public.room_entries e where e.room_id=s.id and e.participant=room_ballot.participant) then
   -- Serialize first admission with the instructor's close operation.
   select * into strict s from public.poll_rooms where id=poll for share;
   if s.entry_closed then
     return jsonb_build_object('remaining',0,'waiting',false,'entry_closed',true);
   end if;
   if s.ended or s.expires<=clock_timestamp() then
     return jsonb_build_object('remaining',0,'waiting',false);
   end if;
   insert into public.room_entries values(s.id,participant) on conflict do nothing;
 end if;
 if s.current_poll is null then return jsonb_build_object('remaining',0,'waiting',true,'lobby',true); end if;
 if reply is not null then
   select * into strict r from public.live_polls where id=s.current_poll for share;
   if seen is distinct from r.id or cardinality(r.options)<>0 or selection is not null
      or clock_timestamp()>=r.deadline or reply !~ '[^[:space:]]' or length(reply)>500
   then raise exception 'invalid response'; end if;
   -- Zero is a receipt marker only. Empty options prohibit ordinary selections.
   insert into public.live_votes as v(poll_id,voter,choice,response)
    values(r.id,participant,0,reply)
    on conflict(poll_id,voter) do update set response=excluded.response
      where r.revisable and v.response<>excluded.response;
   if clock_timestamp()>=r.deadline then raise exception 'closed'; end if;
 end if;
 result:=public.respond_poll(s.current_poll,participant,
   case when seen=s.current_poll then selection end,coalesce(seen=s.current_poll,false));
 if (result->>'remaining')::numeric=0 then
   return jsonb_build_object('remaining',0,'waiting',true,'lobby',false);
 end if;
 return result || jsonb_build_object('round',s.current_poll,'waiting',false,'lobby',false,
    'position',s.step,'size',cardinality(s.ids));
end $$;
create or replace function public.respond_poll(poll uuid, participant uuid, selection integer default null, brief boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.live_polls; mine integer; result jsonb;
begin
 if participant is null then raise exception 'missing participant'; end if;
 if exists(select from public.poll_rooms s where s.current_poll=poll and s.entry_closed
    and not exists(select from public.room_entries e where e.room_id=s.id and e.participant=respond_poll.participant))
 then return jsonb_build_object('remaining',0,'entry_closed',true); end if;
 select * into r from public.live_polls where id=poll for share;
 if not found or r.deadline<=clock_timestamp() or not exists(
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
commit;
