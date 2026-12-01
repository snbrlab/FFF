import ComplexView from "@/components/ComplexView";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ComplexView id={(await params).id} />;
}
