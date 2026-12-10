"use client";

import { useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";

const emptyForm = { name: "", company: "", phone: "", email: "", address: "", notes: "", status: "active" };
const inputs = [
  ["name", "Name", "text", 120], ["company", "Company", "text", 120],
  ["phone", "Phone", "tel", 40], ["email", "Email", "email", 254],
];
const inputClass = "w-full rounded border border-zinc-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black";

async function api(endpoint, options) {
  const response = await fetch(endpoint, options);
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error || "Request failed. Please try again.");
  return result.data;
}

export default function ContactsManager({ kind, singular, title }) {
  const endpoint = `/api/${kind}`;
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState({ ...emptyForm });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const nameInput = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    api(endpoint, { cache: "no-store", signal: controller.signal })
      .then((data) => { setRecords(data); setLoadError(""); })
      .catch((err) => { if (!controller.signal.aborted) setLoadError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [endpoint, reload]);

  function reset() {
    setForm({ ...emptyForm });
    setEditingId(null);
    setError("");
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const record = await api(endpoint, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, ...(editingId ? { id: editingId } : {}) }),
      });
      setRecords((current) => editingId ? current.map((item) => item._id === record._id ? record : item) : [...current, record]);
      reset();
      void Swal.fire("Success", `${singular} ${editingId ? "updated" : "added"} successfully`, "success");
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  function edit(record) {
    setEditingId(record._id);
    setForm(Object.fromEntries(Object.keys(emptyForm).map((field) => [field, record[field] ?? emptyForm[field]])));
    setError("");
    nameInput.current?.focus();
    nameInput.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function remove(record) {
    setBusy(true);
    try {
      const result = await Swal.fire({
        title: `Delete ${singular.toLowerCase()}?`, text: `${record.name} will be permanently deleted.`,
        icon: "warning", showCancelButton: true, confirmButtonText: "Delete", confirmButtonColor: "#dc2626",
      });
      if (!result.isConfirmed) return;
      await api(endpoint, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: record._id }) });
      setRecords((current) => current.filter((item) => item._id !== record._id));
      if (editingId === record._id) reset();
      void Swal.fire("Deleted", `${singular} deleted successfully`, "success");
    } catch (err) { void Swal.fire("Error", err.message, "error"); }
    finally { setBusy(false); }
  }

  const query = search.trim().toLowerCase();
  const filtered = records.filter((record) =>
    (status === "all" || record.status === status) &&
    [record.name, record.company, record.phone, record.email, record.address].some((value) => value?.toLowerCase().includes(query))
  ).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6 text-zinc-900">
      <header><h1 className="text-2xl font-bold">{title}</h1><p className="text-zinc-600">Manage your shop {title.toLowerCase()} and contact details.</p></header>
      <section className="rounded-lg border border-zinc-200 bg-white p-6 shadow">
        <h2 className="mb-4 text-lg font-semibold">{editingId ? "Edit" : "Add"} {singular}</h2>
        <form onSubmit={save}>
          <fieldset disabled={busy || loading || !!loadError} className="grid gap-4 sm:grid-cols-2 disabled:opacity-60">
            {inputs.map(([field, label, type, maxLength]) => (
              <div key={field}>
                <label htmlFor={`${kind}-${field}`} className="mb-1 block text-sm font-medium">{label}{field === "name" ? " *" : ""}</label>
                <input id={`${kind}-${field}`} ref={field === "name" ? nameInput : undefined} type={type} required={field === "name"} maxLength={maxLength} className={inputClass} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} />
              </div>
            ))}
            {["address", "notes"].map((field) => (
              <div key={field}>
                <label htmlFor={`${kind}-${field}`} className="mb-1 block text-sm font-medium capitalize">{field}</label>
                <textarea id={`${kind}-${field}`} rows={2} maxLength={field === "address" ? 1000 : 2000} className={inputClass} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} />
              </div>
            ))}
            <div><label htmlFor={`${kind}-status`} className="mb-1 block text-sm font-medium">Status</label>
              <select id={`${kind}-status`} className={inputClass} value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></select>
            </div>
            <div className="flex items-end gap-2">
              <button className="rounded bg-black px-5 py-2 text-white hover:bg-zinc-800 disabled:opacity-50" type="submit">{busy ? "Saving..." : editingId ? "Save changes" : `Add ${singular}`}</button>
              {editingId && <button type="button" onClick={reset} className="rounded border border-zinc-300 px-4 py-2">Cancel</button>}
            </div>
          </fieldset>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        </form>
      </section>
      <section className="rounded-lg border border-zinc-200 bg-white p-6 shadow">
        <h2 className="mb-4 text-lg font-semibold">{singular} List</h2>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <input aria-label={`Search ${title.toLowerCase()}`} type="search" placeholder="Search name, company, phone, email or address..." className={inputClass} value={search} onChange={(event) => setSearch(event.target.value)} />
          <select aria-label="Filter by status" className="rounded border border-zinc-300 px-3 py-2" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
        </div>
        {loading ? <p role="status">Loading {title.toLowerCase()}...</p> : loadError ? <div role="alert" className="text-red-700">{loadError} <button className="underline" onClick={() => { setLoading(true); setReload((value) => value + 1); }}>Retry</button></div> : <>
          <p className="mb-3 text-sm text-zinc-500" aria-live="polite">{filtered.length} of {records.length} {title.toLowerCase()}</p>
          {!filtered.length ? <p className="text-zinc-500">{records.length ? "No matching records found." : `No ${title.toLowerCase()} yet. Add your first ${singular.toLowerCase()} above.`}</p> : <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-zinc-200">{["Name / Company", "Contact", "Address", "Status", "Actions"].map((label) => <th key={label} scope="col" className="p-3 font-semibold">{label}</th>)}</tr></thead>
              <tbody>{filtered.map((record) => <tr key={record._id} className="border-b border-zinc-100">
                <td className="p-3"><p className="font-medium">{record.name}</p><p className="text-zinc-500">{record.company}</p></td>
                <td className="p-3"><p>{record.phone || "—"}</p><p>{record.email}</p></td>
                <td className="max-w-xs whitespace-pre-wrap break-words p-3">{record.address || "—"}</td>
                <td className="p-3"><span className={`rounded px-2 py-1 text-xs ${record.status === "active" ? "bg-green-100 text-green-700" : "bg-zinc-100 text-zinc-700"}`}>{record.status}</span></td>
                <td className="p-3"><div className="flex gap-2"><button disabled={busy} aria-label={`Edit ${record.name}`} onClick={() => edit(record)} className="rounded bg-blue-600 px-3 py-1 text-white disabled:opacity-50">Edit</button><button disabled={busy} aria-label={`Delete ${record.name}`} onClick={() => remove(record)} className="rounded bg-red-600 px-3 py-1 text-white disabled:opacity-50">Delete</button></div></td>
              </tr>)}</tbody>
            </table>
          </div>}
        </>}
      </section>
    </div>
  );
}
