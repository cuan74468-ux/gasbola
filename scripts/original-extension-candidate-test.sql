-- Synthetic data only. Execute after receipt candidate and extension on disposable PostgreSQL.
begin;
set local plpgsql.check_asserts=on;
create function pg_temp.k(n integer) returns uuid language sql immutable as $$ select ('43700000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.actor(n integer) returns void language plpgsql as $$
begin
 perform set_config('request.jwt.claim.sub',pg_temp.k(n)::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.k(n),'session_id',pg_temp.k(100+n),'is_anonymous',false)::text,true);
end $$;
insert into auth.users(id,aud,role,email,is_anonymous) select pg_temp.k(n),'authenticated','authenticated','extension-'||n||'@example.invalid',false from generate_series(1,8) n;
insert into auth.sessions(id,user_id,not_after) select pg_temp.k(100+n),pg_temp.k(n),now()+interval '1 hour' from generate_series(1,8) n;
insert into public.profiles(user_id,display_name) select pg_temp.k(n),'Synthetic '||n from generate_series(1,8) n;
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values
(pg_temp.k(201),'Club A','FUTSAL','APPROVED','REGULAR','CLOSED'),
(pg_temp.k(202),'Club B','FUTSAL','APPROVED','REGULAR','CLOSED'),
(pg_temp.k(203),'Demo','FUTSAL','APPROVED','DEMO','CLOSED'),
(pg_temp.k(204),'Pending','FUTSAL','PENDING','REGULAR','CLOSED');
insert into public.club_memberships(id,club_id,user_id,role,status) values
(pg_temp.k(301),pg_temp.k(201),pg_temp.k(1),'OWNER','APPROVED'),
(pg_temp.k(302),pg_temp.k(202),pg_temp.k(2),'OWNER','APPROVED'),
(pg_temp.k(303),pg_temp.k(201),pg_temp.k(3),'MEMBER','APPROVED'),
(pg_temp.k(304),pg_temp.k(201),pg_temp.k(4),'TREASURER','APPROVED'),
(pg_temp.k(305),pg_temp.k(201),pg_temp.k(5),'MATCH_ADMIN','APPROVED'),
(pg_temp.k(307),pg_temp.k(203),pg_temp.k(7),'OWNER','APPROVED'),
(pg_temp.k(308),pg_temp.k(204),pg_temp.k(8),'OWNER','PENDING');
insert into public.club_players(id,club_id,membership_id,display_name,position,status) values
(pg_temp.k(401),pg_temp.k(201),pg_temp.k(301),'Owner','FW','APPROVED'),
(pg_temp.k(403),pg_temp.k(201),pg_temp.k(303),'Member','GK','APPROVED');
insert into gasbola_private.platform_admins(user_id) values(pg_temp.k(6));
insert into public.club_competitions(id,club_id,name,format,duration_minutes) values(pg_temp.k(501),pg_temp.k(201),'Fixture league','LEAGUE',20);
insert into public.competition_teams(id,club_id,competition_id,label,color) values(pg_temp.k(502),pg_temp.k(201),pg_temp.k(501),'A','#ffffff');
insert into public.competition_participants(id,club_id,competition_id,team_id,player_id,display_name,position,formation_x,formation_y) values(pg_temp.k(503),pg_temp.k(201),pg_temp.k(501),pg_temp.k(502),pg_temp.k(401),'Owner','FW',5,95);
insert into gasbola_private.migration_batches(id,source_namespace,source_revision,source_sha256,status) values(pg_temp.k(601),'regular',1,repeat('a',64),'RECONCILED');
insert into gasbola_private.legacy_media_bindings(object_name,batch_id,kind,user_id,content_sha256,bytes,etag) values('synthetic-profile.jpg',pg_temp.k(601),'PROFILE',pg_temp.k(3),repeat('b',64),20,'synthetic-etag');
insert into storage.objects(bucket_id,name,metadata) values('gasbola-media','synthetic-profile.jpg','{"size":20,"mimetype":"image/jpeg","eTag":"synthetic-etag"}');
do $$ begin
 assert not has_function_privilege('anon','public.write_original_extension(text,uuid,uuid,uuid,bigint,jsonb)','EXECUTE'),'anon write';
 assert not has_function_privilege('service_role','public.write_original_extension(text,uuid,uuid,uuid,bigint,jsonb)','EXECUTE'),'service grant';
 assert not has_table_privilege('authenticated','gasbola_private.original_extension_requests','SELECT'),'private receipt read';
