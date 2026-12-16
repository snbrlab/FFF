-- 로그인 1단계(0018) 검증. 로컬: local_shim → storage_shim → 0001~0009 → 0012 → 0013 → 0015 → 0016 → 0017 → 0018 적용 후 psql -f.
-- 핵심: 빈 호실만 입주 · 한 집 한 호실 · 남의 호실은 입주민만 비움 · join_new · 작성자 덮어쓰기 · lobby/snapshot 에 남의 user_id 없음 · 옛 길(anon+헤더) 그대로
\set ON_ERROR_STOP on
begin;
create temp table ctx (t uuid, a uuid default '11111111-1111-4111-8111-111111111111', b uuid default '22222222-2222-4222-8222-222222222222', c uuid default '33333333-3333-4333-8333-333333333333');
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t) values (create_trip('강릉','2026-12-20','2026-12-21', array['지수','민호','서연']));
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);

-- 로그인 안 하면 입주 못 함, lobby 는 보인다
do $$ begin
  begin perform claim_seat((select t from ctx), 0); raise exception 'anon claimed'; exception when sqlstate '28000' or insufficient_privilege then null; end;
  assert (trip_lobby((select t from ctx))->>'name') = '강릉', 'lobby';
end $$;

set local role authenticated;
-- A = 지수(0) 입주
select set_config('app.uid', (select a::text from ctx), true);
select claim_seat((select t from ctx), 0);
do $$ declare s jsonb := trip_snapshot(); begin
  assert s->'seats' @> '[{"slot": 0, "mine": true}]'::jsonb and jsonb_array_length(s->'seats') = 1, 'A sees own seat'; -- 0028 부터 내 칸엔 mute 도
  assert s::text not like '%11111111-1111%', 'no user ids in snapshot';
end $$;
-- 작성자: A 가 "민호"라고 보내도 지수로 기록
insert into expenses (trip_id, title, amount, paid_by, split_among, updated_by) select t, '저녁', 30000, '지수', array['지수','민호','서연'], '민호' from ctx;
do $$ begin
  assert (select updated_by from expenses) = '지수', 'server stamps author';
  assert (select actor from history order by id desc limit 1) = '지수', 'history actor';
end $$;

-- B 가 지수 호실을 노리면 거절, 민호(1)는 입주
select set_config('app.uid', (select b::text from ctx), true);
do $$ begin
  begin perform claim_seat((select t from ctx), 0); raise exception 'took A seat'; exception when unique_violation then null; end;
end $$;
select claim_seat((select t from ctx), 1);
do $$ begin
  assert trip_snapshot()->'seats' = '[{"slot": 0, "mine": false}, {"slot": 1, "mine": true, "mute": false}]'::jsonb, 'B view'; -- 0028: 내 칸엔 mute
  -- B 가 다른 호실로 옮기면 1 은 비고 2 가 B 것
  perform claim_seat((select t from ctx), 2);
  assert trip_snapshot()->'seats' = '[{"slot": 0, "mine": false}, {"slot": 2, "mine": true, "mute": false}]'::jsonb, 'move seat';
end $$;

-- C(입주 안 함)는 남의 호실을 못 비운다, C 는 새 호실로 입주
select set_config('app.uid', (select c::text from ctx), true);
select release_seat((select t from ctx), 0);
do $$ begin assert jsonb_array_length(trip_snapshot()->'seats') = 2, 'non-member cannot release'; end $$;
do $$ begin
  begin perform join_new((select t from ctx), '지수'); raise exception 'dup name'; exception when unique_violation then null; end;
  assert join_new((select t from ctx), '하늘') = 3, 'join_new slot';
  assert (select members from trips) = array['지수','민호','서연','하늘'], 'member added';
  assert (my_trips()->0->>'name') = '강릉', 'my_trips';
end $$;
-- 이제 C 는 입주민 → A(지수) 호실을 비워 줄 수 있다 (잃어버린 호실 구제)
select release_seat((select t from ctx), 0);
do $$ begin
  assert not (trip_snapshot()->'seats' @> '[{"slot": 0}]'), 'member released other seat';
  perform hide_trip((select t from ctx));
  assert jsonb_array_length(my_trips()) = 0, 'hidden';
end $$;

-- 옛 길: anon + 헤더로 쓰면 보낸 이름 그대로 (배포 순서 무관)
set local role anon;
select set_config('app.uid', '', true);
update expenses set amount = 31000, updated_by = '서연';
do $$ begin assert (select updated_by from expenses) = '서연', 'anon keeps sent name'; end $$;
rollback;
