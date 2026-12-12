(function generate(){
'use strict';
// CI only: emits rolled-back positive domain fixtures routed through the public journal.
// Original direct-RPC regression suite remains intact, including negative SQLSTATE assertions.
const fs=require('node:fs'),assert=require('node:assert/strict');
const specs=JSON.parse(fs.readFileSync('supabase/candidates/f01-server-recovery/rpc-contract.json','utf8')).rpcs;
const routes=new Set(specs.map(x=>x.name));
const quote=v=>"'"+v.replaceAll("'","''")+"'";
function defaultSql(f){
 if(f.val===null)return 'NULL';
 if(Array.isArray(f.val)&&f.val.length===0)return "'{}'::"+f.type;
 if(typeof f.val==='string')return quote(f.val);
 if(typeof f.val==='boolean'||typeof f.val==='number')return String(f.val);
 throw Error('Unexpected SQL default '+f.key);
}
const helper=`
CREATE SCHEMA zz_journal_test;
REVOKE ALL ON SCHEMA zz_journal_test FROM PUBLIC;
GRANT USAGE ON SCHEMA zz_journal_test TO authenticated;
-- Read the already committed result for old fixture assertions only; cannot execute a core RPC.
CREATE FUNCTION zz_journal_test.receipt(p_request uuid,p_identity boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE out jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NO_ACTOR'; END IF;
 IF p_identity THEN
  SELECT result INTO STRICT out FROM gasbola_private.identity_requests WHERE actor_id=auth.uid() AND request_id=p_request;
 ELSE
  SELECT result INTO STRICT out FROM gasbola_private.attendance_requests WHERE actor_id=auth.uid() AND request_id=p_request;
 END IF;
 IF jsonb_typeof(out) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'MISSING_RECEIPT'; END IF;
 RETURN out;
END $body$;
REVOKE ALL ON FUNCTION zz_journal_test.receipt(uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION zz_journal_test.receipt(uuid,boolean) TO authenticated;
CREATE FUNCTION zz_journal_test.call_route(p_rpc text,p_args jsonb,p_identity boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $body$
DECLARE j jsonb; req uuid:=(p_args->>'p_request')::uuid;
BEGIN
 j:=public.matchday_recovery_reserve(p_rpc,p_args);
 IF j->>'requestId' IS DISTINCT FROM req::text OR j->>'status' NOT IN ('PENDING','COMMITTED') THEN RAISE EXCEPTION 'RESERVE_FAILED % %',p_rpc,j; END IF;
 j:=public.matchday_recovery_execute(p_rpc,p_args);
 IF j->>'requestId' IS DISTINCT FROM req::text OR j->>'status' IS DISTINCT FROM 'COMMITTED' THEN RAISE EXCEPTION 'DISPATCH_FAILED % %',p_rpc,j; END IF;
 RETURN zz_journal_test.receipt(req,p_identity);
END $body$;
REVOKE ALL ON FUNCTION zz_journal_test.call_route(text,jsonb,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION zz_journal_test.call_route(text,jsonb,boolean) TO authenticated;
`+specs.map(s=>{
 const decl=s.fields.map(f=>f.key+' '+f.type+(f.optional?' DEFAULT '+defaultSql(f):'')).join(',');
 const args=s.fields.flatMap(f=>[quote(f.key),f.key]).join(',');
 return 'CREATE FUNCTION zz_journal_test.'+s.name+'('+decl+') RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=\'\' AS $body$ SELECT zz_journal_test.call_route('+quote(s.name)+',jsonb_build_object('+args+'),'+(s.name==='save_my_profile')+') $body$;\nREVOKE ALL ON FUNCTION zz_journal_test.'+s.name+'('+s.sig+') FROM PUBLIC,anon,authenticated,service_role;\nGRANT EXECUTE ON FUNCTION zz_journal_test.'+s.name+'('+s.sig+') TO authenticated;';
}).join('\n')+'\n';
const fixtures=[
 {name:'season_league_plan',clearPlan:true,expect:['save_club_season','save_club_season_plan']},
 {name:'competition_generation',expect:['save_club_season','save_club_season_plan','manage_club_season_entry','save_club_agenda_plan','generate_club_competition','manage_club_formation_draft']},
 {name:'competition_team_editor',stop:"then raise exception 'roster edit result'; end if;",expect:['edit_club_competition_teams']},
 {name:'fixture_schedule_editor',stop:"perform public.set_club_session_motm(c,z,d+1,v_played[1],gen_random_uuid(),rev);",expect:['edit_club_fixture_schedule','finalize_club_match','set_club_session_motm']},
 {name:'session_motm',expect:['manage_club_fixture_replacement','manage_club_matchday']},
 {name:'season_lifecycle_replacement',expect:['manage_club_season_absence','set_club_season_state']},
 {name:'season_core_enrollment',manual:true,expect:['add_manual_player_to_club_season']},
 {name:'agenda_core_save',expect:['save_club_agenda']},
 {name:'agenda_close_reopen',expect:['set_agenda_state']},
 {name:'external_match_results',expect:['record_club_external_match']}
];
const historyOnly=process.argv.includes('--suspended-external-history');
const covered=new Set();
for(const f of fixtures.filter(f=>!historyOnly||f.name==='external_match_results')){
 const src=fs.readFileSync('supabase/tests/'+f.name+'.sql','utf8');
 const at=src.indexOf('set local role authenticated;');assert.ok(at>0,f.name+' missing role boundary');
 const seed=src.slice(0,at);
 let body=src.slice(at);
 if(f.manual){const marker='-- Atomic roster+season enrollment and reserved keeper slots.';const off=src.indexOf(marker);assert.ok(off>0);body=src.slice(off+marker.length);}
 if(f.stop){const stop=body.indexOf(f.stop);assert.ok(stop>0,f.name+' missing stop');body=body.slice(0,stop+f.stop.length)+'\nend $$;\n';}
 else {const stop=body.indexOf('end $$;');assert.ok(stop>0,f.name+' missing block boundary');body=body.slice(0,stop+'end $$;'.length);}
 if(f.clearPlan){
  const marker=" if r->>'count' is distinct from '5' or r->>'revision' is distinct from '2' then raise exception 'custom count failed'; end if;";
  assert.ok(body.includes(marker),'season clear fixture drift');
  body=body.replace(marker,marker+`
 -- Existing editable season and actor, actual journal route, no new fixture accounts.
 req:=gen_random_uuid();
 r:=public.save_club_season_plan(c,s,req,2,null,null,null,null,null,null,null,null);
 if r->>'revision' is distinct from '3' or r->>'teams' is not null or r->>'days' is not null or r->>'preparation' is not null then raise exception 'JOURNAL_CLEAR_RESULT_INVALID'; end if;
 if public.save_club_season_plan(c,s,req,2,null,null,null,null,null,null,null,null) is distinct from r then raise exception 'JOURNAL_CLEAR_REPLAY_INVALID'; end if;
 if not exists(select 1 from public.club_seasons where id=s and club_id=c and name='League' and revision=3 and plan_teams is null and plan_days is null and team_preparation is null) then raise exception 'JOURNAL_CLEAR_PARENT_INVALID'; end if;
 perform public.save_club_season_plan(c,s,gen_random_uuid(),3,3,20,6,'LEAGUE_TABLE',2,days,'Arena',prep);
 if not exists(select 1 from public.club_seasons where id=s and club_id=c and revision=4 and plan_teams=3) then raise exception 'JOURNAL_CLEAR_REPLAN_INVALID'; end if;
 `);
 }
 // Original negatives are checked by the unchanged direct suite; journal negatives are in journal/test.sql.
 body=body.split('\n').filter(line=>!/^\s*begin perform .*exception when .*end;\s*$/i.test(line)).join('\n');
 body=body.replace(/select set_config\('request.jwt.claim.sub','([a-f0-9-]+)',true\);/gi,(_,uid)=>"select set_config('request.jwt.claim.sub','"+uid+"',true);\nselect set_config('request.jwt.claims',jsonb_build_object('sub','"+uid+"','session_id',md5('journal-ci-session:"+uid+"')::uuid,'is_anonymous',false)::text,true);");
 body=body.replace(/\bpublic\.([a-z_]+)\(/g,(m,n)=>routes.has(n)?'zz_journal_test.'+n+'(':m);
 for(const rpc of f.expect){assert.ok(body.includes('zz_journal_test.'+rpc+'('),f.name+' missing '+rpc);covered.add(rpc);}
 const expected=f.expect.map(quote).join(',');
 process.stdout.write(seed+helper+
 "INSERT INTO auth.sessions(id,user_id,not_after) SELECT md5('journal-ci-session:'||id::text)::uuid,id,now()+interval '1 hour' FROM auth.users;\n"+
 body+"\nRESET ROLE;\nDO $body$ DECLARE rpc text; BEGIN FOREACH rpc IN ARRAY ARRAY["+expected+"] LOOP IF NOT EXISTS(SELECT 1 FROM gasbola_private.matchday_recovery_journal WHERE rpc_name=rpc AND status='COMMITTED') THEN RAISE EXCEPTION 'MISSING_COMMITTED_ROUTE %',rpc; END IF; END LOOP; END $body$;\nSELECT "+quote('JOURNAL_POSITIVE_PASS '+f.name)+" AS result;\n"+(historyOnly?fs.readFileSync('supabase/candidates/canonical-club-lifecycle/history-existing-external-assertions.sql','utf8')+"\n":"")+"ROLLBACK;\n");
}
const already=['save_my_profile','manage_club_manual_roster','set_agenda_attendance'];
if(historyOnly)assert.deepEqual([...covered],['record_club_external_match']);
else {
 assert.deepEqual([...new Set([...covered,...already])].sort(),[...routes].sort(),'existing RPC positive coverage inventory');
 process.stdout.write("SELECT 'JOURNAL_EXISTING_RPC_POSITIVE_COVERAGE_21_PASS' AS result;\n");
}
})();
