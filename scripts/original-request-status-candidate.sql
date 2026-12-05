-- Candidate only. Do not install until isolated authorization and recovery tests pass.
-- The exact request UUID belongs to the current authenticated actor, never a supplied user.
-- A positive receipt is evidence of commit; absence is NOT evidence of rollback.
create function gasbola_private.original_request_status(p_request uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $body$
declare
 actor uuid:=gasbola_private.workspace_read_actor();
 total_count bigint;
 confirmed_count bigint;
begin
 if p_request is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 select count(*), count(*) filter (where s.confirmed) into total_count,confirmed_count
 from (
  select (jsonb_typeof(r.result)='object') as confirmed
  from gasbola_private.identity_requests r where r.actor_id=actor and r.request_id=p_request
  union all
  select (jsonb_typeof(r.result)='object')
  from gasbola_private.attendance_requests r where r.actor_id=actor and r.request_id=p_request
  union all
  select (jsonb_typeof(r.result)='object')
  from gasbola_private.finance_requests r where r.actor_id=actor and r.request_id=p_request
 ) s;
 return jsonb_build_object('contract','GASBOLA_ORIGINAL_REQUEST_STATUS_V1','requestId',p_request,
 'status',case when total_count=1 and confirmed_count=1 then 'COMMITTED' when total_count>1 then 'AMBIGUOUS' else 'UNKNOWN' end);
end
$body$;
revoke all on function gasbola_private.original_request_status(uuid) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.original_request_status(uuid) to authenticated;
create function public.get_original_request_status(p_request uuid)
returns jsonb language sql stable security invoker set search_path=''
as $body$ select gasbola_private.original_request_status(p_request) $body$;
revoke all on function public.get_original_request_status(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_original_request_status(uuid) to authenticated;
