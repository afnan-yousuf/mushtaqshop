"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatMoney, moneyToMinor, today } from "@/lib/sale-values.mjs";
import { saleRequest, fieldClass, buttonClass } from "../sale-client";

export default function AddSalePage() {
  const router = useRouter();
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [customer, setCustomer] = useState("");
  const [saleDate, setSaleDate] = useState("");
  const [customerReference, setCustomerReference] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([{ product: "", quantity: "1", unitPrice: "" }]);
  const submissionKey = useRef(null);
  const submitting = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      saleRequest("/api/customers", { signal: controller.signal }),
      saleRequest("/api/products", { signal: controller.signal }),
    ]).then(([customerData, productData]) => {
      setSaleDate((current) => current || today());
      setCustomers(customerData.filter((record) => record.status === "active"));
      setProducts(productData.filter((record) => record.status === "active" && Number(record.qty) > 0));
      setLoadError("");
    }).catch((err) => { if (!controller.signal.aborted) setLoadError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);

  function changeLine(index, field, value) {
    setItems((current) => current.map((line, i) => {
      if (i !== index) return line;
      if (field === "product") {
        const product = products.find((item) => item._id === value);
        return { ...line, product: value, unitPrice: product ? String(product.price ?? "") : "" };
      }
      return { ...line, [field]: value };
    }));
  }
  function lineTotal(line) {
    try { return moneyToMinor(line.unitPrice) * Number(line.quantity || 0); } catch { return 0; }
  }
  const total = items.reduce((sum, line) => sum + lineTotal(line), 0);

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    submissionKey.current ||= crypto.randomUUID();
    try {
      const saved = await saleRequest("/api/sales", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestKey: submissionKey.current, customer, saleDate, customerReference, notes, items: items.map((line) => ({ ...line, quantity: Number(line.quantity) })) }),
      });
      router.push(`/dashboard/sales/${saved._id}`);
    } catch (err) {
      setError(err.message);
      submitting.current = false;
      setBusy(false);
    }
  }

  return <div className="space-y-6 text-zinc-900">
    <header><Link href="/dashboard/sales" className="text-sm underline">Back to sales</Link><h1 className="mt-2 text-2xl font-bold">New Sale</h1><p className="text-zinc-600">Sell products and create an unpaid customer invoice. Amounts are in PKR.</p></header>
    {loading ? <p role="status">Loading customers and products...</p> : loadError ? <div role="alert" className="text-red-700">{loadError} <button onClick={() => { setLoading(true); setReload((value) => value + 1); }} className="underline">Retry</button></div> : <>
      {(!customers.length || !products.length) && <p className="rounded border border-amber-200 bg-amber-50 p-4">An active <Link className="underline" href="/dashboard/customers">customer</Link> and at least one in-stock <Link className="underline" href="/dashboard/products">product</Link> are required.</p>}
      <form onSubmit={submit} className="space-y-6">
        <fieldset disabled={busy || !customers.length || !products.length} className="space-y-6 disabled:opacity-60">
          <section className="grid gap-4 rounded-lg border border-zinc-200 bg-white p-6 sm:grid-cols-2">
            <div><label htmlFor="customer" className="mb-1 block font-medium">Customer *</label><select id="customer" required className={fieldClass} value={customer} onChange={(e) => setCustomer(e.target.value)}><option value="">Select customer</option>{customers.map((record) => <option key={record._id} value={record._id}>{record.name}{record.company ? ` — ${record.company}` : ""}</option>)}</select></div>
            <div><label htmlFor="sale-date" className="mb-1 block font-medium">Sale date *</label><input id="sale-date" type="date" required className={fieldClass} value={saleDate} onChange={(e) => setSaleDate(e.target.value)} /></div>
            <div><label htmlFor="customer-reference" className="mb-1 block font-medium">Customer reference (optional)</label><input id="customer-reference" className={fieldClass} maxLength={120} value={customerReference} onChange={(e) => setCustomerReference(e.target.value)} /></div>
            <div><label htmlFor="sale-notes" className="mb-1 block font-medium">Notes</label><textarea id="sale-notes" rows={2} className={fieldClass} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          </section>
          <section className="rounded-lg border border-zinc-200 bg-white p-6">
            <h2 className="mb-4 text-lg font-semibold">Products sold</h2><p className="mb-4 text-sm text-zinc-500">Prices load from your product catalog. You can edit the price for this sale.</p>
            <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm">
              <thead><tr className="border-b"><th className="p-2">Product</th><th className="p-2">Quantity</th><th className="p-2">Unit price (PKR)</th><th className="p-2">Line total</th><th className="p-2">Action</th></tr></thead>
              <tbody>{items.map((line, index) => <tr key={index} className="border-b border-zinc-100">
                <td className="p-2"><select aria-label={`Product ${index + 1}`} required className={fieldClass} value={line.product} onChange={(e) => changeLine(index, "product", e.target.value)}><option value="">Select product</option>{products.map((product) => <option key={product._id} value={product._id} disabled={items.some((other, i) => i !== index && other.product === product._id)}>{product.name} ({product.sku}) — Available: {product.qty ?? 0}</option>)}</select></td>
                <td className="w-28 p-2"><input aria-label={`Quantity ${index + 1}`} type="number" min="1" max={Math.min(1000000, products.find((product) => product._id === line.product)?.qty ?? 1000000)} step="1" required className={fieldClass} value={line.quantity} onChange={(e) => changeLine(index, "quantity", e.target.value)} /></td>
                <td className="w-40 p-2"><input aria-label={`Unit price ${index + 1}`} type="number" min="0" step="0.01" required className={fieldClass} value={line.unitPrice} onChange={(e) => changeLine(index, "unitPrice", e.target.value)} /></td>
                <td className="whitespace-nowrap p-2">{formatMoney(lineTotal(line))}</td>
                <td className="p-2"><button type="button" disabled={items.length === 1} onClick={() => setItems((current) => current.filter((_, i) => i !== index))} className="text-red-700 underline disabled:opacity-40" aria-label={`Remove product ${index + 1}`}>Remove</button></td>
              </tr>)}</tbody>
            </table></div>
            <button type="button" disabled={items.length >= 100 || items.length >= products.length} className="mt-4 rounded border border-zinc-300 px-4 py-2 disabled:opacity-40" onClick={() => setItems((current) => [...current, { product: "", quantity: "1", unitPrice: "" }])}>+ Add product</button>
            <p className="mt-4 text-right text-xl font-bold" aria-live="polite">Total: {formatMoney(total)}</p>
          </section>
          <p className="text-sm text-zinc-600">Saving reduces Available Qty and creates an unpaid invoice. Record customer payments separately. Posted sales cannot be edited or deleted.</p>
          <button type="submit" className={buttonClass}>{busy ? "Saving sale..." : "Save sale & generate invoice"}</button>
        </fieldset>
        {error && <p role="alert" className="rounded bg-red-50 p-4 text-red-700">{error}</p>}
      </form>
    </>}
  </div>;
}
