import { DomainError, upsertDailyPlan } from "@/lib/repository";
import { jsonError, jsonOk, verifySameOriginMutation } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  const blocked = verifySameOriginMutation(request);
  if (blocked) return blocked;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("รูปแบบข้อมูล JSON ไม่ถูกต้อง", 400);
  }

  try {
    const data = await upsertDailyPlan({
      date: body.date,
      tdPlan: body.tdPlan,
      tbPlan: body.tbPlan,
      tdStockLg: body.tdStockLg,
      tbStockLg: body.tbStockLg,
      tdNg: body.tdNg,
      tbNg: body.tbNg,
      motorPlan: body.motorPlan,
      motorStockLg: body.motorStockLg,
      motorNg: body.motorNg,
    });
    return jsonOk(data);
  } catch (error) {
    if (error instanceof DomainError) {
      return jsonError(error.message, error.statusCode);
    }
    return jsonError("ไม่สามารถบันทึกแผนการผลิตประจำวันได้", 500);
  }
}
