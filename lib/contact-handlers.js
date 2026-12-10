import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth";
import dbConnection from "@/lib/db";

const fields = ["name", "company", "phone", "email", "address", "notes", "status"];
const failure = (error, status) => Response.json({ success: false, error }, { status });

export function contactHandlers(Model) {
  function handler(method) {
    return async (request) => {
      try {
        const token = (await cookies()).get("auth_token")?.value;
        const user = token ? await verifyToken(token) : null;
        if (!user) return failure("Please login first", 401);
        if (user.role !== "admin") return failure("Forbidden: Admins only", 403);

        let body;
        let values;
        if (method !== "GET") {
          try { body = await request.json(); } catch { return failure("Invalid JSON body", 400); }
          if (!body || typeof body !== "object" || Array.isArray(body)) return failure("Invalid request body", 400);
          if (method !== "POST" && (typeof body.id !== "string" || !/^[a-f\d]{24}$/i.test(body.id))) {
            return failure("A valid record ID is required", 400);
          }
          values = {};
          for (const field of fields) {
            if (body[field] !== undefined) {
              if (typeof body[field] !== "string") return failure(`${field} must be text`, 400);
              values[field] = body[field].trim();
            }
          }
          if (method === "POST" && !values.name) return failure("Name is required", 400);
          if (method === "PUT" && !Object.keys(values).length) return failure("No changes provided", 400);
        }

        await dbConnection();
        let data;
        if (method === "GET") data = await Model.find({}).sort({ name: 1, _id: 1 });
        if (method === "POST") data = await Model.create(values);
        if (method === "PUT") data = await Model.findByIdAndUpdate(body.id, { $set: values }, { returnDocument: "after", runValidators: true });
        if (method === "DELETE") data = await Model.findByIdAndDelete(body.id);
        if (!data) return failure("Record not found", 404);
        return Response.json({ success: true, data }, { status: method === "POST" ? 201 : 200 });
      } catch (error) {
        if (error.name === "ValidationError" || error.name === "CastError") return failure(error.message, 400);
        console.error("Contact request failed", error);
        return failure("Unable to complete the request. Please try again.", 500);
      }
    };
  }
  return { GET: handler("GET"), POST: handler("POST"), PUT: handler("PUT"), DELETE: handler("DELETE") };
}
