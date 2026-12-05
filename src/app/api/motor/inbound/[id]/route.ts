import { deleteMotorInbound, updateMotorInbound } from "@/lib/motorRepository";
import { DomainError } from "@/lib/repository";
import { jsonError, jsonOk, verifySameOriginMutation } from "@/lib/security";

export const dynamic = "force-dynamic";

function parseEntryId(raw: string): number | null {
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
  const entryId = parseEntryId(id);
  if (entryId === null) {
    return jsonError("รหัสรอบส่งงานไม่ถูกต้อง", 400);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("รูปแบบข้อมูล JSON ไม่ถูกต้อง", 400);
  }

  try {
    const data = await updateMotorInbound(entryId, {
      qtyPcs: body.qtyPcs,
      arrivalTime: body.arrivalTime,
      note: body.note,
    });
    return jsonOk(data);
  } catch (error) {
    if (error instanceof DomainError) {
      return jsonError(error.message, error.statusCode);
    }
    return jsonError("ไม่สามารถแก้ไขรอบส่งงานเข้า Motor ได้", 500);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const blocked = verifySameOriginMutation(request);
  if (blocked) return blocked;

  const { id } = await context.params;
  const entryId = parseEntryId(id);
  if (entryId === null) {
    return jsonError("รหัสรอบส่งงานไม่ถูกต้อง", 400);
  }

  try {
    const data = await deleteMotorInbound(entryId);
    return jsonOk(data);
  } catch (error) {
    if (error instanceof DomainError) {
      return jsonError(error.message, error.statusCode);
    }
    return jsonError("ไม่สามารถลบรอบส่งงานเข้า Motor ได้", 500);
  }
}
