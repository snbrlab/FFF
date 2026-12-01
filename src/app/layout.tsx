import "./globals.css";
import localFont from "next/font/local";

// 이서윤체 (흥국생명). 라이선스가 "배포 형태 그대로 사용"이라 공식 TTF 원본을 그대로 쓴다(변환 금지). 단일 굵기라 Bold 는 브라우저 합성
const font = localFont({ src: "./fonts/LeeSeoyun-Regular.ttf", weight: "400", variable: "--font-sans-kr", display: "swap", preload: false }); // preload:false = 1.3MB 폰트가 첫 화면 데이터·스크립트와 다운로드를 다투지 않게
// 제목용: Cloudsofa 남김체 (영문·숫자·문장부호만). 라이선스가 파일 수정 금지라 원본 TTF 그대로 쓴다. 한글은 글자 단위로 이서윤체로 넘어간다
const title = localFont({ src: "./fonts/Cloudsofa_namgim-Regular.ttf", weight: "400", variable: "--font-title-en", display: "swap" });

export const metadata = { title: "3F", description: "Friend of a Friend is a Friend — 친구의 친구는 친구다. 같이 짜는 국내 여행 일정" };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" as const, themeColor: "#3e3b2f" };

export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="ko" className={`${font.variable} ${title.variable}`}><body>{children}</body></html>;
}
