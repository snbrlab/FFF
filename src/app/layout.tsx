import "./globals.css";
import localFont from "next/font/local";

// 이서윤체 (흥국생명). 단일 굵기라 Bold 는 브라우저 합성. 원본 ttf/otf 는 fonts-src/
const font = localFont({ src: "./fonts/LeeSeoyun-Regular.woff2", weight: "400", variable: "--font-sans-kr", display: "swap" });

export const metadata = { title: "친친친", description: "친구의 친구는 친구다 — 같이 짜는 여행 일정" };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" as const, themeColor: "#33241b" };

export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="ko" className={font.variable}><body>{children}</body></html>;
}
