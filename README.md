# 친친친 — 친구의 친구는 친구다

4명이 같이 짜는 국내 여행 일정 웹앱. 로그인 없음, 링크 하나로 입장.
**일정(카카오맵) · 가계부/정산 · 편집이력(되돌리기)**

## 구조
- Next.js 15 + Supabase(Postgres) + Tailwind. 로그인 없이 방 id(비밀 uuid)를 아는 사람만 접근.
  클라이언트가 `x-trip-id` 헤더를 보내고 RLS(`cur_trip()`)가 그 방 행만 허용 (`supabase/migrations/0001_init.sql`).
- **편집이력**: `places`/`expenses` 의 모든 변경을 트리거가 `history` 에 OLD/NEW 로 기록. 되돌리기=`revert_history()`.
  삭제는 작성자 기록 위해 `remove_row()` RPC 로만.
- **지도/검색**: 카카오맵 JS SDK 의 `services.Places` (REST 키 불필요). 도메인 등록 필요.
- **정산**: `src/lib/settle.ts` (원 단위 정수, 끝수는 결제자 부담, 송금 ≤ 인원-1).
- 동기화는 5초 폴링 (`TripView.tsx`). 느리면 Realtime 으로.

## 실행
```
cp .env.example .env.local   # Supabase URL/anon key, Kakao JS key
# Supabase SQL editor 에 supabase/migrations/0001_init.sql 적용
npm run dev
```
Node 18: tailwind 는 4.3.3 고정 (4.3.5+ 는 magic-string ESM 때문에 빌드 실패), 폰트는 이서윤체(src/app/fonts, 원본 fonts-src/). oxide-linux 바인딩은 devDependency 로 고정.

## 검증
- `npm test` — 정산 로직
- 로컬 Postgres: `0001_init.sql` 적용 후 `supabase/tests/rls.sql` (이력 4건·복원·다른 방 차단)
- **미검증**: 실제 Supabase 연동(PostgREST 의 `request.headers`), 카카오맵 SDK 실동작(키 필요)

## 나중에
해외(외화·환율), 동시편집 충돌, Realtime, 영수증, 송금 딥링크, Capacitor 앱 포장
