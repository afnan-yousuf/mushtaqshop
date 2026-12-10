import { Purchase, service, readBody, purchaseRoute } from "@/lib/purchase-api";

export const GET = purchaseRoute(async () => {
  const data = await Purchase.find({}).select("-requestHash -requestKey -payments -items").sort({ purchaseDate: -1, createdAt: -1 });
  return Response.json({ success: true, data });
});
export const POST = purchaseRoute(async (request, _context, actor) => {
  const data = await service.create(await readBody(request), actor);
  return Response.json({ success: true, data }, { status: 201 });
});
