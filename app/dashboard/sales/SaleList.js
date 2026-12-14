"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { invoiceStatus, formatMoney } from "@/lib/sale-values.mjs";
import { saleRequest, fieldClass, buttonClass } from "./sale-client";

export default function SaleList({ invoices = false }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  useEffect(() => {
    const controller = new AbortController();
    saleRequest("/api/sales", { signal: controller.signal })
      .then((data) => { setRecords(data); setError(""); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);
  const filtered = records.filter((record) =>
    (status === "all" || (status === "outstanding" ? invoiceStatus(record) !== "paid" : invoiceStatus(record) === status)) &&
    [record.invoiceNumber, record.customerSnapshot.name, record.customerReference].some((value) => value?.toLowerCase().includes(query.trim().toLowerCase()))
  );
  const totals = filtered.reduce((sum, record) => ({ total: sum.total + record.totalMinor, paid: sum.paid + record.paidMinor }), { total: 0, paid: 0 });
  return <div className="space-y-6 text-zinc-900">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">{invoices ? "Customer Invoices" : "Sales"}</h1><p className="text-zinc-600">{invoices ? "Track customer balances and record payments received against each invoice." : "Sale history, selling prices and customer invoices."}</p></div><Link href="/dashboard/sales/add" className={buttonClass}>New sale</Link></header>
    <section className="space-y-4 rounded-lg border border-zinc-200 bg-white p-6">
      <div className="flex flex-col gap-3 sm:flex-row"><input aria-label="Search invoices" type="search" className={fieldClass} placeholder="Search customer, invoice number or customer reference..." value={query} onChange={(e) => setQuery(e.target.value)} /><select aria-label="Payment status" className={fieldClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All invoices</option><option value="outstanding">Outstanding</option><option value="unpaid">Unpaid</option><option value="partial">Partially paid</option><option value="paid">Paid</option></select></div>
      {loading ? <p role="status">Loading sales...</p> : error ? <p role="alert" className="text-red-700">{error} <button className="underline" onClick={() => { setLoading(true); setReload((value) => value + 1); }}>Retry</button></p> : <>
        <div className="grid gap-3 sm:grid-cols-3">{[["Total sales", totals.total], ["Paid", totals.paid], ["Outstanding", totals.total - totals.paid]].map(([label, amount]) => <div key={label} className="rounded bg-zinc-50 p-4"><p className="text-sm text-zinc-500">{label} (filtered)</p><p className="text-xl font-semibold">{formatMoney(amount)}</p></div>)}</div>
        {!filtered.length ? <p className="py-4 text-zinc-500">{records.length ? "No matching invoices." : "No sales yet. Create a sale to sell products and generate an invoice."}</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b">{["Invoice / Reference", "Customer", "Sale date", "Total", "Paid", "Balance", "Status", ""].map((label) => <th key={label} className="p-3" scope="col">{label}</th>)}</tr></thead><tbody>{filtered.map((record) => <tr key={record._id} className="border-b border-zinc-100">
          <td className="p-3"><Link className="font-medium underline" href={`/dashboard/sales/${record._id}`}>{record.invoiceNumber}</Link><p className="text-zinc-500">{record.customerReference}</p></td><td className="p-3">{record.customerSnapshot.name}</td><td className="whitespace-nowrap p-3">{record.saleDate}</td><td className="whitespace-nowrap p-3">{formatMoney(record.totalMinor)}</td><td className="whitespace-nowrap p-3">{formatMoney(record.paidMinor)}</td><td className="whitespace-nowrap p-3 font-medium">{formatMoney(record.totalMinor - record.paidMinor)}</td><td className="p-3"><span className={`rounded px-2 py-1 text-xs ${invoiceStatus(record) === "paid" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{invoiceStatus(record)}</span></td><td className="p-3"><Link className="whitespace-nowrap underline" href={`/dashboard/sales/${record._id}`}>View / Receive</Link></td>
        </tr>)}</tbody></table></div>}
      </>}
    </section>
  </div>;
}
