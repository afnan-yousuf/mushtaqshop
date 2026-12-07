import { NextResponse } from "next/server";
import Product from "@/models/Product";
import dbConnection from "@/lib/db";

export async function GET() {
  try {
    await dbConnection();
    const products = await Product.find();
    return NextResponse.json(
      { success: true, data: products },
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
  try {
    await dbConnection();
    const body = await request.json();
    const newProduct = await Product.create({
      sku: body.sku,
      name: body.name,
      price: body.price,
      details: body.details,
      images: body.images,
      cid: body.cid,
      status: body.status || "active",
    });
    return NextResponse.json(
      { success: true, data: newProduct },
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
    const { id, sku, name, price, details, images, cid, status } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Product ID is required" },
        { status: 400 },
      );
    }

    const updateData = {};
    if (sku !== undefined) updateData.sku = sku;
    if (name !== undefined) updateData.name = name;
    if (price !== undefined) updateData.price = price;
    if (details !== undefined) updateData.details = details;
    if (images !== undefined) updateData.images = images;
    if (cid !== undefined) updateData.cid = cid;
    if (status !== undefined) updateData.status = status;

    const updatedProduct = await Product.findByIdAndUpdate(
      id,
      updateData,
      { new: true },
    );

    if (!updatedProduct) {
      return NextResponse.json(
        { success: false, error: "Product not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { success: true, data: updatedProduct },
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
        { success: false, error: "Product ID is required" },
        { status: 400 },
      );
    }

    const deletedProduct = await Product.findByIdAndDelete(id);

    if (!deletedProduct) {
      return NextResponse.json(
        { success: false, error: "Product not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { success: true, data: deletedProduct, message: "Product deleted successfully" },
      { status: 200 },
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 400 },
    );
  }
}

// export async function PUT(request) {
//   try {
//     await dbConnection();
//     const body = await request.json();
//     const { id, name, status } = body;

//     if (!id) {
//       return NextResponse.json(
//         { success: false, error: "Category ID is required" },
//         { status: 400 },
//       );
//     }

//     const updateData = {};
//     if (name) updateData.name = name;
//     if (status) updateData.status = status;

//     const updatedCategory = await Category.findOneAndUpdate(
//       { id },
//       updateData,
//       { new: true },
//     );

//     if (!updatedCategory) {
//       return NextResponse.json(
//         { success: false, error: "Category not found" },
//         { status: 404 },
//       );
//     }

//     return NextResponse.json(
//       { success: true, data: updatedCategory },
//       { status: 200 },
//     );
//   } catch (error) {
//     return NextResponse.json(
//       { success: false, error: error.message },
//       { status: 400 },
//     );
//   }
// }

// export async function DELETE(request) {
//   try {
//     await dbConnection();
//     const body = await request.json();
//     const { id } = body;

//     if (!id) {
//       return NextResponse.json(
//         { success: false, error: "Category ID is required" },
//         { status: 400 },
//       );
//     }

//     const deletedCategory = await Category.findOneAndUpdate(
//       { id },
//       { status: "inactive" },
//       { new: true },
//     );

//     if (!deletedCategory) {
//       return NextResponse.json(
//         { success: false, error: "Category not found" },
//         { status: 404 },
//       );
//     }

//     return NextResponse.json(
//       { success: true, data: deletedCategory, message: "Category deactivated" },
//       { status: 200 },
//     );
//   } catch (error) {
//     return NextResponse.json(
//       { success: false, error: error.message },
//       { status: 400 },
//     );
//   }
// }
