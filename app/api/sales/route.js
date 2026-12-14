import { Sale, service, readBody, saleRoute } from "@/lib/sale-api";

export const GET = saleRoute(async () => {
  const data = await Sale.find({}).select("-requestHash -requestKey -payments -items").sort({ saleDate: -1, createdAt: -1 });
  return Response.json({ success: true, data });
});
export const POST = saleRoute(async (request, _context, actor) => {
  const data = await service.create(await readBody(request), actor);
  return Response.json({ success: true, data }, { status: 201 });
});
