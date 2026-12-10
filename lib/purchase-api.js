import mongoose from "mongoose";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth";
import dbConnection from "@/lib/db";
import Purchase from "@/models/Purchase";
import Product from "@/models/Product";
import Supplier from "@/models/Supplier";
import { purchaseService } from "./purchase-service.mjs";
import { PurchaseError } from "./purchase-values.mjs";

export { Purchase };
export const service = purchaseService({ Purchase, Product, Supplier, connection: mongoose.connection, newId: () => new mongoose.Types.ObjectId() });
export async function readBody(request) {
  try { return await request.json(); } catch { throw new PurchaseError("Invalid JSON body"); }
}
export function purchaseRoute(action) {
  return async (request, context) => {
    try {
      const token = (await cookies()).get("auth_token")?.value;
      const user = token ? await verifyToken(token) : null;
      if (!user) throw new PurchaseError("Please login first", 401);
      if (user.role !== "admin") throw new PurchaseError("Forbidden: Admins only", 403);
      await dbConnection();
      return await action(request, context, String(user.userId || user.id || user.sub || user.email || "admin"));
    } catch (error) {
      const status = error.status || (error.name === "ValidationError" ? 400 : 500);
      if (status === 500) console.error("Purchase request failed", error);
      const message = error.code === 20 ? "Purchases require MongoDB transactions. Use MongoDB Atlas or a replica set." : status === 500 ? "Unable to save or load this purchase. Please retry." : error.message;
      return Response.json({ success: false, error: message }, { status });
    }
  };
}
