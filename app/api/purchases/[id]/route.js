import { Purchase, purchaseRoute } from "@/lib/purchase-api";
import { objectId, PurchaseError } from "@/lib/purchase-values.mjs";

export const GET = purchaseRoute(async (_request, context) => {
  const { id } = await context.params;
  const data = await Purchase.findById(objectId(id, "Purchase"));
  if (!data) throw new PurchaseError("Purchase not found", 404);
  return Response.json({ success: true, data });
});
