-- 친구 (12-16, docs/FRIENDS_PLAN.md 2단계): 같은 집 또는 같은 영수증에 입주한 적 있는 계정끼리 저절로 친구. 신청·수락 없음, 표도 없음(seats 에서 계산).
-- 화면엔 상대 계정 id 대신 친구 id = md5(두 계정 id 를 정렬해 이은 것) — 바뀌지 않고, 계정 id 는 안 샌다.
-- 이름 = 그 친구가 가장 최근 집·영수증에서 쓴 호실 이름. 그룹·내가 붙인 이름·숨기기는 내 계정 user_metadata(나만 보는 것, DB 변경 없음)
create function my_friends() returns jsonb language sql stable security definer set search_path = public as $$
  with mine as (select trip_id from seats where user_id = auth.uid()),
  other as (
    select s.user_id, s.trip_id, t.members[s.slot + 1] as nm, t.start_date
    from seats s join mine m on m.trip_id = s.trip_id join trips t on t.id = s.trip_id
    where s.user_id <> auth.uid()
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'times', f.times, 'last', f.last) order by f.times desc, f.last desc), '[]'::jsonb)
  from (
    select md5(least(auth.uid()::text, user_id::text) || greatest(auth.uid()::text, user_id::text)) as id,
      (array_agg(nm order by start_date desc))[1] as name, count(distinct trip_id) as times, max(start_date) as last
    from other group by user_id
  ) f
$$;
revoke execute on function my_friends from public;
grant execute on function my_friends to authenticated;
