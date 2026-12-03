import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(req) {
  const { username, password } = await req.json();

  if (username === "admin" && password === "123") {
    const cookieStore = await cookies();
    cookieStore.set("token", "dummy-session-token", {
      httpOnly: true,
      path: "/",
      maxAge: 60 * 60 * 24,
      sameSite: "lax",
    });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json(
    { success: false, message: "Invalid username or password" },
    { status: 401 }
  );
}
