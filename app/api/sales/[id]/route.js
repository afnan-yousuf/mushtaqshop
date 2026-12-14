import { Sale, saleRoute } from "@/lib/sale-api";
import { objectId, SaleError } from "@/lib/sale-values.mjs";

export const GET = saleRoute(async (_request, context) => {
  const { id } = await context.params;
  const data = await Sale.findById(objectId(id, "Sale"));
  if (!data) throw new SaleError("Sale not found", 404);
  return Response.json({ success: true, data });
});
