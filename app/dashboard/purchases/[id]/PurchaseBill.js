"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { billStatus, formatMoney, today } from "@/lib/purchase-values.mjs";
import { purchaseRequest, fieldClass, buttonClass } from "../purchase-client";

export default function PurchaseBill({ params }) {
  const { id } = use(params);
  const [bill, setBill] = useState(null);
  const [error, setError] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const key = useRef(null);
  const submitting = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    purchaseRequest(`/api/purchases/${id}`, { signal: controller.signal })
      .then((data) => { setBill(data); setDate((current) => current || today()); setError(""); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, reload]);

  async function pay(event) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setPaymentError("");
    setNotice("");
    key.current ||= crypto.randomUUID();
    try {
      const updated = await purchaseRequest(`/api/purchases/${id}/payments`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestKey: key.current, amount, date, method, reference, notes }),
      });
      setBill(updated);
      setAmount(""); setReference(""); setNotes(""); key.current = null;
      setNotice("Payment recorded successfully.");
    } catch (err) { setPaymentError(err.message); }
    finally { submitting.current = false; setBusy(false); }
  }
  if (loading) return <p role="status" className="text-zinc-900">Loading supplier bill...</p>;
  if (error || !bill) return <p role="alert" className="text-red-700">{error || "Bill not found"} <button className="underline" onClick={() => { setLoading(true); setReload((value) => value + 1); }}>Retry</button></p>;
  const balance = bill.totalMinor - bill.paidMinor;
  return <div className="space-y-6 text-zinc-900">
    <div className="flex flex-wrap justify-between gap-3 print:hidden"><Link href="/dashboard/supplier-bills" className="underline">Back to supplier bills</Link><button onClick={() => window.print()} className={buttonClass}>Print / Save PDF</button></div>
    <article className="purchase-bill space-y-6 rounded-lg border border-zinc-200 bg-white p-6 print:border-0 print:p-0">
      <header className="flex flex-wrap justify-between gap-4 border-b pb-4"><div><p className="text-sm text-zinc-500">MushtaqShop</p><h1 className="text-2xl font-bold">Supplier Purchase Bill</h1><p className="break-all font-mono text-sm">{bill.billNumber}</p></div><div><p>Purchase date: <strong>{bill.purchaseDate}</strong></p><p>Status: <strong className="capitalize">{billStatus(bill)}</strong></p>{bill.supplierReference && <p>Supplier reference: {bill.supplierReference}</p>}</div></header>
      <section><h2 className="font-semibold">Supplier / Payable to</h2><p>{bill.supplierSnapshot.name}</p><p>{bill.supplierSnapshot.company}</p><p className="whitespace-pre-wrap">{bill.supplierSnapshot.address}</p><p>{[bill.supplierSnapshot.phone, bill.supplierSnapshot.email].filter(Boolean).join(" · ")}</p></section>
      <div className="overflow-x-auto print:overflow-visible"><table className="w-full text-left text-sm"><thead><tr className="border-b">{["Product", "SKU", "Quantity", "Unit cost", "Amount"].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead><tbody>{bill.items.map((line) => <tr key={line.product} className="border-b border-zinc-100"><td className="p-2">{line.name}</td><td className="p-2">{line.sku}</td><td className="p-2">{line.quantity}</td><td className="whitespace-nowrap p-2">{formatMoney(line.unitCostMinor)}</td><td className="whitespace-nowrap p-2">{formatMoney(line.lineTotalMinor)}</td></tr>)}</tbody></table></div>
      <dl className="ml-auto grid max-w-sm grid-cols-2 gap-2 text-right"><dt>Total</dt><dd>{formatMoney(bill.totalMinor)}</dd><dt>Paid</dt><dd>{formatMoney(bill.paidMinor)}</dd><dt className="font-bold">Outstanding</dt><dd className="font-bold">{formatMoney(balance)}</dd></dl>
      {bill.notes && <p className="whitespace-pre-wrap text-sm">Notes: {bill.notes}</p>}
      <section><h2 className="mb-3 text-lg font-semibold">Payment history</h2>{bill.payments.length === 0 ? <p className="text-sm text-zinc-500">No payments recorded.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b">{["Date", "Method", "Reference / Notes", "Amount"].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead><tbody>{bill.payments.map((payment) => <tr key={payment._id} className="border-b border-zinc-100"><td className="whitespace-nowrap p-2">{payment.date}</td><td className="p-2 capitalize">{payment.method}</td><td className="p-2"><p>{payment.reference || "—"}</p><p className="whitespace-pre-wrap text-zinc-500">{payment.notes}</p></td><td className="whitespace-nowrap p-2">{formatMoney(payment.amountMinor)}</td></tr>)}</tbody></table></div>}</section>
    </article>
    {notice && <p role="status" className="rounded bg-green-50 p-3 text-green-800 print:hidden">{notice}</p>}
    {balance > 0 && <section className="rounded-lg border border-zinc-200 bg-white p-6 print:hidden"><h2 className="mb-2 text-lg font-semibold">Record supplier payment</h2><p className="mb-4 text-sm text-zinc-500">Record a payment made to this supplier. This does not initiate a bank transfer.</p>
      <form onSubmit={pay}><fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <div><label htmlFor="payment-amount" className="mb-1 block">Amount (PKR) *</label><input id="payment-amount" type="number" min="0.01" max={(balance / 100).toFixed(2)} step="0.01" required className={fieldClass} value={amount} onChange={(e) => setAmount(e.target.value)} /><button type="button" onClick={() => setAmount((balance / 100).toFixed(2))} className="mt-1 text-sm underline">Use full balance</button></div>
        <div><label htmlFor="payment-date" className="mb-1 block">Payment date *</label><input id="payment-date" type="date" required min={bill.purchaseDate} className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div><label htmlFor="payment-method" className="mb-1 block">Method</label><select id="payment-method" className={fieldClass} value={method} onChange={(e) => setMethod(e.target.value)}><option value="cash">Cash</option><option value="bank">Bank transfer</option><option value="other">Other</option></select></div>
        <div><label htmlFor="payment-reference" className="mb-1 block">Payment reference</label><input id="payment-reference" maxLength={120} className={fieldClass} value={reference} onChange={(e) => setReference(e.target.value)} /></div>
        <div><label htmlFor="payment-notes" className="mb-1 block">Notes</label><textarea id="payment-notes" maxLength={1000} className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        <div className="flex items-end"><button className={buttonClass} type="submit">{busy ? "Recording..." : "Record payment"}</button></div>
      </fieldset>{paymentError && <p role="alert" className="mt-3 text-red-700">{paymentError}</p>}</form>
    </section>}
  </div>;
}
