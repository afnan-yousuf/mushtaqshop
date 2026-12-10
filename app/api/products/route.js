import { NextResponse } from "next/server";
import Product from "@/models/Product";
import dbConnection from "@/lib/db";
import cloudinary from "@/lib/cloudinary";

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

    // 1. Switch from request.json() to request.formData()
    const formData = await request.formData();

    const sku = formData.get("sku");
    const name = formData.get("name");
    const price = Number(formData.get("price"));
    const qty = formData.get("qty") ? Number(formData.get("qty")) : 0;
    const details = formData.get("details");
    const cid = formData.get("cid");
    const status = formData.get("status") || "active";

    // 2. Get all uploaded image files (works for single or multiple images)
    const files = formData.getAll("images");

    if (!files || files.length === 0) {
      return NextResponse.json(
        { success: false, error: "At least one product image is required" },
        { status: 400 }
      );
    }

    // 3. Upload each image to Cloudinary
    const uploadedImageUrls = [];

    for (const file of files) {
      // Skip if empty file input
      if (!file || typeof file === "string" || file.size === 0) continue;

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      const uploadResult = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          { folder: "bootcamp_products" },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        uploadStream.end(buffer);
      });

      uploadedImageUrls.push(uploadResult.secure_url);
    }

    // 4. Create Product using your exact schema fields
    const newProduct = await Product.create({
      sku,
      name,
      price,
      qty,
      details,
      images: uploadedImageUrls, // Array of Cloudinary URLs
      cid,
      status,
    });

    return NextResponse.json(
      { success: true, data: newProduct },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 400 }
    );
  }
}

export async function PUT(request) {
  try {
    await dbConnection();
    const body = await request.json();
    const { id, sku, name, price, qty, details, images, cid, status } = body;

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
    if (qty !== undefined) updateData.qty = qty;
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
