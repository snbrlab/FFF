-- 꽂이 정리 (12-18): 받은 id 중 아직 있는 집·영수증 id 만 돌려준다 → 구멍가게·동네가 찢긴(없어진) 영수증을 누르기 전에 미리 뺀다.
-- 추측 불가능한 uuid 를 이미 아는 사람에게 "있다/없다"만 알려 줌(이름·내용 X). 로그인 없이도(옛 꽂이).
create function alive_trips(p_ids uuid[]) returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}') from trips where id = any(p_ids[1:60])
$$;
revoke execute on function alive_trips from public;
grant execute on function alive_trips to anon, authenticated;
