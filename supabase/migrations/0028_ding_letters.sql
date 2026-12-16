-- 딩동 · 쪽지 (12-16). 우편함 = 딩동(앱이 알려 주는 것) + 쪽지(친구가 보낸 글) + 청구서.
-- 딩동 새 종류: memo(사랑방 새 메모 → 그 집 입주민, 기본 켜짐·집마다 끄기) · reply(내 메모에 인덱스 → 메모 쓴 사람, 손님 인덱스 포함).
-- 쪽지(kind 'letter'): 친구에게만 보내고(send_letter), 받은 사람만 지운다(delete_letter). 친구 id = my_friends 의 id(양쪽이 같은 값) → 답장도 그 id 로.

alter table letters drop constraint letters_kind_check;
alter table letters add constraint letters_kind_check check (kind in ('swap_ask', 'swap_result', 'letter', 'bill', 'guest', 'memo', 'reply'));

-- 집마다 "사랑방 새 글 알림" 끄기 (내 호실 칸에). seat_state 의 내 칸에 mute 를 실어 화면이 안다
alter table seats add column mute_memos boolean not null default false;
create or replace function seat_state(p_trip uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('slot', slot, 'mine', user_id = auth.uid()) || case when user_id = auth.uid() then jsonb_build_object('mute', mute_memos) else '{}'::jsonb end order by slot), '[]'::jsonb)
  from seats where trip_id = p_trip
$$;
create function set_memo_alerts(p_trip uuid, p_on boolean) returns void language sql security definer set search_path = public as $$
  update seats set mute_memos = not p_on where trip_id = p_trip and user_id = auth.uid()
$$;

-- 친구 id(md5) → 계정 (내 친구일 때만)
create function friend_user(p_friend text) returns uuid language sql stable security definer set search_path = public as $$
  select s.user_id from seats s
  where s.user_id <> auth.uid() and exists (select 1 from seats m where m.user_id = auth.uid() and m.trip_id = s.trip_id)
    and md5(least(auth.uid()::text, s.user_id::text) || greatest(auth.uid()::text, s.user_id::text)) = p_friend
  limit 1
$$;
revoke execute on function friend_user from public, anon, authenticated;

-- 쪽지 보내기: 친구에게만, 200자. 보낸 사람 이름 = 내 가장 최근 호실 이름(받는 쪽 화면은 친구 id 로 자기가 붙인 이름을 쓴다)
create function send_letter(p_friend text, p_text text) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := friend_user(p_friend); nm text; t text := btrim(p_text);
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  if u is null then raise exception 'not a friend' using errcode = 'P0002'; end if;
  if t = '' or length(t) > 200 then raise exception 'bad text' using errcode = '22023'; end if;
  select tr.members[s.slot + 1] into nm from seats s join trips tr on tr.id = s.trip_id where s.user_id = auth.uid() order by tr.start_date desc limit 1;
  insert into letters (to_user, from_user, kind, body) values (u, auth.uid(), 'letter', jsonb_build_object('from_name', nm, 'from_friend', p_friend, 'text', t));
end $$;
-- 받은 쪽지·딩동 지우기 (받은 사람만, 답할 차례인 호실 바꾸기 요청은 답해야 사라짐)
create function delete_letter(p_id uuid) returns void language sql security definer set search_path = public as $$
  delete from letters where id = p_id and to_user = auth.uid() and not (kind = 'swap_ask' and read_at is null)
$$;
revoke execute on function seat_state, set_memo_alerts, send_letter, delete_letter from public;
grant execute on function seat_state to anon, authenticated;
grant execute on function set_memo_alerts, send_letter, delete_letter to authenticated;

-- 사랑방 메모 → 딩동. 쓴 사람(이름) 칸의 계정은 빼고.
--  새 메모(parent_id 없음): 알림을 끄지 않은 입주민에게. 사진 여러 장을 한 번에 붙여도 한 사람에 10분에 하나만(안 읽은 memo 딩동이 있으면 건너뜀)
--  인덱스(parent_id 있음): 그 메모를 쓴 사람 칸의 계정에게
create function memo_dings() returns trigger language plpgsql security definer set search_path = public as $$
declare t trips; p memos;
begin
  select * into t from trips where id = new.trip_id;
  if new.parent_id is null then
    insert into letters (to_user, trip_id, kind, body)
    select s.user_id, t.id, 'memo', jsonb_build_object('trip', t.name, 'from_name', new.created_by, 'text', left(coalesce(nullif(new.text, ''), '사진'), 60), 'path', '/t/' || t.id)
    from seats s where s.trip_id = t.id and not s.mute_memos and t.members[s.slot + 1] is distinct from new.created_by
      and not exists (select 1 from letters l where l.to_user = s.user_id and l.trip_id = t.id and l.kind = 'memo' and l.read_at is null and l.created_at > now() - interval '10 minutes');
  else
    select * into p from memos where id = new.parent_id;
    if p.id is null or p.created_by = new.created_by then return new; end if;
    insert into letters (to_user, trip_id, kind, body)
    select s.user_id, t.id, 'reply', jsonb_build_object('trip', t.name, 'from_name', new.created_by, 'text', left(new.text, 60), 'memo', left(coalesce(nullif(p.text, ''), '사진'), 20), 'path', '/t/' || t.id)
    from seats s where s.trip_id = t.id and t.members[s.slot + 1] = p.created_by;
  end if;
  return new;
end $$;
create trigger memos_dings after insert on memos for each row execute function memo_dings();

-- 방명록: 직접 쓴 글은 입주민 모두(guest), 사랑방 메모에 붙인 손님 인덱스는 그 메모 쓴 사람에게(reply, "손님 ○○")
create or replace function guest_letters() returns trigger language plpgsql security definer set search_path = public as $$
declare p memos;
begin
  if new.memo_id is not null then
    select * into p from memos where id = new.memo_id;
    insert into letters (to_user, trip_id, kind, body)
    select s.user_id, t.id, 'reply', jsonb_build_object('trip', t.name, 'from_name', '손님 ' || new.name, 'text', left(new.text, 60), 'memo', left(coalesce(nullif(p.text, ''), '사진'), 20), 'path', '/t/' || t.id)
    from seats s join trips t on t.id = s.trip_id where s.trip_id = new.trip_id and t.members[s.slot + 1] = p.created_by;
    return new;
  end if;
  insert into letters (to_user, trip_id, kind, body)
  select s.user_id, new.trip_id, 'guest', jsonb_build_object('trip', t.name, 'from_name', new.name, 'text', left(new.text, 60), 'path', '/t/' || t.id)
  from seats s join trips t on t.id = s.trip_id where s.trip_id = new.trip_id;
  return new;
end $$;
