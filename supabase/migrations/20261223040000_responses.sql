begin;
alter table public.questions add column kind text not null default 'choice',
 drop constraint questions_options_check,
 add constraint question_format check (
   (kind='choice' and public.valid_choices(options)) or
   (kind='text' and cardinality(options)=0 and correct_index is null) or
   (kind='scale' and options=array['전혀 그렇지 않다','그렇지 않다','보통이다','그렇다','매우 그렇다'] and correct_index is null)
 );
grant insert(kind),update(kind) on public.questions to authenticated;
alter table public.live_votes add column response text;
-- Only the authenticated owner RPC below may retrieve text, without voter IDs.
create function public.poll_responses(target uuid) returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(response order by voter),'[]'::jsonb)
 from public.live_votes where poll_id=target and response is not null
$$;
revoke all on function public.poll_responses from public,anon,authenticated;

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
     select jsonb_build_object('counts',totals,'participants',final_entries,'responses',public.poll_responses(prior)) || history,previous_poll
       into strict history,prior from public.live_polls where id=prior and owner_id=auth.uid();
   end loop;
   result:=result||jsonb_build_object('responses',public.poll_responses(r.id),'correct',r.answer_key,'history',history);
 end if;
 return result||jsonb_build_object('participants',enrolled);
end $$;
revoke all on function public.manage_room from public,anon,authenticated;
grant execute on function public.manage_room to authenticated;

drop function public.room_ballot(uuid,uuid,uuid,integer);
create function public.room_ballot(poll uuid,participant uuid,seen uuid default null,selection integer default null, reply text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.poll_rooms; result jsonb; r public.live_polls;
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
revoke all on function public.room_ballot from public,anon,authenticated;
grant execute on function public.room_ballot to anon,authenticated;
commit;
