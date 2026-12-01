-- 관리사무소 방송: 운영자(관리자)가 모든 사용자에게 보내는 한 줄 공지. 메인·단지·집 화면 맨 위 전광판에 흐른다.
-- 쓰기는 앱에서 막는다(정책 없음) → 운영자가 Supabase 대시보드 Table Editor 나 SQL 로만 넣는다.
--   예) insert into notices (text, ends_at) values ('12/7 새벽 2~3시 점검이 있어요', '2026-12-07 03:00+09');
-- 읽기는 누구나, 게시 기간(starts_at ~ ends_at) 안의 것만.
create table notices (
  id bigserial primary key,
  text text not null check (char_length(text) between 1 and 200),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,                               -- 비우면 계속
  created_at timestamptz not null default now()
);
alter table notices enable row level security;
create policy notices_read on notices for select using (starts_at <= now() and (ends_at is null or ends_at > now()));
grant select on notices to anon;
