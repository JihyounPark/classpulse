begin;
-- A random per-round URL grants only the live projection and one's own response.
create or replace function public.respond_poll(poll uuid, participant uuid, selection integer default null, brief boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.live_polls; mine integer; result jsonb;
begin
 if participant is null then raise exception 'missing participant'; end if;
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
revoke all on function public.respond_poll from public,anon,authenticated;
grant execute on function public.respond_poll to anon,authenticated;
commit;
