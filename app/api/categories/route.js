import { NextResponse } from "next/server";
import Category from "@/models/Category";
import dbConnection from "@/lib/db";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth";

export async function GET() {

  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  const user = token ? await verifyToken(token) : null;

  // Authentication check
  if (!user) {
    return NextResponse.json({ error: "Please login first" }, { status: 401 });
  }

  // Authorization check
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admins only" }, { status: 403 });
  }

  try {
    await dbConnection();
    const categories = await Category.find({}).sort({ id: 1 });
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

export async function POST(request) {

  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  const user = token ? await verifyToken(token) : null;

  // Authentication check
  if (!user) {
    return NextResponse.json({ error: "Please login first" }, { status: 401 });
  }

  // Authorization check
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admins only" }, { status: 403 });
  }




  try {
    await dbConnection();
    const body = await request.json();
    const newCategory = await Category.create({
      id: body.id,
      name: body.name,
      status: body.status || "active",
    });
    return NextResponse.json(
      { success: true, data: newCategory },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 400 },
    );
  }
}

export async function PUT(request) {
  try {
    await dbConnection();
    const body = await request.json();
    const { id, name, status } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Category ID is required" },
        { status: 400 },
      );
    }

    const updateData = {};
    if (name) updateData.name = name;
    if (status) updateData.status = status;

    const updatedCategory = await Category.findOneAndUpdate(
      { id },
      updateData,
      { new: true },
    );

    if (!updatedCategory) {
      return NextResponse.json(
        { success: false, error: "Category not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { success: true, data: updatedCategory },
      { status: 200 },
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 400 },
    );
  }
}

export async function DELETE(request) {
  try {
    await dbConnection();
    const body = await request.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Category ID is required" },
        { status: 400 },
      );
    }

    const deletedCategory = await Category.findOneAndUpdate(
      { id },
      { status: "inactive" },
      { new: true },
    );

    if (!deletedCategory) {
      return NextResponse.json(
        { success: false, error: "Category not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { success: true, data: deletedCategory, message: "Category deactivated" },
      { status: 200 },
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 400 },
    );
  }
}
