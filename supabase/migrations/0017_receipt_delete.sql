-- 영수증 찢기: 링크(헤더)를 가진 사람은 **영수증만** 지울 수 있다. 집(kind='house')은 여전히 앱에서 못 지운다.
-- 지우면 지출·송금 기록·일지가 cascade 로 같이 지워진다(0004: 방 삭제에 딸린 연쇄 삭제는 일지에 안 남김) → 되돌릴 수 없다.
-- ponytail: 로그인 전이라 링크 = 권한. 로그인(0018~) 뒤엔 참석자만으로 좁힌다.
create policy trips_del_receipt on trips for delete using (id = cur_trip() and kind = 'receipt');
grant delete on trips to anon; -- 지울 수 있는 행은 위 정책(영수증)뿐
