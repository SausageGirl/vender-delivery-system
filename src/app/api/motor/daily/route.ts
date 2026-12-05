import { getTodayBangkokIso } from "@/lib/calculations";
import { getMotorDailyData } from "@/lib/motorRepository";
import { DomainError } from "@/lib/repository";
import { jsonError, jsonOk } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date")?.trim() || getTodayBangkokIso();
    const data = await getMotorDailyData(dateParam);
    return jsonOk(data);
  } catch (error) {
    if (error instanceof DomainError) {
      return jsonError(error.message, error.statusCode);
    }
    return jsonError("ไม่สามารถโหลดข้อมูล Motor ประจำวันได้", 500);
  }
}
