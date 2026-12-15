# 3F — Friend of a Friend is a Friend

> 친구의 친구는 친구다. 처음 보는 사이가 섞인 4명이 **같이 짜고, 같이 쓰고, 같이 보는** 여행 일정 웹앱 (국내 = 카카오 지도, 해외 = 구글 지도).

카카오 로그인 + 링크(초대장)로 입장, 호실은 내 계정 것. 일정(카카오맵) · 가계부(정산) · 편집이력(되돌리기) · 사랑방(메모보드).

## 1. 왜 만드나

- 트리플처럼 **같이 일정을 보고 고치는 앱**이 사라졌다. 4명이 가는데 한 명만 모두를 알고, 나머지는 서로 처음 본다.
- 처음 보는 사이일수록 "누가 이걸 바꿨지?"가 불편의 근원이다 → 투표 대신 **나무위키식 편집이력**(누가·언제·무엇을·되돌리기)을 핵심으로 잡았다.
- 일정만으로는 부족하다 → 지도(동선), 가계부(정산), 공용 메모보드를 한곳에.
- 범위: 국내(카카오맵, 원) + **해외(구글 지도, 외화를 원으로 정산, 일정은 현지 시간 그대로)** — 계획·결정은 `docs/OVERSEAS_PLAN.md`.

## 2. 컨셉: 3층 집에 친구 4명이 입주한다

이름 **3F**는 `F`riend of a `F`riend is a `F`riend 의 F가 세 번이라서 3F이고, 그래서 화면도 **3층짜리 집**이다.

```
        /\   ← 지붕: 3F · 여행 제목 · 날짜 (오른쪽 경사에 굴뚝)
       /  \
 ┌────────────┐
 │ 4F 사랑방   │  공용 메모보드 (포스트잇)
 ├────────────┤  ← 층마다 두꺼운 바닥 벽으로 확실히 분리
 │ 3F 입주민   │  호실 문 301~304 + 공사 일지(편집이력)
 ├────────────┤
 │ 2F 가계부   │  지출 + 정산
 ├────────────┤
 │ 1F 일정     │  지도 + 날짜별 장소 목록
 └────────────┘
 ▒▒▒▒ 현관 ▒▒▒▒  ← 지면 + 현관 매트(D-n · D-DAY · n일차 · 다녀옴)
```

| 앱 기능 | 집 컨셉 | 이유 |
|---|---|---|
| 일정 | **1F** (맨 아래, 로비) | 가장 먼저 쓰는 층이라 현관과 가깝다 |
| 가계부 | **2F** | |
| 편집이력 + 멤버 | **3F 입주민** | 누가 뭘 했는지를 호실별로 본다 |
| 공용 메모 | **4F 사랑방** | 건물 이름(3F)과 어긋나지만 "3층 건물 위에 얹은 옥탑방"으로 둔다 (표지판을 `옥탑`으로 바꿀 여지) |
| 멤버 4명 | 입주민, **301~304호** | 멤버 순서대로 호실 부여 (`unitOf`) |
| 멤버별 색 | 호실 문 색, 창문 색, 포스트잇 색 | 처음 보는 사이에서 "누가 고쳤나"를 이름보다 먼저 색으로 알아본다 |

### 편집이력의 공사 용어

| 동작 | 용어 | 되돌리기 |
|---|---|---|
| 추가 | **신축** | 철거(삭제)로 |
| 수정 | **보수** | 이전 값으로 |
| 삭제 | **철거** | 복원으로 |
| 되돌리기 버튼 | **원상복구** | |

3F의 "공사 일지"에 카드가 아니라 **한 줄짜리 로그**로 쌓인다: `● 14:02  301호 나 [보수] 장소 '초당순두부마을' 시간 수정 (11:30 → 12:00)  원상복구` (앞의 색 동그라미 = 입주민 색).

## 3. 디자인 원칙

