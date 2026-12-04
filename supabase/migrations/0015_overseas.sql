-- 해외 집 (docs/OVERSEAS_PLAN.md): 집마다 지역·현지 통화·고정 환율, 구글 장소 id, 지출 통화
-- 0014 는 feat/complex-login 합치기(trip_snapshot 합치기)용으로 비워 둔다.
-- trip_snapshot 은 to_jsonb 라 새 칸이 자동으로 실린다 → 재정의하지 않는다.

-- 집: 지역(나라 코드 소문자 2자, 'kr' = 국내 = 카카오 지도) · 현지 통화 · 고정 환율
-- rates = {"PHP": {"r": 20.6, "by": "나", "at": "2026-12-04"}} (1단위당 원). 없는 통화는 앱이 최신 환율을 쓴다.
-- ponytail: trips 는 공사 일지 대상이 아니라 환율 고정은 by/at 로만 남긴다
alter table trips add column region text not null default 'kr' check (region ~ '^[a-z]{2}$');
alter table trips add column currency text not null default 'KRW' check (currency ~ '^[A-Z]{3}$');
alter table trips add column rates jsonb;

-- 장소: 구글 지도에서 찾은 장소의 id. 장소는 kakao_id 또는 google_id 중 하나를 가진다
alter table places add column google_id text;

-- 지출: 통화. amount 는 그 통화의 최소 단위 정수(원·엔·동 = 그대로, 달러·페소 = 1/100). 기존 지출은 모두 원
alter table expenses add column currency text not null default 'KRW' check (currency ~ '^[A-Z]{3}$');

-- 집 짓기: 지역·통화를 받는다. 같은 이름 함수가 둘이면 호출이 모호해지므로 옛 4개짜리를 먼저 지운다.
-- 기본값이 있어서 옛 앱(인자 4개)도 그대로 된다.
drop function create_trip(text, date, date, text[]);
create function create_trip(p_name text, p_start date, p_end date, p_members text[], p_region text default 'kr', p_currency text default 'KRW')
returns uuid language sql security definer as $$
  insert into trips (name, start_date, end_date, members, region, currency)
  values (p_name, p_start, p_end, p_members, p_region, p_currency) returning id
$$;
grant execute on function create_trip to anon;
