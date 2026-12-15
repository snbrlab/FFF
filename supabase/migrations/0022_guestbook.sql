-- 방명록 (12-15): 집들이 손님(로그인 없이)이 남긴 글을 한 권에 모은다. memo_id 가 있으면 사랑방 그 메모에 붙인 "손님 인덱스"(4F 를 보여 준 집들이만).
-- 쓰기·읽기는 함수로만(정책 없음). 손님은 집들이 코드로만 닿는다 → 집 id 를 모르고, 링크를 닫으면 새 글도 못 쓴다(쓴 글은 남음). 입주민은 보고 지운다.
-- 메모 표와 따로 → 손님이 입주민 메모를 못 고치고, 이름이 같아도 입주민 색이 아님(사칭 X), 공사 일지에 안 남는다.
-- memo_id 는 외래키 없음(메모 철거 → 인덱스는 숨고 방명록엔 남음, 원상복구하면 다시 붙음 — memos.parent_id 와 같은 방식)
-- ponytail: 도배 방지는 글자 수 + 집마다 300장 상한뿐. 문제 되면 코드별 시간당 횟수 제한
create table guestbook (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips on delete cascade,
  memo_id uuid,
  name text not null check (length(btrim(name)) between 1 and 20),
  text text not null check (length(btrim(text)) between 1 and 300),
  created_at timestamptz not null default now()
);
create index on guestbook (trip_id, created_at desc);
alter table guestbook enable row level security;

create function sign_guestbook(p_code text, p_name text, p_text text, p_memo uuid default null) returns void language plpgsql security definer set search_path = public as $$
declare o open_houses;
begin
  select * into o from open_houses where code = p_code;
  if not found then raise exception 'closed' using errcode = 'P0002'; end if;
  if p_memo is not null and not ('4F' = any(o.floors) and exists (select 1 from memos where id = p_memo and trip_id = o.trip_id and parent_id is null)) then
    raise exception 'no such memo' using errcode = 'P0002';
  end if;
  if (select count(*) from guestbook where trip_id = o.trip_id) >= 300 then raise exception 'full' using errcode = '54000'; end if;
  insert into guestbook (trip_id, memo_id, name, text) values (o.trip_id, p_memo, btrim(p_name), btrim(p_text));
end $$;

-- 한 집의 방명록 (최신순). memo = 붙인 메모 첫 줄(20자, 사진만이면 '사진', 철거됐으면 null)
create function guestbook_rows(p_trip uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'text', g.text, 'at', g.created_at, 'memo_id', g.memo_id,
    'memo', case when m.id is null then null when btrim(m.text) = '' then '사진' else left(split_part(m.text, E'\n', 1), 20) end)
    order by g.created_at desc), '[]'::jsonb)
  from guestbook g left join memos m on m.id = g.memo_id where g.trip_id = p_trip
$$;
create function guestbook_by_code(p_code text) returns jsonb language sql stable security definer set search_path = public as $$
  select guestbook_rows(trip_id) from open_houses where code = p_code
$$;
create function guestbook_of(p_trip uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_member(p_trip) then raise exception 'members only' using errcode = '42501'; end if;
  return guestbook_rows(p_trip);
end $$;
create function remove_guestbook(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from guestbook g where g.id = p_id and is_member(g.trip_id);
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end $$;

revoke execute on function sign_guestbook, guestbook_rows, guestbook_by_code, guestbook_of, remove_guestbook from public;
grant execute on function sign_guestbook, guestbook_by_code to anon, authenticated;
grant execute on function guestbook_of, remove_guestbook to authenticated;