- **층 구분이 최우선**: 탭/엘리베이터 방식은 "층이 나뉜 집"처럼 안 보여서 폐기. 집 모양 하나 안에 층을 굵은 바닥 벽으로 나누고, **층 머리를 눌러 층마다 따로 접고 편다**(처음엔 4F 사랑방만 열림, 여러 층 동시에 열 수 있음. 폰에서는 쓰고 접는 식).
- **층별 안내도(넓은 화면만)**: 건물 왼쪽 빈 공간에 안내판 — 층 목록(요약 한 줄 + 펼침 표시, 누르면 펴고 스크롤), 입주민 명부, 모두 펴기/접기. **1층 바닥(지면) 높이에 맞춰 아래 정렬**하고 스크롤해도 따라온다. 폰에서는 숨긴다.
- **집 밖 = 우리 동네(첫 화면)**: (※ 집이 하나라도 있으면 [새 집 짓기]는 **집들 아래**로 내려가고 안내판은 접힌 채 시작. **받은 링크 붙여넣기는 공사 안내판 맨 아래**에 들어 있고, 접혀 있을 땐 버튼 아래 "초대 링크를 받았어요?"가 안내판을 연다. 국내 집은 🎨 로 **지붕 꾸미기**(색 8 + 단색·땡땡이·줄무늬·체크, bobyak 돗자리 꾸미기 방식, `RoofPaint.tsx`) — 나만 보는 꾸미기라 `user_metadata.roofs = {집id: {c, p}}`, 장식장 모형에도 같이) 위에서부터 로고(**작은 집**: 벽돌 지붕 안에 `3F`, 벽 안에 세 줄 `Friend of a` / `Friend is a` / `Friend` 가운데 정렬(층 구분선 없음), 아래에 작은 어두운 잉크색 문, 굴뚝 연기는 열릴 때 한 번 — 모션 줄이기면 생략) · `우리 동네` → **[새 집 짓기] 버튼(공사 테이프 사선 줄무늬 + 안전모 아이콘 + 양옆 라바콘) → 누르면 "공사 개요" 안내판**(아래 가장자리도 테이프)(공사명·공사기간·입주 예정 칩 입력, 적은 순서대로 301호~) → **골목길** → 그 아래로 내가 가 본 집들(지붕 색은 집마다 다름, 간판에 여행 이름, D-n/n일차/다녀옴). 집이 하나도 없으면 안내판이 펼쳐진 채 시작. 집의 ✕는 "동네 목록에서만 빼기"(집은 그대로), 열 때마다 조회해서 삭제돼 없어진 집은 자동으로 빠지고 "철거됐어요"로 알린다(네트워크 오류면 지우지 않음). 로고 옆 **전봇대**(로고 집과 같은 높이, 맨 위 전단지 = 최신 동네 소식, 안 본 소식이면 NEW, 누르면 아래에서 소식 판이 올라옴, 데이터 `src/content/news.ts`). **받은 링크 붙여넣기** 칸(아이폰 홈 화면 앱은 주소창이 없고 카톡 링크가 사파리로 열려서, 앱 안으로 집을 들이는 길) — 붙이면 집이 있는지 확인하고 동네에 넣은 뒤 들어간다. **동네에 보이는 집은 이 브라우저에서 열어 본 집뿐**(`localStorage cc:trips`, 최대 20) — 계정이 없어서 다른 기기·다른 브라우저(iOS 홈 화면 앱은 사파리와 저장소가 따로)에는 안 보인다.
- **집 안 위쪽 줄**: 왼쪽 **`동네로 나가기`** 버튼(→ 첫 화면), 오른쪽 **편지 초대장**(**폰(터치 기기)에서는 공유 창을 바로 열고, 웹(마우스)에서는 링크 복사** — PC 크롬은 `navigator.share` 가 있어도 메일 창이 떠서 버벅인다. 보내면 작은 새가 편지를 물고 날아감, 모션 줄이기 설정이면 생략)과 내 호실 명패(`301호 나`, 누르면 이름 바꾸기). 지붕의 여행 이름은 흰 글자에 짙은 잉크색 배경 띠. 맨 아래 **"집 관리"**에는 **입주민 추가**(새 사람은 맨 뒤 호실을 받고 기존 호실·색은 그대로, 최대 12명. 이름 바꾸기·내보내기는 기록이 끊겨서 일부러 없음)와, **여행 기간 변경**이 있다. 여행 기간은 일정 전체를 바꾸는 일이라 눈에 안 띄게 두고, 바뀌는 내용(1일차 이동·장소/지출 이동 수·일수 변화)을 보여 준 뒤 "알고 있어요" 체크를 해야 저장된다.
- **색 (빈티지: 벽돌·살구·슬레이트·올리브)**: 바탕 옅은 살구 `#F8EEE8` (+ 열린 층 머리 `blush #F1D7C8`) · 잉크 다크 올리브 `#3E3B2F` · 포인트 벽돌 `brick #C05F58`. 멤버색은 벽돌 `#C05F58` · 슬레이트 `#6A7F9C` · 올리브 `#9C9A6B` · 머스터드 `#D4A24C` (6명까지 확장 토큰). 올리브는 글자색으로 쓰면 대비가 낮아 배지는 색 바탕 + 잉크 글자. 토큰은 `src/app/globals.css`의 `@theme` 한 곳.
- **폰트**: 본문 이서윤체(흥국생명), 제목(지붕 3F 로고·층 번호·층 이름·섹션 제목)은 `font-title` = Cloudsofa 남김체(Calligraphr 손글씨, 영문·숫자·문장부호 85자만) + 한글은 이서윤체로 글자 단위 대체. 둘 다 굵기가 하나라 Bold는 브라우저 합성 → 제목은 굵기 대신 크기로 강조.
- **모바일 우선** (폰으로 보는 사람이 대부분):
  - 터치 기기에서 모든 버튼 최소 44px, 입력창 16px 이상(iOS 확대 방지), `100dvh`, safe-area, `theme-color`
  - 열린 층 머리는 스크롤해도 위에 고정(sticky)
  - 1F: 폰에서는 지도가 목록 위. 장소 이름을 누르면 지도 핀 강조
  - 카카오맵: 터치 기기에서는 평소 잠가 두고(페이지 스크롤 우선) 탭하면 조작, "지도 잠금"으로 다시 잠금
  - **함정**: CSS grid 칸은 기본 `min-width:auto`라 안쪽 입력창 폭만큼 벌어져 집 벽을 뚫는다 → 칸마다 `minmax(0,1fr)`, 입력창 `min-w-0`. **iOS 사파리 날짜·시간 칸**은 기본 모양이 `w-full`·`min-w-0` 을 무시하고 넘친다 → `globals.css` 에서 `appearance:none` + `display:block`

## 4. 구현

