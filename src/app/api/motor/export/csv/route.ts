import {
  formatBangkokCompactHHmm,
  getTodayBangkokIso,
} from "@/lib/calculations";
import { buildMotorCsvFilename, buildMotorDailyCsv } from "@/lib/motorCsv";
import { getMotorDailyData } from "@/lib/motorRepository";
import { DomainError } from "@/lib/repository";
import { jsonError, NO_STORE_HEADERS } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date")?.trim() || getTodayBangkokIso();
    const data = await getMotorDailyData(dateParam);
    const csv = buildMotorDailyCsv(data);
    const filename = buildMotorCsvFilename(
      data.date,
      formatBangkokCompactHHmm(),
    );

    return new Response(csv, {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof DomainError) {
      return jsonError(error.message, error.statusCode);
    }
    return jsonError("ไม่สามารถส่งออก CSV ของ Motor ได้", 500);
  }
}
