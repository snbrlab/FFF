-- 정산 요청 시각 (12-16): 누가 [📨 정산 요청 보내기]를 누르면 그 집·영수증에 시각을 남긴다 → 그 뒤로 보낼 돈이 있는 사람에게 맨 위 [보냈어요] 카드.
-- 다 보내서 정산이 끝나면(마지막 "n차 정산 끝" 시각 > 요청 시각) 카드는 사라지고, 새로 요청할 때까지 안 뜬다. 시각은 서버 now() (송금 기록 시각과 같은 시계)
alter table trips add column settle_asked_at timestamptz;
-- invoker: 부르는 사람의 권한(링크 헤더·입주민 RLS)으로 그 집만 고친다
create function ask_settle() returns void language sql as $$
  update trips set settle_asked_at = now() where id = cur_trip()
$$;
grant execute on function ask_settle to anon, authenticated;
