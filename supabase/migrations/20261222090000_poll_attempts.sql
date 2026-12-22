begin;
-- Reuse the existing per-room random browser ID. No student roster API.
create table public.room_entries (
 room_id uuid references public.poll_rooms(id) on delete cascade,
 participant uuid not null, primary key(room_id,participant)
);
alter table public.room_entries enable row level security;
revoke all on public.room_entries from public,anon,authenticated;

alter table public.live_polls add column answer_key integer,
 add column previous_poll uuid references public.live_polls(id),
 add column final_entries integer;

create function public.snapshot_poll_key() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.previous_poll is null then
   select correct_index into new.answer_key from public.questions
    where id=new.question_id and owner_id=new.owner_id and options=new.options and prompt=new.prompt;
 end if;
 return new;
end $$;
revoke all on function public.snapshot_poll_key from public,anon,authenticated;
create trigger snapshot_poll_key before insert on public.live_polls
 for each row execute function public.snapshot_poll_key();

-- Keep the existing room state machine private behind the owner-only RPC.
create function public.manage_room_core(action text,question uuid,grouped boolean,room uuid default null,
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
        automatic=manage_room_core.automatic and s.grouped,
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

revoke all on function public.manage_room_core from public,anon,authenticated;
create or replace function public.manage_room(action text,question uuid,grouped boolean,room uuid default null,
 poll uuid default null,seconds integer default null, changes boolean default false,
 automatic boolean default false, selected uuid[] default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.poll_rooms; r public.live_polls; result jsonb; fresh uuid;
 enrolled integer; history jsonb:='[]'; prior uuid; totals jsonb;
begin
 if action='retry' then
   perform 1 from public.instructors where user_id=auth.uid() for update;
   if public.manage_poll('resume',null) ? 'id' then raise exception 'already live'; end if;
   select * into strict s from public.poll_rooms where owner_id=auth.uid() and id=room
     and current_poll=poll and not ended and expires>clock_timestamp() for update;
   select * into strict r from public.live_polls where id=poll and owner_id=auth.uid()
     and deadline<=clock_timestamp() for update;
   update public.live_polls set final_entries=coalesce(final_entries,
     (select count(*) from public.room_entries where room_id=s.id)) where id=r.id;
   insert into public.live_polls(owner_id,question_id,prompt,options,revisable,deadline,previous_poll,answer_key)
    values(r.owner_id,r.question_id,r.prompt,r.options,r.revisable,
       clock_timestamp()+make_interval(secs=>s.duration),r.id,r.answer_key) returning id into fresh;
   update public.poll_rooms set current_poll=fresh,automatic=false,
     expires=clock_timestamp()+make_interval(secs=>s.duration)+interval '30 minutes' where id=s.id;
   action:='status';
 end if;
 result:=public.manage_room_core(action,question,grouped,room,poll,seconds,changes,automatic,selected);
 if not (result ? 'room') then return result; end if;
 select count(*) into enrolled from public.room_entries where room_id=(result->>'room')::uuid;
 if result ? 'id' then
   select * into strict r from public.live_polls where id=(result->>'id')::uuid and owner_id=auth.uid();
   if (result->>'remaining')::numeric=0 then
     update public.live_polls set final_entries=coalesce(final_entries,enrolled)
       where id=r.id returning final_entries into enrolled;
   end if;
   prior:=r.previous_poll;
   while prior is not null loop
     select coalesce(jsonb_object_agg(choice,n),'{}') into totals from
       (select choice,count(*) n from public.live_votes where poll_id=prior group by choice) votes;
     select jsonb_build_object('counts',totals,'participants',final_entries) || history,previous_poll
       into strict history,prior from public.live_polls where id=prior and owner_id=auth.uid();
   end loop;
   result:=result||jsonb_build_object('correct',r.answer_key,'history',history);
 end if;
 return result||jsonb_build_object('participants',enrolled);
end $$;
revoke all on function public.manage_room from public,anon,authenticated;
grant execute on function public.manage_room to authenticated;

create or replace function public.room_ballot(poll uuid,participant uuid,seen uuid default null,selection integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.poll_rooms; result jsonb;
begin
 s:=public.advance_room(poll);
 if s.id is null or s.ended or s.expires<=clock_timestamp() or not exists(
   select from public.instructors where user_id=s.owner_id and active)
 then return jsonb_build_object('remaining',0,'waiting',false); end if;
 if participant is null then raise exception 'missing participant'; end if;
 if not exists(select from public.room_entries e where e.room_id=s.id and e.participant=room_ballot.participant) then
   insert into public.room_entries values(s.id,participant) on conflict do nothing;
 end if;
 if s.current_poll is null then return jsonb_build_object('remaining',0,'waiting',true,'lobby',true); end if;
 result:=public.respond_poll(s.current_poll,participant,
   case when seen=s.current_poll then selection end,coalesce(seen=s.current_poll,false));
 if (result->>'remaining')::numeric=0 then
   return jsonb_build_object('remaining',0,'waiting',true,'lobby',false);
 end if;
 return result || jsonb_build_object('round',s.current_poll,'waiting',false,'lobby',false,
    'position',s.step,'size',cardinality(s.ids));
end $$;
commit;
