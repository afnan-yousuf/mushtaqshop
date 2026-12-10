import { service, readBody, purchaseRoute } from "@/lib/purchase-api";

export const POST = purchaseRoute(async (request, context, actor) => {
  const { id } = await context.params;
  const data = await service.pay(id, await readBody(request), actor);
  return Response.json({ success: true, data });
});
