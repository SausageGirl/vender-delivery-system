import { DeliveryTrackerApp } from "@/components/DeliveryTrackerApp";
import { getTodayBangkokIso } from "@/lib/calculations";
import { getDailyData } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const today = getTodayBangkokIso();
  const initialData = await getDailyData(today);
  return <DeliveryTrackerApp initialData={initialData} />;
}
