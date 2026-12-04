# 해외 집 계획 (구글 지도 · 외화) — 2026-12-04

> 결정(12-03): 국내 집 = 카카오(지금 그대로), 해외 집 = **구글 지도**. 일정 시간은 **현지 시간 그대로**.
> 준비 완료(12-04): 새 Google Cloud 프로젝트 · 결제 연결 · Maps JavaScript API + Places API(New) 켬 · 3F 전용 키(웹사이트·API 제한 확인) · 벡터 지도 ID.
> `.env.local`: `NEXT_PUBLIC_GOOGLE_MAPS_KEY`, `NEXT_PUBLIC_GOOGLE_MAP_ID` (Vercel 에도 같은 이름).

## 0. 지금 카카오에 묶여 있는 곳
| 어디 | 무엇 |
|---|---|
| `KakaoMap.tsx` | 지도 그리기: 번호 핀·★ 핀(CustomOverlay), 경로선, 선택 핀 강조, 핀 누르기, 터치 기기 지도 잠금, 크기 바뀌면 다시 맞춤 |
| `Plan.tsx` `Finder` | 장소 검색(`services.Places().keywordSearch`) → 결과 `Hit`(카카오 모양) |
| `Plan.tsx`·`Wishes.tsx` | 장소 저장 시 `kakao_id`, 길찾기 `map.kakao.com/link/to/…`, 장소 링크 `place.map.kakao.com/<id>` |
| `Wishes.tsx`·`TripView.tsx`·`Residents.tsx` | 같은 장소 판단·★에서 일정에 넣기 판단을 `kakao_id`로 |
| `Ledger.tsx`·`settle.ts`·`expenses.amount` | 금액 = 원 단위 정수, 화면 `won()` |

> **구현(12-04, `feat/overseas`)**: 계획과 달라진 점 — 마이그레이션은 **`0015_overseas.sql` 하나**(지역·통화·환율·google_id 한 번에), 환율 고정·수정은 trips 가 공사 일지 대상이 아니라서 `trips.rates`에 **누가·언제(by/at)**를 같이 적어 환율 줄에 보여 준다. 30일 좌표 갱신(`fetched_at`)은 아직 안 함(약관 원문 확인 후).

## 1. 단계 (단계마다 배포 가능, 국내 집은 어느 단계에서도 그대로)
> 결정(12-04): 지역은 나중에 바꿀 수 있음 · 대표 나라 하나 · 환율은 자동(최신) · 집마다 통화별 환율 하나 · 해외 길찾기 없음 · **로그인보다 해외 먼저**.

### A. 집마다 지역 + 구글 지도 + 나라별 집 모양
1. **DB `0015_trip_region.sql`**
   - `trips.region text not null default 'kr'` (나라 코드 소문자 2자, `check (region ~ '^[a-z]{2}$')`). 기존 집은 모두 `kr`.
   - `create_trip(…, p_region text default 'kr')`: **옛 4개짜리 함수를 먼저 지우고** 5개짜리를 만든다(같은 이름 함수가 둘이면 호출이 모호해짐).
   - `places.google_id text` 한 칸만 더한다. 장소는 `kakao_id` 또는 `google_id` 중 하나를 가진다 = "어느 지도에서 찾은 장소인지 + 그 지도의 장소 번호". 같은 장소 판단(★ 중복)도 둘 중 있는 것으로. 기존 데이터는 안 건드린다.
   - `trip_snapshot`은 `to_jsonb(t)`라 새 칸이 자동으로 실린다 → 재정의 불필요(브랜치 0014 와 안 부딪힘).
   - 앱이 먼저 배포돼도 안 깨지게: `region`이 없으면 `kr`.
2. **지도 고르기**: 집의 `region`이 `kr`이면 `KakaoMap`, 아니면 `GoogleMap`. 둘은 같은 props(`places, sel, star, pinColor, onPick, size`).
   - **핀은 그 지도에서 찾은 장소만** 찍는다(카카오 지도엔 `kakao_id` 장소, 구글 지도엔 `google_id` 장소 + 직접 적은 장소). 지역을 바꿔서 다른 지도 장소가 남으면 목록에만 보이고 "다른 지도에서 찾은 곳" 표시 — 구글 약관상 구글 장소는 구글 지도 위에서만.
