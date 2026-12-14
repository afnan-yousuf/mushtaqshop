"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { invoiceStatus, formatMoney, today } from "@/lib/sale-values.mjs";
import { saleRequest, fieldClass, buttonClass } from "../sale-client";

export default function SaleInvoice({ params }) {
  const { id } = use(params);
  const [invoice, setInvoice] = useState(null);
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
    saleRequest(`/api/sales/${id}`, { signal: controller.signal })
      .then((data) => { setInvoice(data); setDate((current) => current || today()); setError(""); })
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
      const updated = await saleRequest(`/api/sales/${id}/payments`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestKey: key.current, amount, date, method, reference, notes }),
      });
      setInvoice(updated);
      setAmount(""); setReference(""); setNotes(""); key.current = null;
      setNotice("Payment recorded successfully.");
    } catch (err) { setPaymentError(err.message); }
    finally { submitting.current = false; setBusy(false); }
  }
  if (loading) return <p role="status" className="text-zinc-900">Loading customer invoice...</p>;
  if (error || !invoice) return <p role="alert" className="text-red-700">{error || "Invoice not found"} <button className="underline" onClick={() => { setLoading(true); setReload((value) => value + 1); }}>Retry</button></p>;
  const balance = invoice.totalMinor - invoice.paidMinor;
  return <div className="space-y-6 text-zinc-900">
    <div className="flex flex-wrap justify-between gap-3 print:hidden"><Link href="/dashboard/customer-invoices" className="underline">Back to customer invoices</Link><button onClick={() => window.print()} className={buttonClass}>Print / Save PDF</button></div>
    <article className="purchase-bill sale-invoice space-y-6 rounded-lg border border-zinc-200 bg-white p-6 print:border-0 print:p-0">
      <header className="flex flex-wrap justify-between gap-4 border-b pb-4"><div><p className="text-sm text-zinc-500">MushtaqShop</p><h1 className="text-2xl font-bold">Customer Invoice</h1><p className="break-all font-mono text-sm">{invoice.invoiceNumber}</p></div><div><p>Sale date: <strong>{invoice.saleDate}</strong></p><p>Status: <strong className="capitalize">{invoiceStatus(invoice)}</strong></p>{invoice.customerReference && <p>Customer reference: {invoice.customerReference}</p>}</div></header>
      <section><h2 className="font-semibold">Bill to / Customer</h2><p>{invoice.customerSnapshot.name}</p><p>{invoice.customerSnapshot.company}</p><p className="whitespace-pre-wrap">{invoice.customerSnapshot.address}</p><p>{[invoice.customerSnapshot.phone, invoice.customerSnapshot.email].filter(Boolean).join(" · ")}</p></section>
      <div className="overflow-x-auto print:overflow-visible"><table className="w-full text-left text-sm"><thead><tr className="border-b">{["Product", "SKU", "Quantity", "Unit price", "Amount"].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead><tbody>{invoice.items.map((line) => <tr key={line.product} className="border-b border-zinc-100"><td className="p-2">{line.name}</td><td className="p-2">{line.sku}</td><td className="p-2">{line.quantity}</td><td className="whitespace-nowrap p-2">{formatMoney(line.unitPriceMinor)}</td><td className="whitespace-nowrap p-2">{formatMoney(line.lineTotalMinor)}</td></tr>)}</tbody></table></div>
      <dl className="ml-auto grid max-w-sm grid-cols-2 gap-2 text-right"><dt>Total</dt><dd>{formatMoney(invoice.totalMinor)}</dd><dt>Paid</dt><dd>{formatMoney(invoice.paidMinor)}</dd><dt className="font-bold">Outstanding</dt><dd className="font-bold">{formatMoney(balance)}</dd></dl>
      {invoice.notes && <p className="whitespace-pre-wrap text-sm">Notes: {invoice.notes}</p>}
      <section><h2 className="mb-3 text-lg font-semibold">Payment history</h2>{invoice.payments.length === 0 ? <p className="text-sm text-zinc-500">No payments recorded.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b">{["Date", "Method", "Reference / Notes", "Amount"].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead><tbody>{invoice.payments.map((payment) => <tr key={payment._id} className="border-b border-zinc-100"><td className="whitespace-nowrap p-2">{payment.date}</td><td className="p-2 capitalize">{payment.method}</td><td className="p-2"><p>{payment.reference || "—"}</p><p className="whitespace-pre-wrap text-zinc-500">{payment.notes}</p></td><td className="whitespace-nowrap p-2">{formatMoney(payment.amountMinor)}</td></tr>)}</tbody></table></div>}</section>
    </article>
    {notice && <p role="status" className="rounded bg-green-50 p-3 text-green-800 print:hidden">{notice}</p>}
    {balance > 0 && <section className="rounded-lg border border-zinc-200 bg-white p-6 print:hidden"><h2 className="mb-2 text-lg font-semibold">Record customer payment</h2><p className="mb-4 text-sm text-zinc-500">Record a payment received from this customer. This does not charge the customer or initiate a bank transfer.</p>
      <form onSubmit={pay}><fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <div><label htmlFor="payment-amount" className="mb-1 block">Amount (PKR) *</label><input id="payment-amount" type="number" min="0.01" max={(balance / 100).toFixed(2)} step="0.01" required className={fieldClass} value={amount} onChange={(e) => setAmount(e.target.value)} /><button type="button" onClick={() => setAmount((balance / 100).toFixed(2))} className="mt-1 text-sm underline">Use full balance</button></div>
        <div><label htmlFor="payment-date" className="mb-1 block">Payment date *</label><input id="payment-date" type="date" required min={invoice.saleDate} className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div><label htmlFor="payment-method" className="mb-1 block">Method</label><select id="payment-method" className={fieldClass} value={method} onChange={(e) => setMethod(e.target.value)}><option value="cash">Cash</option><option value="bank">Bank transfer</option><option value="other">Other</option></select></div>
        <div><label htmlFor="payment-reference" className="mb-1 block">Payment reference</label><input id="payment-reference" maxLength={120} className={fieldClass} value={reference} onChange={(e) => setReference(e.target.value)} /></div>
        <div><label htmlFor="payment-notes" className="mb-1 block">Notes</label><textarea id="payment-notes" maxLength={1000} className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        <div className="flex items-end"><button className={buttonClass} type="submit">{busy ? "Recording..." : "Record payment"}</button></div>
      </fieldset>{paymentError && <p role="alert" className="mt-3 text-red-700">{paymentError}</p>}</form>
    </section>}
  </div>;
}
