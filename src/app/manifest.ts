import type { MetadataRoute } from "next";

// 홈 화면에 추가(Android·크롬 설치)할 때 쓰는 앱 정보. iOS 는 src/app/apple-icon.png 를 쓴다.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "3F — 친구의 친구는 친구다",
    short_name: "3F",
    description: "같이 짜는 국내 여행 일정",
    start_url: "/",
    display: "standalone",
    lang: "ko",
    background_color: "#f8eee8",
    theme_color: "#3e3b2f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }, // 집을 작게 그린 판: 둥글게 잘려도 안 잘림
    ],
  };
}