3. **`GoogleMap.tsx`** (해외 집에서만 스크립트를 부른다)
   - 로드: `maps.googleapis.com/maps/api/js?key=…&v=weekly&loading=async&libraries=marker,places` (한 번만, Promise 캐시).
   - `new google.maps.Map(el, { mapId, disableDefaultUI: true, zoomControl: true, clickableIcons: false })`.
   - 번호 핀·★ 핀 = `AdvancedMarkerElement`의 `content`에 **지금과 같은 핀 HTML**. 경로선 `Polyline`, 범위 `fitBounds`.
   - 터치 기기 지도 잠금: 카카오와 같은 동작(`gestureHandling` `"none"` ↔ `"greedy"`).
   - 같은 지도 인스턴스 재사용(폴링마다 새 지도 X) — **지도 불러오기 횟수로 과금**.
4. **검색**: `Finder`가 지역을 보고 카카오 `keywordSearch` 또는 구글 `Place.searchByText({ textQuery, fields: ["id","displayName","formattedAddress","location"], language: "ko", region, maxResultCount: 10 })`. 결과는 공통 모양 `{ kakao_id | google_id, name, address, lat, lng }`. **받는 필드는 이 4개로 고정**(늘면 요금 등급이 오른다).
5. **해외 장소 링크·길찾기는 없음**(결정). 국내 집은 지금 그대로.
6. **집 짓기에서 지역 고르기**: 공사 개요에 "어디로?" 줄 — `국내`/`해외` 두 칸 토글(기본 국내) → 해외면 나라 목록 하나(위에 "자주 가는 곳", 아래 "전체(가나다)"). 처음엔 나라 칩 15개였는데 지저분해서 바꿈(12-04). 나라 이름은 `Intl.DisplayNames(["ko"], { type: "region" })`, 국기 이모지는 코드에서 만든다. 집 관리에서 나중에 바꿀 수 있다(바꾸면 위 2번 경고).
7. **나라별 집 모양** — 지붕(+작은 장식)만 바꾸고 층 구조는 같게. 동네의 작은 집(MiniHouse)과 집 안 지붕 둘 다.
   | 모양 | 나라(region) | 특징 |
   |---|---|---|
   | 국내(지금) | kr | 벽돌 지붕 |
   | 일본집 | jp | 완만한 기와 지붕, 처마선 |
   | 중국집 | cn tw hk mo | 끝이 들린 처마, 붉은 기둥 |
   | 유럽집 | 유럽 나라들 | 가파른 박공 지붕, 반목조 무늬 |
   | 미국집 | us ca gu mp au nz | 갬브럴(꺾인 박공) 청록 지붕 + 흰 테두리 (구현: 빌딩·다락 창은 안 예뻐서 뺌) |
   | 동남아집 | vn th ph id my sg kh la mm | 방갈로 초가 + 술 장식 + 오른쪽 야자수 (기둥 위 집은 층 구조라 보류) |
   | 그 밖 | 나머지 | 국내 모양 + 국기 |
   - 나라→모양은 `src/lib/region.ts` 한 곳의 표. 색은 지금 팔레트 안에서.
8. 동네 소식 새 버전: `[신축] 해외 여행 집: 나라별 집 모양 + 구글 지도로 일정과 가고 싶은 곳을 찍어요`.

### B. 외화
1. **DB `0016_expense_currency.sql`**
   - `expenses.currency text not null default 'KRW'` (ISO 4217). `amount`는 **그 통화의 최소 단위 정수**(원·엔은 그대로, 달러·페소는 1/100). 기존 지출은 모두 원 → 바뀌는 것 없음.
   - `trips.rates jsonb` = **고정한 환율**(`{"PHP": 24.1, "USD": 1395}`, 1단위당 원). 비어 있는 통화는 최신 환율을 쓴다. 표를 새로 만들지 않아 RLS·`trip_snapshot` 재정의가 필요 없다.
   - `trips.currency`(그 집의 현지 통화, 나라에서 추정: jp→JPY, ph→PHP…).
