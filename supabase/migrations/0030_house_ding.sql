-- 새 집·영수증에 초대했어요 딩동 (12-18). 친구가 나를 빈 칸에 미리 입주시키면(seat_friend) 나에게 딩동 'house'.
-- 내가 직접 입주(claim_seat·join_new·집 짓기)는 알릴 필요 없고, 호실 바꾸기는 seats 를 지웠다 다시 넣어서 seats 트리거 대신 seat_friend 안에서 보낸다.

alter table letters drop constraint letters_kind_check;
alter table letters add constraint letters_kind_check check (kind in ('swap_ask', 'swap_result', 'letter', 'bill', 'guest', 'memo', 'reply', 'house'));

create or replace function seat_friend(p_trip uuid, p_slot int, p_friend text) returns int language plpgsql security definer set search_path = public as $$
declare u uuid; n int; t trips;
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  if not is_member(p_trip) then raise exception 'members only' using errcode = '42501'; end if;
  select s.user_id into u from seats s
    where s.user_id <> auth.uid()
      and exists (select 1 from seats m where m.user_id = auth.uid() and m.trip_id = s.trip_id)
      and md5(least(auth.uid()::text, s.user_id::text) || greatest(auth.uid()::text, s.user_id::text)) = p_friend
    limit 1;
  if u is null then raise exception 'not a friend' using errcode = 'P0002'; end if;
  select * into t from trips where id = p_trip;
  n := coalesce(array_length(t.members, 1), 0);
  if p_slot < 0 or p_slot >= n then raise exception 'no such room' using errcode = 'P0002'; end if;
  if exists (select 1 from seats where trip_id = p_trip and user_id = u) then raise exception 'friend already here' using errcode = '23505'; end if;
  if exists (select 1 from seats where trip_id = p_trip and slot = p_slot) then raise exception 'room taken' using errcode = '23505'; end if;
  insert into seats (trip_id, slot, user_id) values (p_trip, p_slot, u);
  insert into letters (to_user, from_user, trip_id, kind, body)
  select u, auth.uid(), t.id, 'house', jsonb_build_object('trip', t.name, 'receipt', t.kind = 'receipt', 'to_name', t.members[p_slot + 1],
    'from_name', t.members[m.slot + 1], 'path', case when t.kind = 'receipt' then '/r/' else '/t/' end || t.id)
  from seats m where m.trip_id = p_trip and m.user_id = auth.uid();
  return p_slot;
end $$;
