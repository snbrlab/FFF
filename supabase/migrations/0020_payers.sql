-- 낸 사람 여럿 (12-15): 똑같이 나눠 낸 지출 · 공금 걷기(1인 얼마 × 낸 사람).
-- null = 예전처럼 paid_by 혼자. 여럿이면 paid_by = 첫 사람(끝수 부담 · 옛 앱 표시)으로 같이 적는다.
-- 공금 지갑은 DB 변경 없음: 걷기 = split_among ['공금'] + category '공금 걷기', 공금으로 낸 지출 = paid_by '공금' (계산은 src/lib/settle.ts)
alter table expenses add column paid_among text[];

-- 원상복구가 새 칸까지 되돌리게 (expenses 분기에 paid_among · currency(0015) · time · kakao_id(0016) 추가, 나머지는 0002 그대로)
create or replace function revert_history(p_id bigint, p_actor text)
returns void language plpgsql security definer as $$
declare h history; snap jsonb;
begin
  select * into h from history where id = p_id and trip_id = cur_trip();
  if not found then raise exception 'not found'; end if;
  if h.op = 'INSERT' then
    perform remove_row(h.tbl, h.row_id, p_actor);
    return;
  end if;
  snap := jsonb_set(h.old, '{updated_by}', to_jsonb(p_actor));
  if h.tbl = 'places' then
    insert into places select * from jsonb_populate_record(null::places, snap)
    on conflict (id) do update set day=excluded.day, pos=excluded.pos, name=excluded.name,
      address=excluded.address, lat=excluded.lat, lng=excluded.lng, kakao_id=excluded.kakao_id,
      time=excluded.time, memo=excluded.memo, updated_by=excluded.updated_by;
  elsif h.tbl = 'expenses' then
    insert into expenses select * from jsonb_populate_record(null::expenses, snap)
    on conflict (id) do update set title=excluded.title, amount=excluded.amount, paid_by=excluded.paid_by, paid_among=excluded.paid_among,
      split_among=excluded.split_among, day=excluded.day, category=excluded.category,
      place_id=excluded.place_id, currency=excluded.currency, time=excluded.time, kakao_id=excluded.kakao_id, updated_by=excluded.updated_by;
  elsif h.tbl = 'memos' then
    insert into memos select * from jsonb_populate_record(null::memos, snap)
    on conflict (id) do update set text=excluded.text, pinned=excluded.pinned, updated_by=excluded.updated_by;
  end if;
end $$;