2. **최신 환율**: Next 라우트 `/api/rates` → `https://open.er-api.com/v6/latest/KRW` (키 불필요, 166개 통화 — PHP·VND·TWD 포함 확인 12-04, **하루 1번 갱신**, CORS 없음이라 서버에서 받는다). 라우트는 12시간 캐시라 사용자가 많아도 바깥 호출은 하루 몇 번. 화면에 출처 표시(무료 사용 조건). 실패하면 마지막 고정값 → 그것도 없으면 직접 입력.
   - "실시간"의 현실: 무료는 하루 1번 값. 여행 정산엔 충분하고, 카드사 실제 환율과도 어차피 조금 다르다.
3. **집마다 통화별 환율 하나 + 고정**: 여행 중엔 매일 최신 값을 따라가고, 2F 환율 줄에서 **"환율 고정"**(정산 전에 한 번) 또는 통화 하나를 직접 고치면 그 값이 `trips.rates`에 저장돼 더 안 움직인다. 고정·수정은 공사 일지에 남긴다(정산이 바뀌므로). 고정 전엔 정산 위에 "환율이 매일 바뀌는 중" 표시.
4. **여러 통화(필리핀처럼 원·달러·페소)**: 통화는 **지출마다** 고른다. 금액 칸 옆 칩 = 현지 통화(기본) · 원 · 달러 + "다른 통화". 이 집에서 한 번이라도 쓴 통화는 칩에 계속 뜬다. 환율 줄에는 쓴 통화만 나온다.
5. **정산은 원으로**: 지출마다 `round(금액 / 10^자릿수 × 환율)`로 원 환산 → 지금 `settle.ts` 그대로. 송금 기록(정산 행)은 원.
6. **표시**: 지출 목록 `₱1,200 (≈ 29,000원)`, 합계·1인당·송금은 원, 통화별 소계도. 자릿수·기호는 `Intl.NumberFormat`.
7. `settle.test.ts`에 통화 환산 테스트(끝수·0자리/2자리 통화).
8. 동네 소식: `[신축] 외화 가계부: 페소·달러로 적고 원으로 정산해요`.

### C. 마무리
- README/CLAUDE.md(지도 두 가지, 지역, 집 모양, 외화, 키·제한·상한), `.env.example`에 구글 두 줄.
- 로컬 DB 테스트(`supabase/tests/region.sql`, `currency.sql`).
- 화면 확인: 이 서버의 Playwright(파이썬, 크로미움)로 localhost 해외 집 스크린샷(지도·핀·검색·집 모양 6종) → 마지막은 폰에서.

## 2. 비용·약관 (구글)
- 과금 단위: **지도 불러오기**(1F·4F 지도를 열 때 1회씩), **장소 검색**(검색 버튼 1회 = 1건). 4명 규모면 월 무료 사용량 안일 가능성이 크고, **하루 상한**(콘솔)이 최후의 안전장치.
- 검색은 버튼을 눌렀을 때만. 같은 검색어는 잠깐 기억.
- ⚠️ **약관상 구글 장소 정보는 오래 보관할 수 없다**(장소 id 는 계속 보관 가능, 좌표는 30일까지라고 알고 있음 — 적용 전 약관 원문 확인). 대응안: `places.fetched_at`을 두고 30일 지난 구글 장소는 열 때 좌표만 다시 받는다(필드 location 만 → 저렴).

## 3. 정한 것 (12-04)
1. 지역은 나중에 바꿀 수 있다 → 다른 지도에서 찾은 장소는 목록에만.
2. 여러 나라 여행은 대표 나라 하나.
3. 환율은 자동(open.er-api.com, 하루 1번 값) + 고정 버튼 + 직접 수정.
4. 집마다 통화별 환율 하나. 여러 통화는 지출마다 통화를 고르는 것으로 해결.
5. 해외 길찾기 없음.
6. **순서: 해외(A → B) 먼저, 로그인은 그다음.** 해외는 `trip_snapshot`을 안 건드려서 브랜치 합치기(0014)가 더 어려워지지 않는다. 작업은 `main`에서 새 브랜치 `feat/overseas`, 마이그레이션 0015·0016.

## 4. 작업량 감
- A: DB 1개 + GoogleMap + 검색 분기 + 나라 고르기 + 집 모양 6종(지붕 SVG). 가장 큼.
- B: DB 1개 + 환율 라우트 + 가계부 입력·표시·환율 줄 + 정산 환산·테스트.
- C: 문서·테스트·확인.
