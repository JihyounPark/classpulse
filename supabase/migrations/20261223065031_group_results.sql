begin;
-- Track the latest attempt per position. Earlier attempts remain linked by previous_poll.
alter table public.poll_rooms add column result_ids uuid[] not null default '{}';

create function public.track_group_poll() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.grouped and new.current_poll is distinct from old.current_poll then
   if old.current_poll is not null then
     update public.live_polls set final_entries=(
       select count(*) from public.room_entries where room_id=old.id
     ) where id=old.current_poll and owner_id=old.owner_id and final_entries is null;
   end if;
   new.result_ids[new.step]:=new.current_poll;
 end if;
 return new;
end $$;
revoke all on function public.track_group_poll from public,anon,authenticated;
create trigger track_group_poll before update of current_poll on public.poll_rooms
 for each row execute function public.track_group_poll();

-- Called only from the authenticated owner path below, after closing the room.
create function public.group_review(s public.poll_rooms) returns jsonb
language plpgsql set search_path='' as $$
declare
 r public.live_polls; item jsonb; items jsonb:='[]'; history jsonb;
 target uuid; totals jsonb; i integer;
begin
 if s.owner_id is distinct from auth.uid() or not s.grouped or not s.ended
    or s.step<>cardinality(s.ids) or s.result_ids[1] is null
    or s.result_ids[s.step] is distinct from s.current_poll
 then raise exception 'group unavailable'; end if;
 for i in 1..s.step loop
   target:=s.result_ids[i];
   if target is null then
     -- All clients slept through this position. No poll was ever opened.
     select jsonb_build_object('id',q.id,'question',q.id,'prompt',q.prompt,
       'options',q.options,'remaining',0,'counts','{}'::jsonb,'participants',0,
       'changes',false,'skipped',true) into strict item
     from public.questions q where q.owner_id=s.owner_id and q.id=s.ids[i];
   else
     item:=public.manage_poll('status',null,target);
     if (item->>'remaining')::numeric<>0 then raise exception 'still live'; end if;
     select * into strict r from public.live_polls where id=target
       and owner_id=s.owner_id and question_id=s.ids[i];
     history:='[]';
     while r.previous_poll is not null loop
       select * into strict r from public.live_polls where id=r.previous_poll
         and owner_id=s.owner_id and question_id=s.ids[i];
       select coalesce(jsonb_object_agg(choice,n),'{}') into totals from
         (select choice,count(*) n from public.live_votes where poll_id=r.id group by choice) votes;
       history:=jsonb_build_object('counts',totals,'participants',r.final_entries,
         'responses',public.poll_responses(r.id)) || history;
     end loop;
     select item || jsonb_build_object('participants',coalesce(p.final_entries,
         (select count(*) from public.room_entries where room_id=s.id)),
       'responses',public.poll_responses(p.id),'history',history,'correct',p.answer_key)
       into strict item from public.live_polls p where p.id=target and p.owner_id=s.owner_id;
   end if;
   items:=items || (item || jsonb_build_object('position',i,'size',s.step,
      'group_name',s.label,'session',s.id,'group_id',s.source_id));
 end loop;
 return jsonb_build_object('finished',true,'remaining',0,'room',s.id,'group_id',s.source_id,'review',items);
end $$;
revoke all on function public.group_review from public,anon,authenticated;

alter function public.manage_room(text,uuid,boolean,uuid,uuid,integer,boolean,boolean,uuid[]) rename to manage_room_live;
revoke all on function public.manage_room_live from public,anon,authenticated;
create function public.manage_room(action text,question uuid,grouped boolean,room uuid default null,
 poll uuid default null,seconds integer default null, changes boolean default false,
 automatic boolean default false, selected uuid[] default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.poll_rooms;
begin
 if action='review' or (action='resume' and grouped and room is not null) then
   -- Reuse the active instructor, provider and password checks.
   perform public.manage_poll('resume',null);
   perform 1 from public.instructors where user_id=auth.uid() for update;
   select * into strict s from public.poll_rooms where id=room and owner_id=auth.uid()
     and poll_rooms.grouped and source_id=question for update;
   if action='review' then
     if poll is distinct from s.current_poll or s.step<>cardinality(s.ids) then
       raise exception 'stale group';
     end if;
     if not s.ended then
       perform public.manage_room_live('finish',question,true,room,poll);
       select * into strict s from public.poll_rooms where id=room;
     end if;
   end if;
   if s.ended then return public.group_review(s); end if;
   return public.manage_room_live('status',question,true,room,s.current_poll);
 end if;
 return public.manage_room_live(action,question,grouped,room,poll,seconds,changes,automatic,selected);
end $$;
revoke all on function public.manage_room from public,anon,authenticated;
grant execute on function public.manage_room to authenticated;
commit;
