-- 친구(0023) 검증. 로컬: … 0022 → 0023 적용 후 psql -f.
-- 핵심: 같은 집·영수증에 입주한 계정끼리만 친구 · 친구 id 는 두 사람이 같은 값, 계정 id 는 안 보임 · 이름은 최근 호실 이름 · 로그인 안 하면 못 부름
\set ON_ERROR_STOP on
begin;
create temp table ctx (t1 uuid, t2 uuid, r uuid, a uuid default '11111111-1111-4111-8111-111111111111', b uuid default '22222222-2222-4222-8222-222222222222', c uuid default '33333333-3333-4333-8333-333333333333', d uuid default '44444444-4444-4444-8444-444444444444');
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t1, t2, r) values (create_trip('강릉','2026-11-01','2026-11-02', array['지수','민호']), create_trip('부산','2026-12-01','2026-12-02', array['지수','민호짱','서연']), create_receipt('회식','2026-12-10', array['지수','도윤']));
set local role authenticated;
-- a=지수, b=민호(두 집), c=서연(부산만), d=도윤(영수증에 이름은 있지만 입주 안 함)
select set_config('app.uid', (select a::text from ctx), true); select claim_seat((select t1 from ctx), 0), claim_seat((select t2 from ctx), 0), claim_seat((select r from ctx), 0);
select set_config('app.uid', (select b::text from ctx), true); select claim_seat((select t1 from ctx), 1), claim_seat((select t2 from ctx), 1);
select set_config('app.uid', (select c::text from ctx), true); select claim_seat((select t2 from ctx), 2);
select set_config('app.uid', (select a::text from ctx), true);
do $$ declare f jsonb := my_friends(); begin
  assert jsonb_array_length(f) = 2, 'a has 2 friends (b, c), not d';
  assert f->0->>'name' = '민호짱' and (f->0->>'times')::int = 2, 'b first, latest name';
  assert position((select b::text from ctx) in f::text) = 0, 'account id leaked';
end $$;
create temp table fid as select my_friends()->0->>'id' as id;
grant all on fid to authenticated;
select set_config('app.uid', (select b::text from ctx), true);
do $$ begin
  assert (select x->>'id' from jsonb_array_elements(my_friends()) x where x->>'name' = '지수') = (select id from fid), 'same friend id both sides';
end $$;
select set_config('app.uid', (select d::text from ctx), true);
do $$ begin assert jsonb_array_length(my_friends()) = 0, 'not seated = no friends'; end $$;
set local role anon;
do $$ begin
  begin perform my_friends(); raise exception 'anon called'; exception when insufficient_privilege then null; end;
end $$;
select 'friends ok';
rollback;
