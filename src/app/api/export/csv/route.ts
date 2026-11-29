import {
  buildCsvExportFilename,
  getTodayBangkokIso,
  isValidIsoDate,
} from "@/lib/calculations";
import { buildDailyCsv } from "@/lib/csv";
import { DomainError, getDailyData } from "@/lib/repository";
import { jsonError, NO_STORE_HEADERS } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date")?.trim() || getTodayBangkokIso();
    if (!isValidIsoDate(dateParam)) {
      return jsonError("รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)", 400);
    }
    const data = await getDailyData(dateParam);
    const csv = buildDailyCsv(data);
    return new Response(csv, {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${buildCsvExportFilename(dateParam)}"`,
      },
    });
  } catch (error) {
    if (error instanceof DomainError) {
      return jsonError(error.message, error.statusCode);
    }
    return jsonError("ไม่สามารถส่งออกไฟล์ CSV ได้", 500);
  }
}
