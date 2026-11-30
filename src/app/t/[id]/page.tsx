import TripView from "@/components/TripView";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TripView id={(await params).id} />;
}
