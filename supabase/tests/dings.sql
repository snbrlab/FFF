-- 딩동·쪽지(0028) 검증. 로컬: … 0027 → 0028 적용 후 psql -f.
-- 핵심: 새 메모 → 쓴 사람 빼고 알림 켠 입주민(10분에 하나) · 끄면 안 옴 · 인덱스 → 메모 쓴 사람만 · 손님 인덱스 → 메모 쓴 사람 · 쪽지는 친구만·받은 사람만 지움
\set ON_ERROR_STOP on
begin;
create function pg_temp.any_letter() returns uuid language sql security definer as $$select id from letters where kind = 'letter' limit 1$$;
create function pg_temp.cnt(u uuid, k text) returns bigint language sql security definer as 'select count(*) from letters where to_user = u and kind = k';
create temp table ctx (t uuid, a uuid default '11111111-1111-4111-8111-111111111111', b uuid default '22222222-2222-4222-8222-222222222222', c uuid default '33333333-3333-4333-8333-333333333333', m uuid, code text, fb text);
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t) values (create_trip('강릉','2026-12-20','2026-12-21', array['지수','민호','서연']));
set local role authenticated;
select set_config('app.uid', (select a::text from ctx), true); select claim_seat((select t from ctx), 0);
select set_config('app.uid', (select b::text from ctx), true); select claim_seat((select t from ctx), 1);
select set_config('app.uid', (select c::text from ctx), true); select claim_seat((select t from ctx), 2); select set_memo_alerts((select t from ctx), false);
do $$ begin assert (select x->>'mute' from jsonb_array_elements(seat_state((select t from ctx))) x where (x->>'mine')::boolean) = 'true', 'mute in seat_state'; end $$;
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
-- 지수가 새 메모 두 장 → 민호에게 1개(10분 묶음), 서연(끔)·지수(본인) X
select set_config('app.uid', (select a::text from ctx), true);
insert into memos (trip_id, text, created_by, updated_by) values ((select t from ctx), '준비물', '지수', '지수');
insert into memos (trip_id, text, created_by, updated_by) values ((select t from ctx), '회 먹자', '지수', '지수');
update ctx set m = (select id from memos where text = '준비물');
do $$ begin
  assert pg_temp.cnt((select b from ctx), 'memo') = 1, 'b one memo ding';
  assert pg_temp.cnt((select c from ctx), 'memo') = 0 and pg_temp.cnt((select a from ctx), 'memo') = 0, 'muted / self none';
end $$;
-- 민호가 지수 메모에 인덱스 → 지수에게 reply
select set_config('app.uid', (select b::text from ctx), true);
insert into memos (trip_id, text, created_by, updated_by, parent_id) values ((select t from ctx), '나 수건', '민호', '민호', (select m from ctx));
do $$ begin assert pg_temp.cnt((select a from ctx), 'reply') = 1 and pg_temp.cnt((select c from ctx), 'reply') = 0, 'reply to author only'; end $$;
-- 손님 인덱스 → 지수에게 reply
update ctx set code = open_house(t, array['4F']);
set local role anon; select set_config('app.uid', '', true);
select sign_guestbook((select code from ctx), '엄마', '조심해', (select m from ctx));
set local role authenticated;
do $$ begin assert pg_temp.cnt((select a from ctx), 'reply') = 2, 'guest index reply'; end $$;
-- 쪽지: 지수 → 민호 (친구), 답장
select set_config('app.uid', (select a::text from ctx), true);
update ctx set fb = (select x->>'id' from jsonb_array_elements(my_friends()) x where x->>'name' = '민호');
select send_letter((select fb from ctx), '잘 지내?');
do $$ begin begin perform send_letter('nope', 'x'); raise exception 'stranger'; exception when sqlstate 'P0002' then null; end; end $$;
select set_config('app.uid', (select b::text from ctx), true);
do $$ declare l jsonb := (select x from jsonb_array_elements(my_mail()) x where x->>'kind' = 'letter'); begin
  assert l->'body'->>'from_name' = '지수' and l->'body'->>'from_friend' = (select fb from ctx), 'letter + same friend id';
  perform send_letter(l->'body'->>'from_friend', '응 잘 지내');
end $$;
select set_config('app.uid', (select c::text from ctx), true);
do $$ begin perform delete_letter(pg_temp.any_letter()); end $$;
do $$ begin assert pg_temp.cnt((select a from ctx), 'letter') = 1 and pg_temp.cnt((select b from ctx), 'letter') = 1, 'stranger cannot delete'; end $$;
select set_config('app.uid', (select a::text from ctx), true);
do $$ begin perform delete_letter((select (x->>'id')::uuid from jsonb_array_elements(my_mail()) x where x->>'kind' = 'letter')); assert pg_temp.cnt((select a from ctx), 'letter') = 0, 'deleted'; end $$;
-- 0029: 보낸 쪽지 (대화). 지수는 민호에게 1통 보냈다
select set_config('app.uid', (select a::text from ctx), true);
do $$ begin
  assert jsonb_array_length(my_sent()) = 1 and (my_sent()->0->'body'->>'from_friend') = (select fb from ctx), 'my sent with thread id';
end $$;
select 'dings ok';
rollback;
