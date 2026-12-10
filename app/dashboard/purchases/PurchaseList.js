"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { billStatus, formatMoney } from "@/lib/purchase-values.mjs";
import { purchaseRequest, fieldClass, buttonClass } from "./purchase-client";

export default function PurchaseList({ bills = false }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  useEffect(() => {
    const controller = new AbortController();
    purchaseRequest("/api/purchases", { signal: controller.signal })
      .then((data) => { setRecords(data); setError(""); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);
  const filtered = records.filter((record) =>
    (status === "all" || (status === "outstanding" ? billStatus(record) !== "paid" : billStatus(record) === status)) &&
    [record.billNumber, record.supplierSnapshot.name, record.supplierReference].some((value) => value?.toLowerCase().includes(query.trim().toLowerCase()))
  );
  const totals = filtered.reduce((sum, record) => ({ total: sum.total + record.totalMinor, paid: sum.paid + record.paidMinor }), { total: 0, paid: 0 });
  return <div className="space-y-6 text-zinc-900">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">{bills ? "Supplier Bills" : "Purchases"}</h1><p className="text-zinc-600">{bills ? "Track supplier balances and record payments against each bill." : "Purchase history, product costs and supplier bills."}</p></div><Link href="/dashboard/purchases/add" className={buttonClass}>New purchase</Link></header>
    <section className="space-y-4 rounded-lg border border-zinc-200 bg-white p-6">
      <div className="flex flex-col gap-3 sm:flex-row"><input aria-label="Search bills" type="search" className={fieldClass} placeholder="Search supplier, bill number or supplier reference..." value={query} onChange={(e) => setQuery(e.target.value)} /><select aria-label="Payment status" className={fieldClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All bills</option><option value="outstanding">Outstanding</option><option value="unpaid">Unpaid</option><option value="partial">Partially paid</option><option value="paid">Paid</option></select></div>
      {loading ? <p role="status">Loading purchases...</p> : error ? <p role="alert" className="text-red-700">{error} <button className="underline" onClick={() => { setLoading(true); setReload((value) => value + 1); }}>Retry</button></p> : <>
        <div className="grid gap-3 sm:grid-cols-3">{[["Total purchases", totals.total], ["Paid", totals.paid], ["Outstanding", totals.total - totals.paid]].map(([label, amount]) => <div key={label} className="rounded bg-zinc-50 p-4"><p className="text-sm text-zinc-500">{label} (filtered)</p><p className="text-xl font-semibold">{formatMoney(amount)}</p></div>)}</div>
        {!filtered.length ? <p className="py-4 text-zinc-500">{records.length ? "No matching bills." : "No purchases yet. Create a purchase to receive stock and generate a bill."}</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b">{["Bill / Reference", "Supplier", "Purchase date", "Total", "Paid", "Balance", "Status", ""].map((label) => <th key={label} className="p-3" scope="col">{label}</th>)}</tr></thead><tbody>{filtered.map((record) => <tr key={record._id} className="border-b border-zinc-100">
          <td className="p-3"><Link className="font-medium underline" href={`/dashboard/purchases/${record._id}`}>{record.billNumber}</Link><p className="text-zinc-500">{record.supplierReference}</p></td><td className="p-3">{record.supplierSnapshot.name}</td><td className="whitespace-nowrap p-3">{record.purchaseDate}</td><td className="whitespace-nowrap p-3">{formatMoney(record.totalMinor)}</td><td className="whitespace-nowrap p-3">{formatMoney(record.paidMinor)}</td><td className="whitespace-nowrap p-3 font-medium">{formatMoney(record.totalMinor - record.paidMinor)}</td><td className="p-3"><span className={`rounded px-2 py-1 text-xs ${billStatus(record) === "paid" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{billStatus(record)}</span></td><td className="p-3"><Link className="whitespace-nowrap underline" href={`/dashboard/purchases/${record._id}`}>View / Pay</Link></td>
        </tr>)}</tbody></table></div>}
      </>}
    </section>
  </div>;
}
