-- 친구 미리 입주(0024) 검증. 로컬: … 0023 → 0024 적용 후 psql -f.
-- 0030: 넣어 주면 친구에게 딩동 'house'(초대했어요, 영수증이면 /r/ 경로)
-- 핵심: 내 친구만 · 내가 입주한 곳만 · 빈 칸만 · 친구가 이미 있으면 X · 넣으면 친구 my_trips 에 보임
\set ON_ERROR_STOP on
begin;
create function pg_temp.house(u uuid) returns jsonb language sql security definer as $$select jsonb_agg(body) from letters where to_user = u and kind = 'house'$$;
create temp table ctx (t1 uuid, r uuid, a uuid default '11111111-1111-4111-8111-111111111111', b uuid default '22222222-2222-4222-8222-222222222222', c uuid default '33333333-3333-4333-8333-333333333333', fb text, fc text);
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t1, r) values (create_trip('강릉','2026-11-01','2026-11-02', array['지수','민호']), create_receipt('회식','2026-12-10', array['지수','민호짱','손님']));
set local role authenticated;
select set_config('app.uid', (select a::text from ctx), true); select claim_seat((select t1 from ctx), 0);
select set_config('app.uid', (select b::text from ctx), true); select claim_seat((select t1 from ctx), 1);
-- c 는 a 와 같이 간 적 없음 → 친구 아님
select set_config('app.uid', (select a::text from ctx), true);
update ctx set fb = (my_friends()->0->>'id'), fc = md5(least(a::text, c::text) || greatest(a::text, c::text));
do $$ begin
  begin perform seat_friend((select r from ctx), 1, (select fb from ctx)); raise exception 'not member of receipt'; exception when insufficient_privilege then null; end;
end $$;
select claim_seat((select r from ctx), 0);
do $$ begin
  begin perform seat_friend((select r from ctx), 2, (select fc from ctx)); raise exception 'stranger seated'; exception when sqlstate 'P0002' then null; end;
  begin perform seat_friend((select r from ctx), 0, (select fb from ctx)); raise exception 'taken room'; exception when unique_violation then null; end;
  perform seat_friend((select r from ctx), 1, (select fb from ctx));
  begin perform seat_friend((select r from ctx), 2, (select fb from ctx)); raise exception 'friend twice'; exception when unique_violation then null; end;
end $$;
select set_config('app.uid', (select b::text from ctx), true);
do $$ begin
  assert exists (select 1 from jsonb_array_elements(my_trips()) x where (x->>'id')::uuid = (select r from ctx)), 'friend sees receipt';
  assert seat_name((select r from ctx)) = '민호짱', 'friend name = slot name';
  assert jsonb_array_length(pg_temp.house((select b from ctx))) = 1, 'one house ding';
  assert pg_temp.house((select b from ctx))->0 @> jsonb_build_object('from_name', '지수', 'receipt', true, 'path', '/r/' || (select r from ctx)), 'house ding body';
end $$;
select 'seat_friend ok';
rollback;
