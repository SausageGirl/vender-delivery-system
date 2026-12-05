import { createTrip, DomainError } from "@/lib/repository";
import { jsonError, jsonOk, verifySameOriginMutation } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = verifySameOriginMutation(request);
  if (blocked) return blocked;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("รูปแบบข้อมูล JSON ไม่ถูกต้อง", 400);
  }

  try {
    const result = await createTrip({
      date: body.date,
      truckId: body.truckId,
      lane: body.lane,
      tdQty: body.tdQty,
      tbQty: body.tbQty,
      motorQty: body.motorQty,
      departureTime: body.departureTime,
      status: body.status,
      note: body.note,
    });
    return jsonOk(result, 201);
  } catch (error) {
    if (error instanceof DomainError) {
      return jsonError(error.message, error.statusCode);
    }
    return jsonError("ไม่สามารถบันทึกเที่ยวส่งสินค้าได้", 500);
  }
}
