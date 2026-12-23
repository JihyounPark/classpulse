begin;
alter table public.poll_rooms add column room_title text check(char_length(room_title) between 1 and 80),
  add column opened_at timestamptz, add column question_copy jsonb;
create index quiz_rooms_by_owner on public.poll_rooms(owner_id,opened_at desc) where opened_at is not null;

-- Freeze single-question content when preparing the room, before students join.
-- The live poll is not visible to students until this transaction commits.
create function public.quiz_snapshot() returns trigger language plpgsql set search_path='' as $$
begin
 if old.current_poll is null and new.current_poll is not null then
   new.opened_at:=clock_timestamp();
   if not new.grouped and new.question_copy is not null then
     update public.live_polls set prompt=new.question_copy->>'prompt',
       options=array(select jsonb_array_elements_text(new.question_copy->'options')),
       answer_key=(new.question_copy->>'correct_index')::integer
       where id=new.current_poll and owner_id=new.owner_id and question_id=new.source_id;
     if not found then raise exception 'invalid room'; end if;
   end if;
 end if;
 return new;
end $$;
revoke all on function public.quiz_snapshot from public,anon,authenticated;
create trigger quiz_snapshot before update of current_poll on public.poll_rooms
 for each row execute function public.quiz_snapshot();

-- Existing ten-character invitations stay valid. Only the new client requests short codes.
create function public.manage_quiz(action text,question uuid default null,grouped boolean default false,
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
 return result||jsonb_build_object('title',s.room_title);
end $$;
revoke all on function public.manage_quiz from public,anon,authenticated;
grant execute on function public.manage_quiz to authenticated;
commit;