end $$;
set local role authenticated;
do $$
declare k1 uuid:=pg_temp.k(201); k2 uuid:=pg_temp.k(202); p jsonb; v jsonb; result jsonb; social jsonb:='[{"platform":"INSTAGRAM","url":"https://instagram.com/synthetic","visible":false}]'; draft jsonb:='{"payment":"DANA","offers":[{"category":"MABAR","title":"Synthetic mabar","price":15000}]}';
begin
 perform pg_temp.actor(1);
 p:='{"bio":{"age":20,"heightCm":170,"foot":"RIGHT","playingStyle":"Passing","bio":"Synthetic"}}';
 result:=public.write_original_extension('profile.bio',null,null,pg_temp.k(701),0,p);
 assert result->>'revision'='1','profile bio';
 assert public.write_original_extension('profile.bio',null,null,pg_temp.k(701),0,p)=result,'idempotent replay';
 begin perform public.write_original_extension('profile.bio',null,null,pg_temp.k(701),1,p);raise exception 'conflict accepted';exception when invalid_parameter_value then null;end;
 assert public.get_original_request_status(pg_temp.k(701))->>'status'='COMMITTED','extension receipt';
 assert public.write_original_extension('profile.social',null,null,pg_temp.k(702),1,jsonb_build_object('social',social))->>'revision'='2','profile social';
 p:='{"settings":{"memberCap":25,"admission":"OPEN","rules":"Synthetic rules","agendaCap":20,"waitlistEnabled":true,"playerFee":1000,"goalkeeperFee":0,"seasonCap":20,"teams":2,"duration":20,"cycleFee":1000,"gkFree":true}}';
 assert public.write_original_extension('club.settings',k1,null,pg_temp.k(703),0,p)->>'revision'='1','club settings';
 assert public.write_original_extension('club.social',k1,null,pg_temp.k(704),1,jsonb_build_object('social',social))->>'revision'='2','club social';
 assert public.write_original_extension('club.businessDraft',k1,null,pg_temp.k(705),2,jsonb_build_object('draft',draft))->>'revision'='3','business draft';
 v:=public.get_original_extension_state();
 assert v->'clubs'->0->'businessDraft'=draft and v->'clubs'->0->'social'=social and v->>'paymentEnabled'='false','owner draft and no payments';
 begin perform public.write_original_extension('club.businessDraft',k2,null,pg_temp.k(750),0,jsonb_build_object('draft',draft));raise exception 'cross-club write';exception when insufficient_privilege then null;end;
 begin perform public.get_original_member_photo(k1,pg_temp.k(403));raise exception 'photo without consent';exception when insufficient_privilege then null;end;
 perform pg_temp.actor(3);
 v:=public.get_original_extension_state();
 assert v->'clubs'->0->'businessDraft'='null'::jsonb and v->'clubs'->0->'social'='[]'::jsonb,'member privacy';
 assert public.get_original_request_status(pg_temp.k(701))->>'status'='UNKNOWN','other actor receipt';
 begin perform public.write_original_extension('club.businessDraft',k1,null,pg_temp.k(751),3,jsonb_build_object('draft',draft));raise exception 'member write';exception when insufficient_privilege then null;end;
 assert public.write_original_extension('member.photoVisibility',k1,pg_temp.k(403),pg_temp.k(706),0,'{"visible":true}')->>'visible'='true','photo opt in';
 perform pg_temp.actor(1);
 assert public.get_original_member_photo(k1,pg_temp.k(403))->>'objectName'='synthetic-profile.jpg','authorized photo';
 perform pg_temp.actor(2);
 begin perform public.get_original_member_photo(k1,pg_temp.k(403));raise exception 'other club photo';exception when insufficient_privilege then null;end;
 perform pg_temp.actor(3);
 assert public.write_original_extension('member.photoVisibility',k1,pg_temp.k(403),pg_temp.k(707),1,'{"visible":false}')->>'visible'='false','photo revoke';
 perform pg_temp.actor(1);
 begin perform public.get_original_member_photo(k1,pg_temp.k(403));raise exception 'revoked photo';exception when insufficient_privilege then null;end;
 p:=jsonb_build_object('teamId',pg_temp.k(502),'points',jsonb_build_array(jsonb_build_object('id',pg_temp.k(503),'x',0.0,'y',99.9)));
 perform pg_temp.actor(4);
 begin perform public.write_original_extension('formation.save',k1,pg_temp.k(501),pg_temp.k(752),0,p);raise exception 'treasurer tactical write';exception when insufficient_privilege then null;end;
 perform pg_temp.actor(5);
 assert public.write_original_extension('formation.save',k1,pg_temp.k(501),pg_temp.k(708),0,p)->>'revision'='1','match admin formation';
 perform pg_temp.actor(1);
 begin perform public.write_original_extension('formation.save',k1,pg_temp.k(501),pg_temp.k(753),0,p);raise exception 'stale formation';exception when serialization_failure then null;end;
 p:=jsonb_build_object('date',((statement_timestamp() at time zone 'Asia/Jakarta')::date+1)::text,'time','19:00','venue','Synthetic pitch','cost','Gratis','caption','');
 assert public.write_original_extension('sparring.create',k1,pg_temp.k(801),pg_temp.k(709),-1,p)->>'status'='OPEN','sparring create';
 perform pg_temp.actor(2);
 assert public.write_original_extension('sparring.challenge',k2,pg_temp.k(801),pg_temp.k(710),0,'{}')->>'status'='PENDING_ACC','sparring challenge';
 perform pg_temp.actor(1);
 assert public.write_original_extension('sparring.review',k1,pg_temp.k(801),pg_temp.k(711),1,'{"approve":true}')->>'status'='APPROVED','sparring review';
 assert public.write_original_extension('sparring.create',k1,pg_temp.k(802),pg_temp.k(712),-1,p)->>'status'='OPEN','second sparring';
 assert public.write_original_extension('sparring.cancel',k1,pg_temp.k(802),pg_temp.k(713),0,'{}')->>'status'='CANCELLED','sparring cancel';
 begin perform public.write_original_extension('platform.club.status',k1,null,pg_temp.k(754),3,'{"active":false,"reason":"Synthetic suspension"}');raise exception 'owner platform authority';exception when insufficient_privilege then null;end;
 perform pg_temp.actor(6);
 assert public.write_original_extension('platform.club.edit',k1,null,pg_temp.k(714),3,'{"name":"Club A edited","city":"Test City","venue":"Test Pitch","reason":"Synthetic edit"}')->>'revision'='4','platform edit';
 assert public.write_original_extension('platform.club.status',k1,null,pg_temp.k(715),4,'{"active":false,"reason":"Synthetic suspension"}')->>'revision'='5','suspend';
 perform pg_temp.actor(1);
 begin perform public.write_original_extension('club.businessDraft',k1,null,pg_temp.k(755),5,jsonb_build_object('draft',draft));raise exception 'suspended write';exception when insufficient_privilege then null;end;
 perform pg_temp.actor(6);
 assert public.write_original_extension('platform.club.status',k1,null,pg_temp.k(716),5,'{"active":true,"reason":"Synthetic restore"}')->>'revision'='6','restore';
 perform pg_temp.actor(7);
 begin perform public.write_original_extension('club.businessDraft',pg_temp.k(203),null,pg_temp.k(756),0,jsonb_build_object('draft',draft));raise exception 'demo write';exception when insufficient_privilege then null;end;
 perform pg_temp.actor(8);
 assert public.write_original_extension('club.setup.enable',pg_temp.k(204),null,pg_temp.k(717),0,'{}')->>'revision'='1','pending setup flag only';
 assert public.get_original_extension_state()->'clubs'->0->>'privateSetup'='true','pending setup projection';
end $$;
reset role;
do $$ begin
 assert (select formation_x=0.0 and formation_y=99.9 from public.competition_participants where id=pg_temp.k(503)),'decimal coordinate roundtrip';
 assert (select count(*)=17 from gasbola_private.original_extension_requests where result is not null),'all successful unique receipts, rejected rolled back';
end $$;
-- Cross-family collision must not unlock, even if both rows are complete.
insert into gasbola_private.identity_requests(actor_id,request_id,payload,result) values(pg_temp.k(1),pg_temp.k(701),'{}','{}');
set local role authenticated;
select pg_temp.actor(1);
do $$ begin assert public.get_original_request_status(pg_temp.k(701))->>'status'='AMBIGUOUS','cross-family collision';end $$;
rollback;
