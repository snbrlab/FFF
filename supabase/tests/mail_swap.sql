-- 우편함·호실 바꾸기(0026) 검증. 로컬: … 0025 → 0026 적용 후 psql -f.
-- 핵심: 빈 칸이면 바로 · 계정 있으면 쪽지 → 수락 = 이름 순서·계정 칸 맞바뀜 + 결과 쪽지 · 거절 = 그대로 + 결과 쪽지 · 남의 쪽지 못 답함 · 일지 한 줄
\set ON_ERROR_STOP on
begin;
-- 시험용: RLS 없이 이름 순서·일지 수 읽기
create function pg_temp.ms(t uuid) returns text[] language sql security definer as 'select members from trips where id = t';
create function pg_temp.logs() returns bigint language sql security definer as $$select count(*) from history where tbl = 'rooms'$$;
create function pg_temp.slot_of(u uuid) returns int language sql security definer as 'select slot from seats where user_id = u';
create temp table ctx (t uuid, a uuid default '11111111-1111-4111-8111-111111111111', b uuid default '22222222-2222-4222-8222-222222222222', c uuid default '33333333-3333-4333-8333-333333333333', l uuid);
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t) values (create_trip('강릉','2026-12-20','2026-12-21', array['지수','수민','도윤']));
set local role authenticated;
select set_config('app.uid', (select a::text from ctx), true); select claim_seat((select t from ctx), 0);
select set_config('app.uid', (select b::text from ctx), true); select claim_seat((select t from ctx), 1);
-- 수민(302) → 빈 303(도윤) 은 바로
do $$ begin assert request_swap((select t from ctx), 2) = 'done', 'empty = done'; end $$;
do $$ begin
  assert pg_temp.ms((select t from ctx)) = array['지수','도윤','수민'], 'names reordered';
  assert seat_name((select t from ctx)) = '수민', 'b follows name';
end $$;
-- 수민(303) → 지수(301): 쪽지
do $$ begin assert request_swap((select t from ctx), 0) = 'asked', 'asked'; assert my_swap_ask((select t from ctx)) = 0, 'pending'; end $$;
select set_config('app.uid', (select a::text from ctx), true);
update ctx set l = (my_mail()->0->>'id')::uuid;
-- c 는 남의 쪽지에 답 못 함
select set_config('app.uid', (select c::text from ctx), true);
do $$ begin begin perform answer_swap((select l from ctx), true); raise exception 'stranger answered'; exception when sqlstate 'P0002' then null; end; end $$;
-- 지수 거절
select set_config('app.uid', (select a::text from ctx), true);
do $$ begin
  assert (my_mail()->0->>'kind') = 'swap_ask' and (my_mail()->0->'body'->>'from_name') = '수민', 'a got ask';
  assert answer_swap((select l from ctx), false) = 'declined', 'declined';
  assert pg_temp.ms((select t from ctx)) = array['지수','도윤','수민'], 'unchanged';
end $$;
select set_config('app.uid', (select b::text from ctx), true);
do $$ begin
  assert exists (select 1 from jsonb_array_elements(my_mail()) x where x->>'kind' = 'swap_result' and x->'body'->>'answer' = 'false'), 'b told declined';
  assert my_swap_ask((select t from ctx)) is null, 'no pending';
  assert request_swap((select t from ctx), 0) = 'asked', 'ask again';
end $$;
-- 지수 수락
select set_config('app.uid', (select a::text from ctx), true);
do $$ begin
  assert answer_swap((select (x->>'id')::uuid from jsonb_array_elements(my_mail()) x where x->>'kind' = 'swap_ask' and not (x->>'read')::boolean), true) = 'swapped', 'swapped';
  assert pg_temp.ms((select t from ctx)) = array['수민','도윤','지수'], 'names swapped';
  assert seat_name((select t from ctx)) = '지수', 'a still 지수 (now 303)';
  assert pg_temp.logs() = 2, 'two log lines';
end $$;
select set_config('app.uid', (select b::text from ctx), true);
do $$ begin
  assert seat_name((select t from ctx)) = '수민' and pg_temp.slot_of((select b from ctx)) = 0, 'b is 301 수민';
  assert exists (select 1 from jsonb_array_elements(my_mail()) x where x->>'kind' = 'swap_result' and x->'body'->>'answer' = 'true'), 'b told accepted';
  perform read_mail(array(select (x->>'id')::uuid from jsonb_array_elements(my_mail()) x));
  assert not exists (select 1 from jsonb_array_elements(my_mail()) x where not (x->>'read')::boolean), 'all read';
end $$;
select 'mail_swap ok';
rollback;
