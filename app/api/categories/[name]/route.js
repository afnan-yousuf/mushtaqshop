import { NextResponse } from "next/server";
import Category from "@/models/Category";
import dbConnection from "@/lib/db";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth";


function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request, context) {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  const user = token ? await verifyToken(token) : null;

  // Authentication check
  if (!user) {
    return NextResponse.json({ error: "Please login first" }, { status: 401 });
  }

  // Authorization check
  if (user.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: Admins only" },
      { status: 403 },
    );
  }

  try {
    await dbConnection();
    const { name } = await context.params;
    const query = decodeURIComponent(name || "").trim();

    const filter =
      query === ""
        ? {}
        : {
            $or: [
              { name: { $regex: escapeRegex(query), $options: "i" } },
              { id: { $regex: escapeRegex(query), $options: "i" } },
            ],
          };

    const categories = await Category.find(filter).sort({ id: 1 });
    return NextResponse.json(
      { success: true, data: categories },
      { status: 200 },
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    );
  }
}
