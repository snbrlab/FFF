-- 친구 미리 입주 (12-16, docs/FRIENDS_PLAN.md 3단계): 내가 입주한 집·영수증의 빈 이름 칸에 내 친구를 대신 입주시킨다.
-- → 친구가 링크를 열어 이름을 고르지 않아도 친구의 동네·마이페이지 가계부에 바로 들어간다.
-- 조건: 나는 그 집 입주민 · 상대는 내 친구(같이 입주한 적 있는 계정, 친구 id = my_friends 의 id) · 그 칸은 비어 있음 · 친구는 아직 이 집에 칸이 없음
create function seat_friend(p_trip uuid, p_slot int, p_friend text) returns int language plpgsql security definer set search_path = public as $$
declare u uuid; n int;
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  if not is_member(p_trip) then raise exception 'members only' using errcode = '42501'; end if;
  select s.user_id into u from seats s
    where s.user_id <> auth.uid()
      and exists (select 1 from seats m where m.user_id = auth.uid() and m.trip_id = s.trip_id)
      and md5(least(auth.uid()::text, s.user_id::text) || greatest(auth.uid()::text, s.user_id::text)) = p_friend
    limit 1;
  if u is null then raise exception 'not a friend' using errcode = 'P0002'; end if;
  select coalesce(array_length(members, 1), 0) into n from trips where id = p_trip;
  if p_slot < 0 or p_slot >= n then raise exception 'no such room' using errcode = 'P0002'; end if;
  if exists (select 1 from seats where trip_id = p_trip and user_id = u) then raise exception 'friend already here' using errcode = '23505'; end if;
  if exists (select 1 from seats where trip_id = p_trip and slot = p_slot) then raise exception 'room taken' using errcode = '23505'; end if;
  insert into seats (trip_id, slot, user_id) values (p_trip, p_slot, u);
  return p_slot;
end $$;
revoke execute on function seat_friend from public;
grant execute on function seat_friend to authenticated;
