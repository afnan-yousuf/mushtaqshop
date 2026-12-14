import { service, readBody, saleRoute } from "@/lib/sale-api";

export const POST = saleRoute(async (request, context, actor) => {
  const { id } = await context.params;
  const data = await service.pay(id, await readBody(request), actor);
  return Response.json({ success: true, data });
});
