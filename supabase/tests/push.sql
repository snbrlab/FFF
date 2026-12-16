-- 푸시(0027) 검증. 로컬: … 0026 → 0027 적용 후 psql -f. pg_net 대신 net.http_post 를 흉내 내서 부른 것만 모은다.
-- 핵심: 구독은 본인만 · 비밀값 없으면 대상 0 · 정산 요청 → 보낼 사람 입주 계정에만 청구서(나 빼고, 12시간 한 번) · 방명록 글 → 입주민 쪽지(인덱스는 X) · 쪽지마다 알림 호출
\set ON_ERROR_STOP on
begin;
create schema if not exists net;
create table pg_temp.calls (body jsonb);
create or replace function net.http_post(url text, body jsonb, headers jsonb) returns bigint language plpgsql as $$ begin insert into pg_temp.calls values (body); return 1; end $$;
grant usage on schema net to anon, authenticated; grant execute on function net.http_post to anon, authenticated; grant all on pg_temp.calls to anon, authenticated;
insert into push_config values ('url', 'https://x/api/push'), ('secret', 's3');
create temp table ctx (t uuid, a uuid default '11111111-1111-4111-8111-111111111111', b uuid default '22222222-2222-4222-8222-222222222222', code text);
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t) values (create_trip('강릉','2026-12-20','2026-12-21', array['지수','민호','도윤']));
set local role authenticated;
select set_config('app.uid', (select b::text from ctx), true); select claim_seat((select t from ctx), 1); select save_push('https://push/b', 'k', 'a');
select set_config('app.uid', (select a::text from ctx), true); select claim_seat((select t from ctx), 0); select save_push('https://push/a', 'k', 'a');
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
do $$ begin
  assert jsonb_array_length(push_targets('nope', (select b from ctx))) = 0, 'wrong secret';
  assert jsonb_array_length(push_targets('s3', (select b from ctx))) = 1, 'b sub';
  assert send_bills(array['민호','도윤','지수']) = 1, 'only seated 민호 (not me, not 도윤)';
  assert send_bills(array['민호']) = 0, 'once per 12h';
  assert (select count(*) from pg_temp.calls where body->>'kind' = 'bill') = 1, 'push called';
end $$;
select drop_push('https://push/b'); -- 남의 구독은 못 지움
do $$ begin assert jsonb_array_length(push_targets('s3', (select b from ctx))) = 1, 'not mine'; end $$;
update ctx set code = open_house(t, array['4F']);
set local role anon;
select set_config('app.uid', '', true);
select sign_guestbook((select code from ctx), '엄마', '잘 다녀와');
do $$ begin
  assert (select count(*) from pg_temp.calls where body->>'kind' = 'guest') = 2, 'guest -> 2 members';
  assert (select body->'body'->>'from_name' from pg_temp.calls where body->>'kind' = 'guest' limit 1) = '엄마', 'guest name';
end $$;
select 'push ok';
rollback;