### 스택
Next.js 15 (App Router) · TypeScript · Tailwind v4 · Supabase(Postgres + RLS) · 카카오맵 JS SDK · Vercel (운영 https://f-f-f.vercel.app). 나중에 PWA → 필요하면 Capacitor로 앱 포장(재작성 없음).

### 접근 제어: 카카오 로그인 + 호실 (`0018_login.sql`, `docs/LOGIN_STEP1.md`)
- **동네·집은 카카오 로그인 필수**(`Gate.tsx` 현관 로그인 화면, 집 링크로 왔으면 `trip_lobby` 로 어느 집·입주민인지 보여 줌). 영수증(`/r`)·구멍가게(`/shop`)는 로그인 없이 그대로.
- 로그인: 카카오(OIDC, 이메일 없이) → `/api/kakao/callback`(code → ID 토큰, `#` 뒤로) → 돌아온 페이지에서 `signInWithIdToken`(`src/lib/auth.ts` `useSession`·`kakaoStart`). **홈 화면 앱(standalone)에서는 `prompt=login`**(카카오톡 앱 자동 로그인으로 넘어가면 사파리로 돌아가 버리거나 막혀서 "버튼이 아무 일 없음"이 됨 → 앱 안에서 카카오계정 화면). **홈 화면 앱은 첫 이동을 가끔 조용히 무시한다**(연타하면 됨) → 누르면 "가는 중…", 2초에 **그 자리에 그대로일 때만**(화면이 떠 있고 `document.hasFocus()` 도 참) 앱이 한 번 더 보내고(확인값 `state` 는 같은 값 재사용 → 어느 이동이 이기든 맞음), 5초 지나도 그대로면 다시 누르기 안내 + 진단 한 줄. **재시도는 포커스까지 확인한다**: 카카오 화면·사파리가 위로 뜨거나 이동이 시작되면 포커스를 잃으므로 그때는 안 보낸다 — 안 그러면 인증 code 가 겹쳐 생겨 카카오 `/oauth/token` 이 `token request rate limit exceeded` 로 막힌다(12-14 제보)(홈화면앱/브라우저·iOS 버전). 버튼은 잠그지 않음. 시작 실패는 문구로. 무작위 값은 `getRandomValues`(`randomUUID` 는 iOS 15.4+). 세션은 `authClient()`(storageKey `fff-auth`) 하나가 기억하고, `tripClient`/`anonClient` 는 `accessToken` 으로 그 토큰을 싣는다(없으면 anon 키 = 예전 그대로). 익명 로그인은 안 쓴다.
- **호실(좌석) `seats`**: 입주한 호실만 행(`slot` = members 의 0부터 번호, 한 집 한 계정 한 호실). 직접 못 읽고(RLS 정책 없음) 함수로만: `claim_seat`(빈 호실만, 옮기기) · `join_new`(새 이름 추가 + 입주) · `release_seat`(내 호실, 또는 입주민이면 남의 호실 = 잃어버린 호실 구제) · `my_trips`/`hide_trip`(동네) · `trip_lobby`·`seat_state`(찼는지·내 것인지만, 남의 user_id 안 보냄). `trip_snapshot` 에 `seats` 가 실린다.
- **이름 = 내 호실 이름**(`members[slot]`). 이름·색·정산은 예전처럼 이름 기준 — 계정은 "어느 이름을 쓸 수 있나"만 정한다. 로그인 후 이 기기의 옛 이름(`cc:nick:<집>`) 호실이 비어 있으면 **자동 입주**. 집 짓기 = 첫 이름(나)으로 301호 자동 입주. 명패 누르기 = 내 호실에서 나가기. **로그인 계정이 정해지면 스냅샷을 다시 받는다**(로그인 처리 전에 받은 스냅샷은 `mine` 을 몰라 내 문도 🔒로 보임). 🔒 문을 눌러도 먼저 `claim_seat` 을 시도 → 내 호실이면 그대로 들어가고, 남의 호실일 때만 "호실 비워 주기" 안내.
- **작성자는 서버가 찍는다**: `stamp_author` 트리거(places·expenses·memos·memo_bundles·visits BEFORE INSERT/UPDATE)가 입주민이면 `updated_by`(visits 는 member)를 호실 이름으로 덮어씀 → `remove_row`·`revert_history`·집게 함수까지 한 번에. `created_by`(★·포스트잇 색)는 안 건드림(되살릴 때 색이 바뀌지 않게).
- **옛 길(링크 헤더 `x-trip-id` + anon)은 아직 열려 있다** → 배포 순서 무관. 로그인한 요청은 `authenticated` 역할이라 0018 이 anon 과 같은 권한을 준다. 닫는 건 `0019`(입주민만 읽기·쓰기, 영수증만 링크 읽기) — 다들 로그인해 들어오는 걸 본 뒤.
- 0018 전이면(스냅샷에 `seats` 없음) 집 화면은 예전처럼 이름 고르기로 동작한다.
- **집들이**(`0021_open_house.sql`, `OpenHouse.tsx`): 로그인 없이 **구경만** 하는 링크 `/w/<코드>`. [초대장]을 누르면 입주 초대장 / 🎉 집들이 초대장(보여 줄 층 4F·3F·2F·1F 고르기, 기본 = 네 층 다) — `open_house(집, 층들)`(입주민만, 코드 16자, 집 id 와 따로) · 집 관리 "집들이 링크 모두 닫기" `close_open_houses`. 구경 `visit_house(코드)`(anon 가능)는 고른 층 데이터만 주고 **집 id 를 모두 뺀다**(행의 trip_id·공사 일지 old/new·사진 경로 — 그래서 사진은 "📷 사진" 자리만). 화면은 같은 집 셸에 읽기 전용 층(메모판은 `onPost` 등이 없으면 구경 모드).
- **방명록**(`0022_guestbook.sql`, `GuestBook.tsx`): 집들이 손님이 직접 남긴 글을 **한 권에 모은다**. 닫힌 노트(`GuestCover`)는 **현관 매트 바로 옆 땅 위 받침대**(House `side` → Ground), 누르면 집 아래에 줄 노트(한 쪽 5줄, 넘기기, 이모지 없음). 손님은 이름(기기에 `cc:guest-name`)+한마디(`sign_guestbook(코드,…)`), 4F 를 보여 준 집들이면 사랑방 포스트잇에 **손님 인덱스**(`p_memo`) — 입주민 색 없이 흰 바탕·점선·줄무늬 끝·"손님 ○○"(이름 같아도 사칭 X), 인덱스는 사랑방에만 보이고 **방명록 노트에는 안 나옴**(같은 표, `memo_id` 있으면 인덱스·없으면 방명록 글). 메모 표와 따로라 손님은 메모를 못 고치고 공사 일지에 안 남는다. 입주민은 집 현관에서 보고 지움(`guestbook_of`·`remove_guestbook`, 사랑방 손님 인덱스 ×도 같은 것). 링크를 닫으면 새 글만 막히고 쓴 글은 남음. 집마다 300장. 견본 `/lab/guestbook`.
- (예전) 방 id 는 추측 불가능한 `uuid` = 링크가 열쇠. 클라이언트가 헤더 `x-trip-id` 를 붙이고 RLS 가 `trip_id = cur_trip()` 인 행만 허용(`0001_init.sql`). 방 생성만 RPC `create_trip()`.

### 데이터 모델 (`supabase/migrations/0001_init.sql`)
| 테이블 | 핵심 컬럼 |
|---|---|
| `trips` | name, start_date, end_date, `members text[]` |
| `places` | trip_id, day(**0 = 4F 가고 싶은 곳 ★**, 1~ = n일차), pos(1024 간격), name, address, lat, lng, kakao_id, time, memo, updated_by |
| `expenses` | trip_id, title, `amount int`(원), paid_by, `paid_among text[]`(낸 사람 여럿 = 똑같이 나눠 냄, null = paid_by 혼자, 여럿이면 paid_by = 첫 사람 — `0020`), `split_among text[]`, category(면세는 해외 집에서만), place_id, updated_by |
| `memos` | trip_id, text(사진만 있으면 비어도 됨), pinned, created_by(포스트잇 색), updated_by, parent_id(있으면 그 메모 아래 인덱스 스티커 = 댓글. 외래키 없음: 원래 메모를 철거하면 숨고 복구하면 다시 보임), **photo**(사진 경로 `<trip>/<uuid>`, 메모당 1장), **bundle_id**(집게 묶음, 외래키 없음) (`0002`, `0006`, `0012`, `0013`) |
| `memo_bundles` | trip_id, title(선택, 20자), cover_id(표지), created_by, updated_by. 남은 메모가 2장 이상일 때만 집게로 보임 (`0013`) |
| `visits` | (trip_id, member) PK, seen_at(서버 시각). 방을 보는 동안 1분마다 upsert → 3F 호실 문의 호수 옆 작은 불이 2분 안 환하게·10분 안 희미하게 켜짐. 이력 안 남김 (`0005_presence.sql`, `src/lib/presence.ts`) |
| `history` | trip_id, at, actor, tbl(places/expenses/memos), row_id, op(INSERT/UPDATE/DELETE), old jsonb, new jsonb |

### 편집이력: 앱이 아니라 DB가 기록한다
- `places`/`expenses`에 `AFTER INSERT/UPDATE/DELETE` 트리거 `log_history()` → 앱 코드가 기록을 빼먹을 수 없다.
- 의미 없는 UPDATE(실제 값 변화 없음, `updated_at`/`updated_by`만 바뀜)는 기록하지 않는다.
- **삭제는 `remove_row()` RPC로만**: 트리거는 "누가 지웠는지" 알 수 없으므로 RPC가 먼저 `updated_by`를 찍고 지운다.
- **원상복구 = `revert_history(id, actor)`**: INSERT는 삭제로, UPDATE/DELETE는 `old` 스냅샷으로 upsert. 되돌린 행동도 새 이력으로 남는다(이력은 지우지 않는 append-only).

### 사랑방 사진·집게 (`0012`, `0013`) — 용량 관리가 핵심
- **메모당 사진 1장.** 원본은 안 올린다: 폰에서 큰 사진(긴 변 1440px, 350KB 넘으면 화질을 낮춰 다시)과 썸네일(480px)만 JPEG로 다시 그려 올린다 → **사진 속 위치 정보(EXIF GPS)도 이때 빠진다**(`src/lib/photo.ts`).
- Storage 버킷 `memo-photos`: 공개(주소를 아는 사람만 = 링크 수준), **파일당 700KB · JPEG만**(서버가 거부). 경로 `<trip_id>/<uuid>.jpg` + `_t.jpg`.
- 앱은 **올리기만** 한다(덮어쓰기·삭제·목록 조회 정책 없음). **집마다 사진 100장**(파일 200개) 상한을 정책에서 센다. 메모를 철거해도 사진은 남아 원상복구 때 같이 돌아온다.
- **전송량 절약**: 포스트잇에는 썸네일만, 누르면 큰 사진. 정리돼서 없어진 사진은 "정리된 사진" 자리만 남긴다.
- **정리(운영자)**: `node scripts/photo-cleanup.mjs`(서비스 키 `SUPABASE_SECRET`) — 사용량(집별) + 정리 대상(지워진 집 · 철거 후 30일 지난 메모 · 하루 넘게 안 쓰인 업로드)을 **미리보기만** 하고, `--go` 를 붙여야 지운다. `--days N` 으로 보관 기간 조절.
- **집게 묶음**: 묶을지는 사용자가 정한다 — 사랑방의 "📎 메모 묶기"(고르기 모드, 고른 뒤 **기존 집게를 누르면 거기에 끼움** — 낱장 1장 + 집게만 있어도 버튼이 보임) 또는 사진 여러 장을 한 번에 붙일 때 "한 집게로 묶어서 붙이기"(기본 켜짐, 둘째 장부터 한 줄 설명). 보드에는 표지 + 겹친 장 + 집게(이름·장수), 누르면 아래에서 판이 올라와 옆으로 넘겨 본다(표지 바꾸기 · 묶음에서 빼기 · 이름 · 집게 풀기). 공사 일지에는 **묶음 단위 한 줄**(집게 만들기·이름 바꾸기·풀기)만 남고 메모 이동·표지 변경은 안 남긴다. 집게 줄은 원상복구 대신 사랑방에서 다시 묶거나 푼다.
- 검증: `supabase/tests/photos.sql`, `bundles.sql` (로컬은 `local_shim.sql`(auth·역할) + `storage_shim.sql`(Storage)로 흉내).
- ※ 마이그레이션 번호: `feat/complex-login` 브랜치가 `0010`·`0011`을 쓰고 있어서 main 은 `0012`부터. `0013`이 `trip_snapshot`을 다시 정의하므로(묶음 추가), 브랜치를 합칠 때 브랜치 `0010`의 `trip_snapshot`(단지 이름 추가)과 **두 내용을 합쳐야** 한다.

### 정산 (`src/lib/settle.ts`)
1. 사람별 순잔액 = 낸 돈 − 부담할 돈. 지출마다 `amount / split_among` 을 내림(`floor`)해 부담, **나머지 끝수는 결제자 부담** (원 단위 정수라 합계가 항상 0).
2. 가장 많이 줄 사람 → 가장 많이 받을 사람으로 반복 → 송금 횟수 ≤ 인원−1.
- **낸 사람 여럿**(`paid_among`, `0020`): 금액 ÷ 인원씩 냄(끝수는 첫 사람 = `paid_by`). 각자 자기 몫을 냈으면 낸 사람 = 나눈 사람 → 정산할 것 없음. 한 명이면 `paid_among` 을 안 보내서 0020 전에도 저장된다.
- **공금 지갑**(DB 변경 없음): 이름이 `공금`인 가상의 사람(`POT`). [＋ 공금 걷기] = 1인 얼마 × 낸 사람 한 줄(해외 집은 지출과 같은 통화 칩으로 통화 선택, 남은 돈은 원 환산)(`split_among ['공금']`, category `공금 걷기`, 쓴 돈 합계에서 빠짐) · 낸 사람 칩 **💰 공금** = `paid_by '공금'`. 2F 위 칸에 남은 돈·걷은 돈·쓴 돈. 정산(`balances`)은 공금을 빼고 **남은 공금을 걷은 비율대로 돌려받은 걸로**(`potShares`, 걷은 기록이 없으면 전원 똑같이 = 다 같이 똑같이 낸 것), 세부내역에 "남은 공금 돌려받음" 줄.
- 저장하지 않고 화면에서 계산. 테스트: `npm test`.
- **중간 정산** (`rounds()`): 지출·송금 기록을 `updated_at` 순으로 쌓다가 송금 기록 직후 모두의 잔액이 0 이 된 시각 = "n차 정산 끝"(저장 안 함, 화면에서 계산). 2F 지출 카드마다 `✓ n차 정산`(흐리게) / 마지막 정산 뒤면 `정산 전`, 요약엔 "n차 정산(날짜) 뒤 새 지출 m건 · 송금 k건 남음". 정산 끝난 지출을 나중에 고치면 `updated_at` 이 바뀌어 "정산 전"으로 돌아온다(실제로 다시 맞춰야 하므로 맞는 동작).
- **세부내용·정산 요청** (`SettleDetail.tsx`): 송금 한 줄의 금액을 누르면 아래에서 판이 올라와 **두 사람 각각** 지출별 `낸 돈 − 내 몫(금액 ÷ n, 끝수는 낸 사람)` ± 송금 기록 → 합계(= 받을/보낼 돈)를 보여 준다. 마지막 중간 정산 이전 줄은 "✓ n차 정산까지 m건" 한 줄로 접고, 정산에 영향 없는 줄(혼자 내고 혼자 쓴·쏜 항목)은 뺀다. 3명 이상이면 "송금 횟수를 줄이려고 모아서 짝짓는다" 안내. **📨 정산 요청 보내기**(`askToSettle`): 남은 송금을 글 + 링크로 공유 창(폰)/복사(PC). **카톡에서 링크가 눌리게** 주소는 글 안에 자기 줄에 혼자 두고, 공유 창엔 `text` 하나만 준다(`url` 을 따로 주면 카톡이 링크를 빼거나 안 눌리게 보냄). 송금 링크를 `qr.kakaopay.com/…`처럼 https 없이 적어도 붙여 준다 — 집 2F 정산 칸과 영수증 정산 아래. 로그인 뒤 우편함으로 이어질 자리.

### 지도·장소 검색
카카오 JS SDK의 `services.Places`를 브라우저에서 직접 호출 → **REST 키/서버 라우트 불필요**. 번호 핀(`CustomOverlay`) + 경로선(`Polyline`). 길찾기는 `map.kakao.com/link/to/이름,위도,경도` 링크(폰에서 카카오맵 앱이 열림). SDK 키는 도메인 등록 필요. **카카오맵 링크로 넣기**(`/api/kakao/place`): 키워드 검색에 안 나오는 가게는 카카오맵 공유 링크(`kko.to`·`place.map.kakao.com/<번호>`·`map.kakao.com/?itemId=`·장소 번호, 공유 문구째도 됨)를 검색 칸에 붙인다 → 서버가 장소 번호를 뽑아 1순위 panel3 JSON(카카오맵 웹이 쓰는 비공식 주소: 이름·주소·좌표), 2순위 장소 페이지 og 태그 + 지도 미리보기 이미지의 `m=경도,위도`(lunchlog 방식)로 이름·주소·좌표를 받는다. 바깥 요청은 kko.to·place-api·place.map.kakao.com 의 **숫자 장소 번호**뿐(입력 주소를 그대로 fetch 하지 않음). 없는 장소 번호는 카카오가 400/404 를 준다(막힌 게 아님). `searchKakao()` 한 곳에서 처리해서 1F·4F `Finder`·영수증 항목이 같이 쓴다.

### 내 집 = `/me` (`MyHome.tsx`, `docs/ME_PLAN.md`) — DB 변경 없음
- 동네 "우리 동네" 아래 **입구 카드**(나무 아치 문 + "○○네 집 →" + "가계부 · 영수증 · 달력 · 장식장", 로그아웃은 그 아래 작게)나 로고 집을 누르면 온다. 여행 집(3층 단면·벽돌 지붕)과 다르게 **방 하나 실내 + 가구 = 기능**(그림 부품 `MyRoom.tsx`): 장식장(다녀온 집 = 끝난 날 < 오늘 → **동네에선 빠짐**) · 창밖 이웃(같은 집·영수증 이름, 창밖 = 이웃 색 **풍선**이 둥실 떠오름(이웃 수만큼 최대 5, 뾰족 지붕 여행 집과 헷갈리지 않게)) · 일력(오늘, 누르면 **여행 간 날 달력**) · 벽 **지도**(국내/세계 택1 — 계정 `user_metadata.map` 에 기억, 벽 그림 이름표도 따라 바뀜): 시작한 집들의 일정 장소(1일차~, 좌표 있는 것) + **영수증 항목 중 📍 카카오 가게를 고른 것**(좌표가 없어 `/api/kakao/place?q=<번호>` 로 찾고 이 기기 `cc:kspot:<번호>` 에 기억 — 한 번만 묻는다, 국내 지도에만)을 집·영수증 색 ★ 핀으로 — 둘 다 "고른 곳"만, 글자로만 적은 건 빠짐, 국내 = 카카오 지도(카카오에서 찾은 곳)·세계 = 구글 지도(구글에서 찾은 곳, 지도마다 그 지도 장소만 — 약관). 지도를 움직이고 멈추면(`onView`, KakaoMap·GoogleMap 공용) 아래 목록이 **지금 보이는 곳만**(집별·날짜) → 확대하면 그 동네에서 간 곳, 줄 누르면 그 핀으로 · 책상 **노트 = 가계부** · **계산기 = 영수증 목록**(정산 남은/끝, 펼치면 내 기준 세부내역 — `SettleDetail.linesOf` 재사용) · 돼지 저금통 · 1층 현관: 집 밖 마당의 우편함(지금은 **청구서** = 내가 보낼 돈, 정산에서 저절로 · 편지는 다음) · 현관문(로그아웃, 동네로는 위 버튼) · 열쇠걸이(내 기본 이름). 누를 수 있는 가구만 살짝 움직임 + 첫 방문 손글씨 안내(`cc:me:tour`).
- 데이터: `my_trips()`(입주한 집·영수증) + 아직 입주 안 한 옛 영수증(꽂이 `cc:receipts` 중 이 기기에서 이름을 고른 것 `cc:nick:<id>`) → 집마다 `trip_snapshot`(내 이름 = 내 호실) → `src/lib/me.ts`: **내 몫** = 정산과 같은 계산(금액 ÷ 나눈 사람 내림, 끝수는 낸 사람, 송금 기록 제외, 남이 쏜 건 0) · 날짜 = 시작일 + (일차−1) · 친구별 = 같이 나눈 지출의 내 몫 합(겹침) · 해외는 원(고정 환율 먼저). 테스트 `src/lib/me.test.ts`.
- 가계부 = **스크랩북**: 한 쪽 = 한 달(시작일 기준, 4장 넘으면 여러 쪽), 그 달 영수증을 테이프로 붙여 두고 **이번 달(없으면 오늘과 가장 가까운 달)부터** 펼친다. 앞날 쪽은 ← 이후, 지난 쪽은 이전 →( 옆으로 밀기, 넘김 애니메이션은 모션 줄이기면 생략). 책 오른쪽 **달 인덱스 탭**으로 바로 가기. 구멍가게 = 흰 감열지 영수증(바코드·지그재그), 여행 집 = 크림색 기차표(국내 벽돌 띠 / 해외 슬레이트 띠, n박·인원). 붙은 종이를 누르면 아래에 펼친 영수증(세부내역). 기간별 숫자(기본 **이번 달**, 지난달·최근 3개월·올해·직접 + 월별 막대·친구랑 쓴 돈·어디에 썼나)는 **📊 통계**에서. **클립** = 내가 만든 모임("회사 동기")에 집·영수증을 하나씩 끼움(붙은 종이 · 계산기 목록의 📎 = 안 펼치고 바로) → 위 칩으로 그 모임 장만. 저장 `user_metadata.clips`(`{id,name,ids}[]`).
- 내 정보는 Supabase Auth `user_metadata`(`home_name`: 집 짓기·계산대의 "첫 번째 = 나" 미리 채움 / `pay_link`: 📨 정산 요청 글에 내가 받을 줄이 있으면 "💸 ○○에게 보내기").

### 영수증 = 동네 구멍가게 (`0016_receipts.sql`, `docs/RECEIPT_PLAN.md`)
- **국내 가벼운 하루 모임**(회식·생일) 정산. 해외는 영수증 대신 집. 동네 **로고 집 왼쪽의 작은 구멍가게**(오른쪽 전봇대와 짝, 새 집 짓기보다 작게) → 누르면 **구멍가게 안 `/shop`**(집처럼 페이지 전환: 큰 가게 앞면) → [영수증 끊기] = 계산대(이름·날짜·같이한 사람, "최근에 같이한 사람" 칩) → `/r/<id>`.
- **DB 는 집과 같은 표**: `trips.kind = 'receipt'`(하루, `create_receipt`) → 지출·정산(`settle.ts`)·송금 기록(`category '정산'`)·이력·원상복구·헤더 RLS·`trip_snapshot` 그대로. 항목 칸만 더함: `expenses.time`(선택)·`expenses.kakao_id`(📍 카카오 가게, places 표는 안 거침 — 항목의 "무엇/어디" 칸 글자로 바로 찾기, `Plan.tsx` `searchKakao` 공용).
- 화면 `ReceiptView`/`Receipt`: 종이 한 장(머리·항목·합계·정산 [보냈어요]·고친 기록(되돌리기)·바코드·지그재그, 다 끝나면 "정산 끝" 도장). **보기는 이름 없이 바로**(앱 안 쓰는 사람도), 고칠 때 처음 한 번 "누구세요?"(참석자 칩, `cc:nick:<id>`). **로그인했으면 이름 고르기 = 그 이름 칸에 입주**(`claim_seat`, 집과 같은 `seats` — 서버 변경 없음): 다른 계정이 고른 이름은 🔒, 어느 기기·앱에서든 내 이름, 내 집 가계부는 `my_trips` 로 영수증도 계정에서 가져온다(옛 기기 이름은 열 때 비어 있으면 자동 입주, "바꾸기" = `release_seat`). 꽂이 ✕ 는 `hide_trip` 도 → 내 집에서도 빠지고, 다시 열면 같은 칸 `claim_seat` 으로 돌아온다. 같은 영수증에 입주한 계정끼리 = 친구(`docs/FRIENDS_PLAN.md`). 늦게 온 사람 ＋. **쏜다**: 항목마다 "🎉 ○○가 쏜다" → `category '쏨'` + `split_among=[낸 사람]`(정산에서 저절로 빠짐, DB 변경 없음), 영수증엔 "언니가 쐈어요", 합계 아래 "쏜 것 · 나눈 것 1인당". **찢기**(`0017_receipt_delete.sql`): 영수증 맨 아래 "영수증 찢기" → trips 삭제(영수증만 허용하는 RLS 정책, 집은 여전히 앱에서 못 지움, 지출·일지 cascade·되돌릴 수 없음). 꽂이에서만 빼기는 펼친 꽂이의 ✕(`forgetReceipt`). 열었는데 없는 영수증은 꽂이에서 자동으로 빠진다.
- 꽂이: 이 기기에 기억(`cc:receipts` 30장, 집 목록 `cc:trips` 와 따로) → 송곳에 꽂힌 **다발**(정산 남은 장이 위), 누르면 목록. 정산 남은 영수증이 있으면 가게 위에 빨간 "정산 n" 딱지. 최근에 같이한 사람 `cc:people`. 로직 `src/lib/receipts.ts`. **로그인하면 꽂이는 계정(`user_metadata.receipts`)에도 올라가 폰·사파리·홈 화면 앱(저장소가 따로)끼리 합쳐진다**(`syncShelf`: 계정 꽂이 + 이 기기 꽂이를 합쳐 양쪽을 맞춤 · `rememberReceipt`/`forgetReceipt` 는 로그인 상태면 계정도 갱신, 바뀐 게 없으면 5초 폴링마다 쓰지 않게 건너뜀). 로그아웃 상태면 이 기기만.
- 영수증 링크를 `/t/` 로 열면 `/r/` 로(반대도). 받은 링크 붙여넣기도 영수증이면 `/r/`. 로그인 뒤(`feat/login`)에도 **영수증만 링크로 읽기**를 남긴다.
- 검증: `supabase/tests/receipts.sql`. 견본 `/lab/receipt`.

### 해외 집 (`0015_overseas.sql`, `docs/OVERSEAS_PLAN.md`)
- **집마다 지역** `trips.region`(나라 코드 소문자 2자, 기본 `kr`). `kr` = 카카오 지도·검색, 그 밖 = **구글 지도**(`GoogleMap.tsx`, 해외 집에서만 스크립트 로드) + 구글 장소 검색(`Place.searchByText`, 필드 id·이름·주소·위치 **4개 고정** = 요금 등급 유지). 고르는 곳은 집 짓기 "어디로"·집 관리 "여행지"(`RegionPick.tsx`). 나라 표는 `src/lib/region.ts` 한 곳(이름은 `Intl.DisplayNames`, 국기는 코드에서. 빈 지도의 처음 위치는 나라 약 50곳만 — 나머지는 세계 지도로 시작해 장소를 넣으면 핀으로 맞춘다).
- **장소 id**: 장소는 `kakao_id` 또는 `google_id` 중 하나. 같은 장소 판단은 `placeKey()`. **지도에는 그 지도에서 찾은 장소만** 핀을 찍는다(구글 약관: 구글 장소는 구글 지도 위에서만) — 여행지를 바꾸면 다른 지도 장소는 목록에만 "다른 지도에서 찾은 곳". 해외 장소 길찾기 링크는 없음(결정).
- **나라별 집 모양**: 지붕만 바꾼다(`House.tsx` `ROOF`/`RoofShape`, 동네 작은 집도 같은 모양): 국내 벽돌 · 일본 휘어 내린 기와 · 중화권 들린 처마 · 유럽 망사르드 · 미주 갬브럴(꺾인 박공)+흰 테두리 · 동남아 초가+야자수. 그 밖 나라 = 국내 모양 + 국기.
- **외화** (`src/lib/money.ts`): `expenses.currency`, `amount`는 **그 통화의 최소 단위 정수**(원·엔 그대로, 달러·페소 = 1/100; IDR·TWD 는 0자리로 취급). 정산·합계·송금은 **원**: 지출마다 `round(금액 × 환율)` → `settle.ts` 그대로.
- **환율**: 최신 값은 `/api/rates`(서버가 open.er-api.com 을 12시간 캐시, 키 없음, 하루 1번 갱신, 출처 표시 필요). 2F 환율 줄에서 **"환율 고정"** 또는 직접 고치면 `trips.rates`(`{"PHP":{"r":20.6,"by":"나","at":"2026-12-04"}}`)에 저장돼 더 안 움직인다(trips 는 공사 일지 대상이 아니라 by/at 로 남김). 통화는 지출마다 칩으로(현지·쓴 통화·원·달러 + 다른 통화).
- 구글 키: `NEXT_PUBLIC_GOOGLE_MAPS_KEY`(웹사이트·API 제한), 벡터 지도 ID `NEXT_PUBLIC_GOOGLE_MAP_ID`. 과금 = 지도 불러오기·검색 버튼 1회씩 → 지도 인스턴스 재사용, 입력 중 검색 X. 콘솔에 **하루 상한·예산 알림**.
- 순서 무관 배포: 국내 집 짓기는 옛 `create_trip` 인자 4개 그대로, 동네 점검은 `select("*")` → 0015 적용 전에도 안 깨진다(해외 집만 0015 필요).
- 검증: `supabase/tests/overseas.sql`, `npm test`(통화 환산 포함).

### 동기화·로딩 속도
- **한 번에 가져오기**: 집을 열 때 방·장소·지출·메모·일지(최근 200건)·방문 기록을 DB 함수 `trip_snapshot()`(`0009_snapshot.sql`) 한 번으로 받는다(왕복 1번). SECURITY INVOKER 라 헤더 RLS 가 그대로 적용된다(`supabase/tests/snapshot.sql`로 검증). **함수가 없으면(0009 적용 전) 앱이 `PGRST202` 를 보고 예전 방식(쿼리 6개)으로 돌아간다** — 적용 순서는 상관없다.
- **저장해 둔 걸 먼저 그리기**: 마지막으로 본 집 내용을 `localStorage cc:snap:<방id>`(최근 5곳만)에 두고, 다시 열면 "불러오는 중…" 없이 바로 그린 뒤 새 데이터로 바꾼다. 방이 사라졌으면 저장본을 지운다.
- **폰트 미리 받기 끔**: 이서윤체(1.3MB)는 `preload:false` — 글자가 시스템 글꼴로 먼저 뜨고 폰트가 오면 바뀐다(첫 화면 데이터·스크립트와 다운로드를 다투지 않게).
- **5초 폴링**(탭이 숨겨져 있으면 멈춤). 이유: Supabase Realtime `postgres_changes`는 RLS를 JWT로 평가해서 헤더 기반 RLS와 맞지 않고, 4명이면 폴링으로 충분. 느리면 방 id 채널 broadcast("바뀜" 신호 → 재조회)로 교체 예정.
- **미룬 것**: 폴링 때 바뀐 게 있을 때만 받기(일지는 3F 열 때만), 카카오 지도 스크립트 늦게 불러오기. Supabase 프로젝트 지역이 서울이 아니면 요청마다 지연이 붙는다(지역은 못 바꿈).

### 디렉터리
```
src/app/page.tsx            첫 화면 = 우리 동네 (새 집 짓기 공사 안내판 → 골목길 → 내가 가 본 집들)
src/app/t/[id]/page.tsx     여행방 (→ components/TripView)
src/app/r/[id]/page.tsx     영수증 (→ components/ReceiptView)
src/app/w/[code]/page.tsx   집들이 = 로그인 없이 구경만 (→ components/OpenHouse)
src/app/shop/page.tsx       구멍가게 안 (영수증 끊기·꽂이)
src/app/me/page.tsx         내 집 (→ components/MyHome)
src/app/lab/me/page.tsx     내 집 견본 = 같은 MyHome 에 가짜 데이터(`demo` prop, 로그인·DB 없이, 저장 안 됨)
src/app/lab/design/page.tsx  디자인 견본(12-15 "AI스럽다" 피드백): 같은 영수증을 A 종이·도장 / B 공사장 두 방향으로. 캡처 docs/design_A.png·design_B.png
src/app/demo/page.tsx       데모. Supabase/카카오 없이 메모리 상태 (House·Doors·LogRow·MemoBoard 는 실제 앱과 공유)
src/app/lab/overseas/page.tsx  해외 집 디자인 견본(가짜 데이터, 0015 없이) · /lab/receipt 영수증 견본: 지붕 6종·작은 집·나라 고르기·구글 지도·외화 가계부. 구글 키 리퍼러 제한상 로컬은 3000 포트
                            ※ /lab/… 시험 페이지는 첫 화면 "받은 링크 붙여넣기" 칸에 `/lab/login` 처럼 붙여도 간다(홈 화면 앱엔 주소창이 없어서)
src/app/error.tsx           화면이 터지면 Next 기본 "Application error" 대신 진짜 오류 문구·경로·iOS 버전 + 새로고침(배포 직후 옛 조각 파일 ChunkLoadError 는 한 번 저절로 새로고침)
src/app/globals.css         디자인 토큰(@theme) + 모바일 공통 규칙
src/app/fonts/              이서윤체·Cloudsofa 공식 원본 ttf (변환 금지)
src/app/icon.png · apple-icon.png · manifest.ts, public/icon-*.png   앱 아이콘(메인 로고와 같은 집)·홈 화면 추가 정보. `python3 scripts/make-icons.py` 로 다시 만든다(Pillow, Cloudsofa 폰트 필요)
src/components/             MyHome·MyRoom(내 집 방·가구), Gate(현관 로그인 화면), SettleDetail(정산 세부내용 판·정산 요청 글), Shop(로고 옆 작은 가게 ShopKiosk · /shop 가게 앞면·계산대·꽂이 다발), ReceiptView·Receipt(영수증 한 장), MiniHouse(동네의 작은 집), GoogleMap(해외 지도·검색), RegionPick(여행지 고르기·바꾸기), NewsPole(로고 옆 전봇대·동네 소식 판), PasteLink(받은 링크 붙여넣기), AddMembers(집 관리: 입주민 추가), House(지붕·층·안내도·호실 문·현관문 셸), Invite(편지 초대장 버튼), TripDates(여행 기간 변경), TripView, Plan(1F), Ledger(2F), Residents(3F), Lounge(4F 메모), Wishes(4F 가고 싶은 곳 ★), KakaoMap
src/content/news.ts         동네 소식(릴리스 노트) 데이터 — 9. 작업 원칙 참고
src/lib/photo.ts            사진 줄이기·올리기·주소
src/lib/region.ts · money.ts 나라 표(모양·통화·지도 가운데) · 외화 자릿수·표시·원 환산·최신 환율 훅
src/app/api/rates/route.ts  최신 환율(1단위당 원, 12시간 캐시)
src/app/api/kakao/place/route.ts  카카오맵 링크 → 장소(이름·주소·좌표), 하루 캐시
scripts/photo-cleanup.mjs   사진 용량 점검·정리(운영자, 기본 미리보기 · --go 로 삭제)
src/lib/                    me(+test: 내 집 가계부·정산·이웃 계산), auth(카카오 로그인·세션), supabase(세션 클라이언트·헤더+토큰 클라이언트), settle(+test), who(멤버 색·호실), types
supabase/migrations/        0001_init.sql, 0002_memos.sql, 0003_wishlist.sql(places.day ≥ 0), 0004_trip_delete.sql(방 삭제 시 연쇄 삭제는 이력 안 남김), 0005_presence.sql(visits: 지금 보는 입주민), 0006_memo_replies.sql(memos.parent_id: 메모 아래 인덱스 스티커), 0007_places_created_by.sql(places.created_by: 별표한 사람 → ★ 색), 0008_history_noise.sql, 0009_snapshot.sql(trip_snapshot: 집 데이터 한 번에), 0012_memo_photos.sql(사랑방 사진·버킷·상한·정리 함수), 0013_memo_bundles.sql(집게 묶음, trip_snapshot 에 묶음), 0015_overseas.sql(지역·통화·고정 환율·google_id, create_trip 인자 6개), 0016_receipts.sql(trips.kind·영수증 끊기·항목 시간/카카오 id), 0017_receipt_delete.sql(영수증만 찢기), 0018_login.sql(호실 seats·입주 함수·작성자 트리거·authenticated 권한), 0020_payers.sql(expenses.paid_among·원상복구가 새 칸까지), 0021_open_house.sql(집들이 구경 링크), 0022_guestbook.sql(방명록·손님 인덱스)
supabase/tests/rls.sql      로컬 Postgres 검증(이력·복원·다른 방 차단). snapshot·photos·bundles·receipts·overseas·login.sql 도 같은 방식
fonts-src/                  폰트 원본 (git 제외, 라이선스)
```

## 5. 지금 상태

| 항목 | 상태 |
|---|---|
| 새 디자인(3층 집, 사랑방, 호실, 공사 일지, 모바일) | 실제 앱 `/t/[id]`·첫 화면·입장(호실 문 고르기)에 이식 완료, `/demo` 와 셸 공유 |
| DB 마이그레이션 | `0001_init.sql`·`0002_memos.sql` 작성, PGlite(WASM Postgres)로 검증 후 **Supabase에 적용 완료(2026-11-30)**. 실제 프로젝트에서 헤더 RLS(다른 방·헤더 없음 차단, 쓰기 거부)·이력·삭제자 기록·원상복구 확인 |
| 카카오 JS 키 | 미설정 (`.env.local`) |
| 검증 | 정산 `npm test` ✓, 로컬 Postgres RLS/이력/복원 ✓, `next build` ✓. **카카오맵 실동작, 실기기 모바일은 미검증** |

## 6. 실행

```bash
cp .env.example .env.local
#  NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY (publishable 키 가능)
#  NEXT_PUBLIC_KAKAO_JS_KEY  (developers.kakao.com → 플랫폼 > Web 에 localhost:3000 + 배포 도메인)
#  NEXT_PUBLIC_GOOGLE_MAPS_KEY / NEXT_PUBLIC_GOOGLE_MAP_ID  (해외 집. Vercel 에도 같은 이름)
#  ※ service_role / secret 키는 쓰지 않는다. 브라우저에 노출되는 값만 NEXT_PUBLIC_ 에.
# Supabase SQL Editor 에 supabase/migrations/ 의 파일을 번호 순서로 통째로 실행 (main: 0001~0009, 0012, 0013, 0015, 0016, 0017, 0018, 0020, 0021, 0022 / 0010·0011 은 feat/complex-login 브랜치)
npm run dev          # http://localhost:3000  (/demo 에서 새 디자인)
npm test             # 정산 로직
```

## 7. 로드맵

1. 지도·장소 검색 브라우저 실동작 확인(카카오 키 연결됨), 실기기 모바일 확인
2. PWA(manifest·아이콘·홈 화면 추가), Vercel 배포(도메인을 카카오에 등록)
3. 나중에: 구글 장소 좌표 30일 갱신(약관 확인 후), 동시 수정 충돌, Realtime broadcast, 영수증 사진, 송금 딥링크, Capacitor 앱

## 8. 알아둘 함정

- **Node 18**: Tailwind는 `4.3.3` 고정(4.3.5+는 ESM 전용 magic-string 때문에 빌드 실패). `@tailwindcss/oxide-linux-x64-gnu`는 npm optional 의존성 버그로 빠지므로 **optionalDependencies**로 고정 (devDependency로 두면 Windows/macOS에서 `npm install`이 EBADPLATFORM으로 실패).
- **폰트 라이선스**: 이서윤체는 웹 임베딩·상업 사용 가능, "임의 수정·개작 후 재배포 금지, 배포되는 형태 그대로 사용" → woff2 변환본을 지우고 **공식 TTF 원본(1.3MB)**을 그대로 쓴다. 저장소가 **공개**라서 폰트 파일(`src/app/fonts/`)은 **git 에서 제외**(.gitignore). 원본은 Supabase Storage 공개 버킷 `fonts`에 두고, 빌드 전 `scripts/fetch-fonts.mjs`(npm prebuild)가 `FONT_BASE_URL`(= `<SUPABASE_URL>/storage/v1/object/public/fonts`, Vercel 환경변수)에서 받아 온다 → Git 자동 배포에서도 빌드된다. 로컬은 `src/app/fonts/`에 파일이 있으면 받지 않는다. 버킷 파일 이름은 `LeeSeoyun-Regular.ttf`, `Cloudsofa_namgim-Regular.ttf`(layout.tsx 와 같아야 함). 예전에 커밋된 이서윤체 woff2 는 git 기록에 남아 있다. 제주돌담체는 웹폰트 사용 시 별도 문의 문구가 있어 **앱에서 뺐다**(`fonts-src/`에만 보관, git 제외). 제목 영문은 Cloudsofa 남김체: 상업적 사용·웹 임베딩 가능, **파일 수정·복제·재배포 금지** → woff2로 변환하지 않고 원본 TTF(`src/app/fonts/Cloudsofa_namgim-Regular.ttf`)를 그대로 쓴다. 공개 저장소에 커밋하면 재배포가 되므로 **저장소는 비공개 유지**.
- **Tailwind v4 는 클래스에 안 쓴 `@theme` 변수를 CSS 에 안 넣는다** → 인라인 `var(--color-m4)` 가 비어서 까맣게 나왔다. `@theme static` 으로 전부 내보낸다.
- 키: `.env*`는 git 제외. secret 키는 앱 코드에 쓰지 않는다.
- **카카오 JS 키는 맛집지도(lg_yummy_way) 카카오 앱과 공유**: 새 앱에서 카카오맵(OPEN_MAP_AND_LOCAL)을 켜면 유료라서 기존 앱 키를 재사용. 배포 도메인은 그 앱의 플랫폼 > Web 에 추가해야 한다. REST API 키를 넣으면 SDK가 401(`appKeyType is REST_API_KEY`).

> **남은 일·집에서 이어서 하기**: `docs/BACKLOG.md` (큰 계획은 `feat/complex-login` 브랜치의 `docs/PLAN.md`)

## 9. 작업 원칙
- **동네 소식(릴리스 노트)도 같이 쓴다**: 사용자에게 보이는 변경(새 기능·고침·없앤 기능)이 생기면 **같은 커밋에서** `src/content/news.ts` 맨 위 버전에 한 줄 더한다.
  - 쓰는 사람 말투로 한 줄("공사 일지 날짜·시간을 두 줄로" O / "LogRow when() 분리" X). 내부 작업(빌드·DB 정리·리팩터)은 안 쓴다.
  - 태그는 공사 일지와 같은 **신축**(새 기능) · **보수**(고침) · **철거**(없앤 기능).
  - 아직 배포 전인 묶음이면 맨 위 버전에 더하고, 새로 배포할 묶음이면 맨 위에 새 버전(`0.x`)·날짜·제목을 연다. 맨 위 버전이 바뀌면 안 본 사람에게 로고 옆 전봇대 전단지에 NEW 가 뜬다.
- 코드를 고치면 이 문서(README.md = CLAUDE.md)도 같은 커밋에서 고친다.
