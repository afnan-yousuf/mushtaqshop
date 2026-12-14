import mongoose from "mongoose";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth";
import dbConnection from "@/lib/db";
import Sale from "@/models/Sale";
import Product from "@/models/Product";
import Customer from "@/models/Customer";
import { saleService } from "./sale-service.mjs";
import { SaleError } from "./sale-values.mjs";

export { Sale };
export const service = saleService({ Sale, Product, Customer, connection: mongoose.connection, newId: () => new mongoose.Types.ObjectId() });
export async function readBody(request) {
  try { return await request.json(); } catch { throw new SaleError("Invalid JSON body"); }
}
export function saleRoute(action) {
  return async (request, context) => {
    try {
      const token = (await cookies()).get("auth_token")?.value;
      const user = token ? await verifyToken(token) : null;
      if (!user) throw new SaleError("Please login first", 401);
      if (user.role !== "admin") throw new SaleError("Forbidden: Admins only", 403);
      await dbConnection();
      return await action(request, context, String(user.userId || user.id || user.sub || user.email || "admin"));
    } catch (error) {
      const status = error.status || (error.name === "ValidationError" ? 400 : 500);
      if (status === 500) console.error("Sale request failed", error);
      const message = error.code === 20 ? "Sales require MongoDB transactions. Use MongoDB Atlas or a replica set." : status === 500 ? "Unable to save or load this sale. Please retry." : error.message;
      return Response.json({ success: false, error: message }, { status });
    }
  };
}
