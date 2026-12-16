-- 홈 화면 앱 푸시 알림 (12-16). 알림은 전부 "쪽지"(letters)에서 나간다: 쪽지가 생기면 DB 가 Vercel /api/push 를 부르고(pg_net), 거기서 그 사람 폰들로 보낸다.
-- 쪽지 종류: swap_ask·swap_result(0026) + bill(누가 정산 요청 → 보낼 돈 있는 입주민) + guest(집들이 방명록 새 글 → 입주민).
-- DB ↔ Vercel 은 공유 비밀값(push_config.secret = Vercel PUSH_SECRET)으로 서로 확인 — Supabase 비밀 키는 안 쓴다.
-- ※ 적용 전에: Supabase → Database → Extensions 에서 pg_net 켜기. 적용 뒤: push_config 에 url·secret 두 줄 넣기(README).

-- 폰마다 알림 주소(구독). 직접 못 읽고 함수로만
create table push_subs (
  endpoint text primary key,
  user_id uuid not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index on push_subs (user_id);
alter table push_subs enable row level security;
create table push_config (k text primary key, v text not null); -- url · secret (운영자만 SQL 로)
alter table push_config enable row level security;

create function save_push(p_endpoint text, p_p256dh text, p_auth text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  insert into push_subs (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
create function drop_push(p_endpoint text) returns void language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = p_endpoint and user_id = auth.uid()
$$;

-- Vercel /api/push 가 부른다: 비밀값이 맞으면 그 사람 구독들 · 죽은 구독 지우기
create function push_targets(p_secret text, p_user uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)), '[]'::jsonb)
  from push_subs where user_id = p_user and p_secret = (select v from push_config where k = 'secret')
$$;
create function push_gone(p_secret text, p_endpoint text) returns void language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = p_endpoint and p_secret = (select v from push_config where k = 'secret')
$$;

-- 쪽지 종류 늘리기
alter table letters drop constraint letters_kind_check;
alter table letters add constraint letters_kind_check check (kind in ('swap_ask', 'swap_result', 'letter', 'bill', 'guest'));

-- 정산 요청 → 청구서 쪽지: 보낼 돈이 있는 이름들(화면이 계산)의 입주 계정에게. 나는 빼고, 같은 집 같은 사람은 12시간에 한 번
create function send_bills(p_names text[]) returns int language plpgsql security definer set search_path = public as $$
declare t trips; me text; n int;
begin
  select * into t from trips where id = cur_trip();
  if t.id is null or not is_member(t.id) then return 0; end if;
  me := seat_name(t.id);
  insert into letters (to_user, from_user, trip_id, kind, body)
  select s.user_id, auth.uid(), t.id, 'bill', jsonb_build_object('trip', t.name, 'from_name', me, 'to_name', t.members[s.slot + 1], 'path', case when t.kind = 'receipt' then '/r/' else '/t/' end || t.id || '#settle')
  from seats s
  where s.trip_id = t.id and s.user_id <> auth.uid() and t.members[s.slot + 1] = any(p_names)
    and not exists (select 1 from letters l where l.trip_id = t.id and l.to_user = s.user_id and l.kind = 'bill' and l.created_at > now() - interval '12 hours');
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function save_push, drop_push, send_bills from public;
grant execute on function save_push, drop_push, send_bills to authenticated;
grant execute on function push_targets, push_gone to anon, authenticated; -- 비밀값으로만 열린다

-- 방명록 새 글(인덱스 말고 방명록에 직접 쓴 것) → 그 집 입주민 모두에게 쪽지
create function guest_letters() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.memo_id is not null then return new; end if;
  insert into letters (to_user, trip_id, kind, body)
  select s.user_id, new.trip_id, 'guest', jsonb_build_object('trip', t.name, 'from_name', new.name, 'text', left(new.text, 60), 'path', '/t/' || t.id)
  from seats s join trips t on t.id = s.trip_id where s.trip_id = new.trip_id;
  return new;
end $$;
create trigger guestbook_letters after insert on guestbook for each row execute function guest_letters();

-- 쪽지가 생기면 Vercel 로 (pg_net 비동기, 실패해도 쪽지는 그대로 남는다)
create function push_letter() returns trigger language plpgsql security definer set search_path = public as $$
declare u text := (select v from push_config where k = 'url'); s text := (select v from push_config where k = 'secret');
begin
  if u is null or s is null then return new; end if;
  begin
    perform net.http_post(url := u, body := jsonb_build_object('to_user', new.to_user, 'kind', new.kind, 'trip_id', new.trip_id, 'body', new.body),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s));
  exception when others then null; -- pg_net 이 없거나 실패해도 쪽지 쓰기는 막지 않는다
  end;
  return new;
end $$;
create trigger letters_push after insert on letters for each row execute function push_letter();
