import OpenHouse from "@/components/OpenHouse";
// 집들이: 로그인 없이 구경 (Gate 없음)
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  return <OpenHouse code={(await params).code} />;
}
