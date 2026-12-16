-- 우편함 쪽지 + 호실 바꾸기 (12-16).
-- letters: 계정 → 계정 쪽지. kind = swap_ask(호실 바꾸자) · swap_result(수락/거절 결과) · (나중: letter 편지, bill 정산 요청). 직접 못 읽고 함수로만.
-- 호실 바꾸기 = 두 이름의 순서를 맞바꾼다(trips.members) + 각자 계정도 자기 이름 칸을 따라간다(seats). 이름·기록·정산은 이름 기준이라 그대로, 호실 번호·색만 바뀜.
-- 상대 칸에 계정이 있으면 동의(쪽지) → 수락하면 바꾸고, 수락·거절 모두 요청한 사람에게 결과 쪽지. 비어 있으면 바로. 요청은 7일, 한 집에 내 요청 하나.
create table letters (
  id uuid primary key default gen_random_uuid(),
  to_user uuid not null,
  from_user uuid,
  trip_id uuid references trips on delete cascade,
  kind text not null check (kind in ('swap_ask', 'swap_result', 'letter', 'bill')),
  body jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on letters (to_user, created_at desc);
alter table letters enable row level security;

-- 두 칸 맞바꾸기 (내부용): 이름 순서 + 계정 칸 + 공사 일지 한 줄
create function swap_rooms(p_trip uuid, a int, b int, p_actor text) returns void language plpgsql security definer set search_path = public as $$
declare ua uuid; ub uuid; ms text[];
begin
  select members into ms from trips where id = p_trip for update;
  select user_id into ua from seats where trip_id = p_trip and slot = a;
  select user_id into ub from seats where trip_id = p_trip and slot = b;
  delete from seats where trip_id = p_trip and slot in (a, b);
  update trips set members[a + 1] = ms[b + 1], members[b + 1] = ms[a + 1] where id = p_trip;
  if ua is not null then insert into seats (trip_id, slot, user_id) values (p_trip, b, ua); end if;
  if ub is not null then insert into seats (trip_id, slot, user_id) values (p_trip, a, ub); end if;
  insert into history (trip_id, actor, tbl, row_id, op, old, new)
  values (p_trip, p_actor, 'rooms', p_trip, 'UPDATE', jsonb_build_object('a', a, 'b', b, 'an', ms[a + 1], 'bn', ms[b + 1]), null);
end $$;
revoke execute on function swap_rooms from public, anon, authenticated;

-- 바꾸자고 하기: 내 칸 ↔ p_slot. 상대 칸이 비었으면 바로 'done', 계정이 있으면 쪽지 'asked'
create function request_swap(p_trip uuid, p_slot int) returns text language plpgsql security definer set search_path = public as $$
declare mine int; other uuid; ms text[]; nm text;
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  select slot into mine from seats where trip_id = p_trip and user_id = auth.uid();
  if mine is null then raise exception 'members only' using errcode = '42501'; end if;
  select members, name into ms, nm from trips where id = p_trip;
  if p_slot < 0 or p_slot >= coalesce(array_length(ms, 1), 0) or p_slot = mine then raise exception 'no such room' using errcode = 'P0002'; end if;
  select user_id into other from seats where trip_id = p_trip and slot = p_slot;
  if other is null then perform swap_rooms(p_trip, mine, p_slot, ms[mine + 1]); return 'done'; end if;
  delete from letters where trip_id = p_trip and from_user = auth.uid() and kind = 'swap_ask' and read_at is null; -- 한 집에 내 요청 하나
  insert into letters (to_user, from_user, trip_id, kind, body)
  values (other, auth.uid(), p_trip, 'swap_ask', jsonb_build_object('trip', nm, 'from_slot', mine, 'to_slot', p_slot, 'from_name', ms[mine + 1], 'to_name', ms[p_slot + 1]));
  return 'asked';
end $$;

-- 내가 이 집에 걸어 둔 요청 (물어보는 중): 상대 칸 번호 또는 null
create function my_swap_ask(p_trip uuid) returns int language sql stable security definer set search_path = public as $$
  select (body->>'to_slot')::int from letters where trip_id = p_trip and from_user = auth.uid() and kind = 'swap_ask' and read_at is null
    and created_at > now() - interval '7 days' order by created_at desc limit 1
$$;
create function cancel_swap(p_trip uuid) returns void language sql security definer set search_path = public as $$
  delete from letters where trip_id = p_trip and from_user = auth.uid() and kind = 'swap_ask' and read_at is null
$$;

-- 답하기: 수락이면(두 사람이 아직 그 칸에 그대로일 때만) 바꾸고, 수락·거절 모두 요청한 사람에게 결과 쪽지
create function answer_swap(p_letter uuid, p_yes boolean) returns text language plpgsql security definer set search_path = public as $$
declare l letters; ok boolean := false;
begin
  select * into l from letters where id = p_letter and to_user = auth.uid() and kind = 'swap_ask' and read_at is null;
  if not found or l.created_at < now() - interval '7 days' then raise exception 'expired' using errcode = 'P0002'; end if;
  update letters set read_at = now(), body = body || jsonb_build_object('answer', p_yes) where id = p_letter;
  if p_yes then
    ok := exists (select 1 from seats where trip_id = l.trip_id and slot = (l.body->>'from_slot')::int and user_id = l.from_user)
      and exists (select 1 from seats where trip_id = l.trip_id and slot = (l.body->>'to_slot')::int and user_id = auth.uid());
    if not ok then raise exception 'rooms changed' using errcode = 'P0002'; end if;
    perform swap_rooms(l.trip_id, (l.body->>'from_slot')::int, (l.body->>'to_slot')::int, l.body->>'to_name');
  end if;
  insert into letters (to_user, from_user, trip_id, kind, body) values (l.from_user, auth.uid(), l.trip_id, 'swap_result', l.body || jsonb_build_object('answer', p_yes));
  return case when p_yes then 'swapped' else 'declined' end;
end $$;

-- 내 우편함: 최근 60일 (안 읽은 것 먼저 보려면 화면에서). trip_id 는 받는 사람이 이미 그 집 입주민이라 보낸다
create function my_mail() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'trip_id', trip_id, 'body', body, 'read', read_at is not null, 'at', created_at) order by created_at desc), '[]'::jsonb)
  from letters where to_user = auth.uid() and created_at > now() - interval '60 days'
$$;
-- 읽음 표시 (결과 쪽지 등. 바꾸자는 쪽지는 답해야 읽음)
create function read_mail(p_ids uuid[]) returns void language sql security definer set search_path = public as $$
  update letters set read_at = now() where to_user = auth.uid() and id = any(p_ids) and kind <> 'swap_ask' and read_at is null
$$;

revoke execute on function request_swap, my_swap_ask, cancel_swap, answer_swap, my_mail, read_mail from public;
grant execute on function request_swap, my_swap_ask, cancel_swap, answer_swap, my_mail, read_mail to authenticated;
