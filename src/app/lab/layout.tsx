// /lab: 링크로만 들어가는 시험 페이지들 (검색에 안 걸리게)
export const metadata = { title: "3F 실험실", robots: { index: false, follow: false } };

export default function LabLayout({ children }: { children: React.ReactNode }) {
  return children;
}
