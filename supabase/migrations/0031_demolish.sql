-- 집 철거 (12-18): 입주한 계정이 나 혼자인 집만, 집 이름을 똑같이 적어야 지운다. 남이 살고 있으면 "이사 나가기"(release_seat) → 마지막 사람이 철거.
-- 계정 없는 이름 칸은 안 센다. 지우면 일정·가계부·메모·일지·방명록·집들이·호실·쪽지가 cascade 로 같이 사라짐(되돌릴 수 없음), 사진 파일은 photo-cleanup 이 "지워진 집"으로 정리.
-- 영수증은 예전 찢기(0017) 그대로.
create function demolish_trip(p_trip uuid, p_name text) returns void language plpgsql security definer set search_path = public as $$
declare t trips;
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  select * into t from trips where id = p_trip;
  if t.id is null or t.kind = 'receipt' or not is_member(p_trip) then raise exception 'members only' using errcode = '42501'; end if;
  if exists (select 1 from seats where trip_id = p_trip and user_id <> auth.uid()) then raise exception 'others live here' using errcode = '55000'; end if;
  if btrim(p_name) is distinct from btrim(t.name) then raise exception 'name mismatch' using errcode = '22023'; end if;
  delete from trips where id = p_trip;
end $$;
revoke execute on function demolish_trip from public;
grant execute on function demolish_trip to authenticated;
