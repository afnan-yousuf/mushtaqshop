"use client";

import { useEffect, useState } from "react";
import Swal from "sweetalert2";

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("active");
  const [id, setId] = useState("");
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editStatus, setEditStatus] = useState("active");
  const [editLoading, setEditLoading] = useState({});
  const [searchtxt, setSearchtxt] = useState("");




  useEffect(() => {
    fetchCategories();
  }, []);

  async function fetchCategories() {
    try {
      const res = await fetch("/api/categories", {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        setCategories(data.data);
      } else {
        Swal.fire("Error", data.error || "Failed to load categories", "error");
      }
    } catch (err) {
      Swal.fire("Error", err.message || "Failed to load categories", "error");
    }
  }

  async function handlesearch(e) {
    const value = e.target.value;
    setSearchtxt(value);

    try {
      const res = await fetch(`/api/categories/${encodeURIComponent(value)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        setCategories(data.data);
      } else {
        Swal.fire("Error", data.error || "Failed to load categories", "error");
      }
    } catch (err) {
      Swal.fire("Error", err.message || "Failed to load categories", "error");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, name, status }),
      });

      const data = await res.json();

      if (data.success) {
        Swal.fire("Success", "Category added successfully", "success");
        setName("");
        setId("");
        setStatus("active");
        fetchCategories();
      } else {
        Swal.fire("Error", data.error || "Failed to add category", "error");
      }
    } catch (err) {
      Swal.fire("Error", err.message || "Failed to add category", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(e) {
    e.preventDefault();
    setEditLoading({ [editingId]: true });

    try {
      const res = await fetch("/api/categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingId, name: editName, status: editStatus }),
      });

      const data = await res.json();

      if (data.success) {
        Swal.fire("Success", "Category updated successfully", "success");
        setEditingId(null);
        fetchCategories();
      } else {
        Swal.fire("Error", data.error || "Failed to update category", "error");
      }
    } catch (err) {
      Swal.fire("Error", err.message || "Failed to update category", "error");
    } finally {
      setEditLoading({});
    }
  }

  async function handleDelete(categoryId) {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "You want to deactivate this category?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, deactivate",
      cancelButtonText: "Cancel",
    });

    if (!result.isConfirmed) {
      return;
    }

    setEditLoading({ [categoryId]: true });

    try {
      const res = await fetch("/api/categories", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: categoryId }),
      });

      const data = await res.json();

      if (data.success) {
        Swal.fire("Success", "Category deactivated successfully", "success");
        fetchCategories();
      } else {
        Swal.fire("Error", data.error || "Failed to deactivate category", "error");
      }
    } catch (err) {
      Swal.fire("Error", err.message || "Failed to deactivate category", "error");
    } finally {
      setEditLoading({});
    }
  }

  function startEdit(cat) {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditStatus(cat.status);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditStatus("active");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Categories</h1>
        <p className="text-zinc-600">
          Manage your shop categories.
        </p>
      </div>

      <div className="bg-white p-6 rounded-lg shadow border border-zinc-200">
        <h2 className="text-lg font-semibold mb-4 text-zinc-900">Add Category</h2>
        <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              ID
            </label>
            <input
              type="text"
              className="w-full border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder="Enter category ID"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Category Name
            </label>
            <input
              type="text"
              className="w-full border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter category name"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Status
            </label>
            <select
              className="w-full border border-zinc-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-black text-white py-2 rounded hover:bg-zinc-800 transition font-medium disabled:opacity-50"
          >
            {loading ? "Adding..." : "Add Category"}
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-lg shadow border border-zinc-200">
        <h2 className="text-lg font-semibold mb-4 text-zinc-900">Category List</h2>
        <div className="relative max-w-md">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z" />
            </svg>
          </span>
          <input
            type="text"
            className="w-full border border-zinc-300 rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-black focus:border-black transition"
            value={searchtxt}
            onChange={handlesearch}
            placeholder="Search categories by name or ID..."
          />
        </div>
        {categories.length === 0 ? (
          <p className="text-zinc-500">No categories found.</p>
        ) : (
          <div className="overflow-x-auto"><table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200">
                <th className="p-3 text-sm font-semibold text-zinc-700">ID</th>
                <th className="p-3 text-sm font-semibold text-zinc-700">Name</th>
                <th className="p-3 text-sm font-semibold text-zinc-700">Status</th>
                <th className="p-3 text-sm font-semibold text-zinc-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) => {
                const isEditing = editingId === cat.id;
                if (isEditing) {
                  return (
                    <tr key={cat.id} className="border-b border-zinc-100">
                      <td className="p-3 text-sm text-zinc-600">{cat.id}</td>
                      <td className="p-3">
                        <input
                          type="text"
                          className="w-full border border-zinc-300 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-black"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                      </td>
                      <td className="p-3">
                        <select
                          className="border border-zinc-300 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-black"
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </td>
                      <td className="p-3 space-y-1">
                        <button
                          onClick={handleUpdate}
                          disabled={editLoading[cat.id]}
                          className="w-full bg-green-600 text-white py-1 px-2 rounded text-sm hover:bg-green-700 transition disabled:opacity-50"
                        >
                          {editLoading[cat.id] ? "Saving..." : "Save"}
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="w-full bg-zinc-500 text-white py-1 px-2 rounded text-sm hover:bg-zinc-600 transition"
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={cat.id} className="border-b border-zinc-100">
                    <td className="p-3 text-sm text-zinc-600">{cat.id}</td>
                    <td className="p-3 text-sm text-zinc-700">{cat.name}</td>
                    <td className="p-3 text-sm text-zinc-600">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${
                          cat.status === "active"
                            ? "bg-green-100 text-green-700"
                            : "bg-zinc-100 text-zinc-700"
                        }`}
                      >
                        {cat.status}
                      </span>
                    </td>
                    <td className="p-3 space-y-1">
                      <div className="flex gap-2">
                        <button
                        onClick={() => startEdit(cat)}
                        className="bg-blue-600 text-white py-1 px-2 rounded text-sm hover:bg-blue-700 transition"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(cat.id)}
                        disabled={editLoading[cat.id]}
                        className="bg-red-600 text-white py-1 px-2 rounded text-sm hover:bg-red-700 transition disabled:opacity-50"
                      >
                        {editLoading[cat.id] ? "Deleting..." : "Delete"}
                      </button>
                      </div>
                      
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}
