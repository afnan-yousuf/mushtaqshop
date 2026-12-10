"use client";

import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function EditProductClient({ id }) {
  const router = useRouter();

  const [categories, setCategories] = useState([]);
  const [product, setProduct] = useState(null);
  const [form, setForm] = useState({
    sku: "",
    name: "",
    price: "",
    qty: "0",
    details: "",
    cid: "",
    status: "active",
    images: [""],
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchCategories();
    fetchProduct();
  }, [id]);

  async function fetchCategories() {
    try {
      const res = await fetch("/api/categories", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setCategories(data.data);
      }
    } catch (err) {
      // non-fatal
    }
  }

  async function fetchProduct() {
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        const p = data.data.find((x) => x._id === id) || null;
        setProduct(p);
        if (p) {
          setForm({
            sku: p.sku || "",
            name: p.name || "",
             price: p.price || "",
             qty: p.qty ?? 0,
             details: p.details || "",
            cid: p.cid || "",
            status: p.status || "active",
            images: Array.isArray(p.images) && p.images.length > 0
              ? [...p.images]
            : [""],
          });
        }
      }
    } catch (err) {
      Swal.fire("Error", err.message || "Failed to load product", "error");
    }
  }

  function setField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleImageChange(index, e) {
    const images = [...form.images];
    images[index] = e.target.value;
    setForm({ ...form, images });
  }

  function addImage() {
    setForm({ ...form, images: [...form.images, ""] });
  }

  function removeImage(index) {
    if (form.images.length <= 1) return;
    setForm({
      ...form,
      images: form.images.filter((_, i) => i !== index),
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const images = form.images
        .map((url) => url.trim())
        .filter((url) => url.length > 0);

      const res = await fetch("/api/products", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          sku: form.sku,
          name: form.name,
           price: Number(form.price),
           qty: Number(form.qty),
           details: form.details,
          images,
          cid: form.cid,
          status: form.status,
        }),
      });

      const data = await res.json();

      if (data.success) {
        Swal.fire("Success", "Product updated successfully", "success");
        router.push("/dashboard/products");
      } else {
        Swal.fire("Error", data.error || "Failed to update product", "error");
      }
    } catch (err) {
      Swal.fire("Error", err.message || "Failed to update product", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "You want to delete this product?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
    });

    if (!result.isConfirmed) {
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch("/api/products", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      const data = await res.json();

      if (data.success) {
        Swal.fire("Success", "Product deleted successfully", "success");
        router.push("/dashboard/products");
      } else {
        Swal.fire("Error", data.error || "Failed to delete product", "error");
      }
    } catch (err) {
      Swal.fire("Error", err.message || "Failed to delete product", "error");
    } finally {
      setDeleting(false);
    }
  }

  if (!product) {
    return (
      <div className="p-8 text-zinc-600">
        <p>Loading product...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard/products"
          className="text-zinc-600 hover:text-zinc-800 text-sm font-medium"
        >
          ← Back to Products
        </Link>
        <h1 className="text-2xl font-bold text-zinc-900">Edit Product</h1>
      </div>

      <div className="bg-white p-6 rounded-lg shadow border border-zinc-200 max-w-2xl">
        <h2 className="text-lg font-semibold mb-6 text-zinc-900">
          Edit {product.name}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                SKU
              </label>
              <input
                type="text"
                className="w-full border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
                value={form.sku}
                onChange={(e) => setField("sku", e.target.value)}
                placeholder="e.g. PROD-001"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Name
              </label>
              <input
                type="text"
                className="w-full border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="Product name"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Price
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              className="w-full border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
              value={form.price}
              onChange={(e) => setField("price", e.target.value)}
              placeholder="0.00"
              required
            />
          </div>

           <div>
             <label className="block text-sm font-medium text-zinc-700 mb-1">
               Qty
             </label>
             <input
               type="number"
               min="0"
               step="1"
               className="w-full border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
               value={form.qty}
               onChange={(e) => setField("qty", e.target.value)}
               placeholder="0"
             />
           </div>

           <div>
             <label className="block text-sm font-medium text-zinc-700 mb-1">
                Details
              </label>
            <textarea
              className="w-full border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
              value={form.details}
              onChange={(e) => setField("details", e.target.value)}
              placeholder="Product description"
              rows={3}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Category
            </label>
            <select
              className="w-full border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
              value={form.cid}
              onChange={(e) => setField("cid", e.target.value)}
              required
            >
              <option value="">Select category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Status
            </label>
            <select
              className="w-full border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
              value={form.status}
              onChange={(e) => setField("status", e.target.value)}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Image URLs
            </label>
            <p className="text-xs text-zinc-500 mb-2">
              Add one image URL per field. Add multiple fields for multiple images.
            </p>
            <div className="space-y-2">
              {form.images.map((url, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="text"
                    className="flex-1 border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
                    value={url}
                    onChange={(e) => handleImageChange(index, e)}
                    placeholder="https://example.com/image.jpg"
                  />
                  {form.images.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="text-zinc-500 hover:text-red-600"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={addImage}
                className="text-sm text-zinc-600 hover:text-zinc-800 underline flex items-center gap-1"
              >
                + Add another image
              </button>
            </div>
          </div>

          <div className="pt-4 flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 bg-black text-white py-2 rounded hover:bg-zinc-800 transition font-medium disabled:opacity-50"
            >
              {saving ? "Saving..." : "Update Product"}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition font-medium disabled:opacity-50"
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
