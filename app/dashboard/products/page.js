"use client";

import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import { formatMoney } from "@/lib/purchase-values.mjs";

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [rowLoading, setRowLoading] = useState({});
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, []);

  async function fetchProducts() {
    setLoading(true);
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setProducts(data.data);
      } else {
        Swal.fire("Error", data.error || "Failed to load products", "error");
      }
    } catch (err) {
      Swal.fire("Error", err.message || "Failed to load products", "error");
    } finally {
      setLoading(false);
    }
  }

  async function fetchCategories() {
    try {
      const res = await fetch("/api/categories", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setCategories(data.data);
      }
    } catch (err) {
      // categories are optional for display
    }
  }

  function categoryName(cid) {
    const cat = categories.find((c) => c.id === cid);
    return cat ? cat.name : cid;
  }

  async function handleDelete(productId) {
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

    setRowLoading({ [productId]: true });

    try {
      const res = await fetch("/api/products", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: productId }),
      });

      const data = await res.json();

      if (data.success) {
        Swal.fire("Success", "Product deleted successfully", "success");
        fetchProducts();
      } else {
        Swal.fire("Error", data.error || "Failed to delete product", "error");
      }
    } catch (err) {
      Swal.fire("Error", err.message || "Failed to delete product", "error");
    } finally {
      setRowLoading({});
    }
  }

  const filteredProducts = products.filter((product) =>
    (status === "all" || product.status === status) &&
    [product.name, product.sku, categoryName(product.cid)].some((value) => String(value || "").toLowerCase().includes(search.trim().toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Products</h1>
          <p className="text-zinc-600">Your inventory, organized. Keep every product in view.</p>
        </div>
        <Link
          href="/dashboard/products/add"
          className="bg-black text-white px-4 py-2 rounded hover:bg-zinc-800 transition font-medium text-sm"
        >
          <Icon name="plus" size={16} /> Add product
        </Link>
      </div>

      {loading ? (
        <p className="text-zinc-500">Loading products...</p>
      ) : (
        <div className="bg-white p-6 rounded-lg shadow border border-zinc-200">
          <div className="inventory-toolbar">
            <div><h2 className="text-lg font-semibold text-zinc-900">All products <span className="count-pill">{products.length}</span></h2><p className="text-xs text-zinc-500 mt-1">{products.reduce((sum, product) => sum + Number(product.qty || 0), 0).toLocaleString()} units in inventory</p></div>
            <div className="inventory-filters"><div className="search-field"><Icon name="search" size={17} /><input aria-label="Search products" type="search" placeholder="Search products or SKU..." value={search} onChange={(e) => setSearch(e.target.value)} /></div><select aria-label="Filter products by status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
          </div>
          {filteredProducts.length === 0 ? (
            <div className="empty-panel"><Icon name="box" size={30} /><h3>{products.length ? "No matching products" : "Your inventory starts here"}</h3><p>{products.length ? "Try a different search or status filter." : "Add your first product to start tracking stock."}</p></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200">
                    <th className="p-3 text-sm font-semibold text-zinc-700">
                      Image
                    </th>
                    <th className="p-3 text-sm font-semibold text-zinc-700">
                      SKU
                    </th>
                    <th className="p-3 text-sm font-semibold text-zinc-700">
                      Name
                    </th>
                    <th className="p-3 text-sm font-semibold text-zinc-700">
                      Price
                    </th>
                    <th className="p-3 text-sm font-semibold text-zinc-700">
                      Available Qty
                    </th>
                    <th className="p-3 text-sm font-semibold text-zinc-700">
                      Category
                    </th>
                    <th className="p-3 text-sm font-semibold text-zinc-700">
                      Status
                    </th>
                    <th className="p-3 text-sm font-semibold text-zinc-700">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => (
                    <tr key={product._id} className="border-b border-zinc-100">
                      <td className="p-3">
                        <div className="flex gap-1">
                          {(product.images || []).slice(0, 4).map((url, i) => (
                            <img
                              key={i}
                              src={url}
                              alt=""
                              className="w-10 h-10 object-cover rounded border border-zinc-200"
                            />
                          ))}
                          {(product.images || []).length > 4 && (
                            <span className="text-xs text-zinc-500 flex items-center justify-center w-10 h-10 rounded border border-zinc-200">
                              +{(product.images || []).length - 4}
                            </span>
                          )}
                          {(product.images || []).length === 0 && (
                            <span className="text-xs text-zinc-400 flex items-center justify-center w-10 h-10 rounded border border-zinc-200">
                              No image
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-sm text-zinc-600 font-mono">
                        {product.sku}
                      </td>
                      <td className="p-3 text-sm text-zinc-700">
                        {product.name}
                      </td>
                      <td className="p-3 text-sm text-zinc-700">
                        {formatMoney(Number(product.price || 0) * 100)}
                      </td>
                      <td className="p-3 text-sm text-zinc-700">
                        {Number(product.qty || 0).toLocaleString()}
                      </td>
                      <td className="p-3 text-sm text-zinc-600">
                        {categoryName(product.cid)}
                      </td>
                      <td className="p-3 text-sm">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            product.status === "active"
                              ? "bg-green-100 text-green-700"
                              : "bg-zinc-100 text-zinc-700"
                          }`}
                        >
                          {product.status}
                        </span>
                      </td>
                      <td className="p-3 space-y-1">
                        <Link
                          href={`/dashboard/products/${product._id}/edit`}
                          className="w-full bg-blue-600 text-white py-1 px-2 rounded text-sm hover:bg-blue-700 transition block text-center"
                        >
                          Edit
                        </Link>
                        <button
                          onClick={() => handleDelete(product._id)}
                          disabled={rowLoading[product._id]}
                          className="w-full bg-red-600 text-white py-1 px-2 rounded text-sm hover:bg-red-700 transition disabled:opacity-50 block text-center"
                        >
                          {rowLoading[product._id] ? "Deleting..." : "Delete"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
