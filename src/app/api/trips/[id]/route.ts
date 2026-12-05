import { deleteTrip, DomainError, updateTrip } from "@/lib/repository";
import { jsonError, jsonOk, verifySameOriginMutation } from "@/lib/security";

export const dynamic = "force-dynamic";

function parseTripId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const blocked = verifySameOriginMutation(request);
  if (blocked) return blocked;

  const { id } = await context.params;
  const tripId = parseTripId(id);
  if (tripId === null) {
    return jsonError("รหัสเที่ยวรถไม่ถูกต้อง", 400);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("รูปแบบข้อมูล JSON ไม่ถูกต้อง", 400);
  }

  try {
    const data = await updateTrip(tripId, {
      truckId: body.truckId,
      tdQty: body.tdQty,
      tbQty: body.tbQty,
      motorQty: body.motorQty,
      departureTime: body.departureTime,
      status: body.status,
      note: body.note,
    });
    return jsonOk(data);
  } catch (error) {
    if (error instanceof DomainError) {
      return jsonError(error.message, error.statusCode);
    }
    return jsonError("ไม่สามารถแก้ไขข้อมูลเที่ยวรถได้", 500);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const blocked = verifySameOriginMutation(request);
  if (blocked) return blocked;

  const { id } = await context.params;
  const tripId = parseTripId(id);
  if (tripId === null) {
    return jsonError("รหัสเที่ยวรถไม่ถูกต้อง", 400);
  }

  try {
    const data = await deleteTrip(tripId);
    return jsonOk(data);
  } catch (error) {
    if (error instanceof DomainError) {
      return jsonError(error.message, error.statusCode);
    }
    return jsonError("ไม่สามารถลบรายการเที่ยวรถได้", 500);
  }
}
