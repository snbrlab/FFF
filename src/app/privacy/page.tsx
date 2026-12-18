// 개인정보 처리방침 (12-18). 바뀌면 시행일을 고치고 동네 소식(news.ts)에 한 줄. 로그인 없이 읽힌다.
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "개인정보 처리방침 · 3F" };

const H = ({ children }: { children: ReactNode }) => <h2 className="mb-2 mt-8 font-title text-lg">{children}</h2>;
const Row = ({ a, b }: { a: ReactNode; b: ReactNode }) => <tr className="border-t border-ink/10 align-top"><td className="w-24 py-2 pr-3 text-ink/70">{a}</td><td className="py-2">{b}</td></tr>;

export default function Privacy() {
  return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-8 text-sm leading-relaxed">
      <a href="/" className="text-xs text-ink/50 underline">동네로</a>
      <h1 className="mt-3 font-title text-2xl">개인정보 처리방침</h1>
      <p className="mt-1 text-ink/55">3F(f-f-f.vercel.app) · 운영 snbrlab · 시행일 2026년 12월 18일</p>
      <p className="mt-4">3F는 친구들과 여행 일정·가계부·메모를 같이 쓰는 웹 서비스예요. 서비스에 꼭 필요한 정보만 받고, 받은 정보는 아래 목적에만 써요.</p>

      <H>1. 받는 정보와 쓰는 곳</H>
      <table className="w-full"><tbody>
        <Row a="카카오 로그인" b="카카오 회원번호(계정 구분값), 카카오 닉네임 — 로그인, 내 호실 확인, 마이페이지 이름 기본값" />
        <Row a="직접 적는 것" b="호실 이름·기본 이름, 여행 일정·장소·지출·메모·사진, 쪽지, 친구에게 붙인 이름·그룹, 카카오페이 송금 링크(선택) — 서비스 기능" />
        <Row a="집들이 방명록" b="손님이 적은 이름과 글 (로그인 없이 남김)" />
        <Row a="알림을 켜면" b="이 폰의 알림 받을 주소(푸시 구독 정보) — 쪽지·딩동 알림" />
        <Row a="자동으로 남는 것" b="접속 기록(IP 주소, 브라우저 정보, 접속 시각) — 서버 운영·오류 확인. 기기별 설정(최근 본 집 등)은 쿠키 대신 그 기기 브라우저 저장소에만 둬요" />
      </tbody></table>
      <p className="mt-2 text-ink/60">이메일, 전화번호, 실명은 받지 않아요. 사진은 올리기 전에 폰에서 줄이면서 위치 정보(EXIF)를 지워요.</p>

      <H>2. 보관 기간</H>
      <p>집·영수증·계정이 있는 동안 보관하고, 지우면 바로 삭제해요. 집 철거·영수증 찢기는 그 안의 기록이 함께 지워지고, 사진 파일은 운영자가 정기적으로 정리할 때(지워진 지 30일 지난 것) 삭제돼요. 접속 기록은 아래 서비스 업체의 보관 정책에 따라 자동으로 지워져요.</p>

      <H>3. 다른 사람에게 보이는 것</H>
      <p>정보를 팔거나 다른 회사에 넘기지 않아요. 다만 서비스 특성상 내가 적은 내용은 같은 집·영수증의 입주민에게 보이고, 집들이 링크를 받은 사람은 링크를 만든 사람이 고른 층을 로그인 없이 볼 수 있어요. 쪽지는 받는 친구만 봐요.</p>

      <H>4. 맡기는 곳 (처리 위탁·국외 이전)</H>
      <p className="mb-2 text-ink/60">서비스를 돌리기 위해 아래 업체의 서버를 써요. 서비스를 쓸 때 인터넷으로 전송되고, 이용하는 동안(또는 업체의 보관 기간 동안) 보관돼요.</p>
      <table className="w-full"><tbody>
        <Row a={<>Supabase Inc.<br /><span className="text-ink/50">미국 회사 · 서버 호주(시드니)</span></>} b="모든 저장 정보(로그인 계정, 집·영수증 기록, 사진, 쪽지, 알림 구독 정보)" />
        <Row a={<>Vercel Inc.<br /><span className="text-ink/50">미국</span></>} b="웹사이트 호스팅, 알림 보내기 — 접속 기록, 알림 내용" />
        <Row a={<>카카오<br /><span className="text-ink/50">한국</span></>} b="로그인, 국내 지도·장소 검색 — 검색어, 접속 정보" />
        <Row a={<>Google LLC<br /><span className="text-ink/50">미국</span></>} b="해외 집 지도·장소 검색 — 검색어, 접속 정보" />
        <Row a={<>Apple · Google 푸시 서비스</>} b="알림을 켠 폰으로 알림 전달 — 알림 내용" />
      </tbody></table>

      <H>5. 내 정보 지우기·고치기</H>
      <p>앱 안에서: 호실 비우기·이사 나가기, 집 철거(혼자 사는 집), 영수증 찢기, 쪽지 지우기, 알림 끄기, 이름 바꾸기. 계정과 모든 기록을 지우고 싶거나, 내 정보를 보거나 고치거나 처리를 멈춰 달라고 하고 싶으면 아래 메일로 알려 주세요. 확인한 뒤 지체 없이 처리해요.</p>

      <H>6. 지키는 방법</H>
      <p>모든 통신은 암호화(HTTPS)돼요. 데이터베이스는 입주한 사람만 그 집 기록을 읽고 쓸 수 있게 막혀 있고, 관리용 비밀 키는 앱에 넣지 않아요.</p>

      <H>7. 만 14세 미만</H>
      <p>만 14세 미만은 이 서비스를 쓰지 않도록 해 주세요. 알게 되면 해당 정보를 지워요.</p>

      <H>8. 문의 (개인정보 보호책임자)</H>
      <p>snbrlab · <a className="underline" href="mailto:snbrlab@gmail.com">snbrlab@gmail.com</a></p>

      <H>9. 바뀌면</H>
      <p>이 방침이 바뀌면 시행일을 고치고 동네 전봇대 소식으로 알려요.</p>
    </main>
  );
}
