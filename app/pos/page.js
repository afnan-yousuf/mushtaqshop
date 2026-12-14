"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import { formatMoney } from "@/lib/purchase-values.mjs";

export default function POSPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState("walkin");
  const [amount, setAmount] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    (async () => {
      const [p, c, cu] = await Promise.all([
        fetch("/api/products", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/categories", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/customers", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (p.success) setProducts(p.data);
      if (c.success) setCategories(c.data);
      if (cu.success) {
        let list = cu.data;
        let walkin = list.find((c) => c.name === "Walk-in Customer");
        if (!walkin) {
          const res = await fetch("/api/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Walk-in Customer" }) });
          const d = await res.json();
          if (d.success) { walkin = d.data; list = [...list, walkin]; }
        }
        setCustomers(list);
        if (walkin) setCustomerId(walkin._id);
      }

    })();
  }, []);

  const categoryName = (cid) => categories.find((c) => c._id === cid || c.id === cid)?.name || cid;

  const filtered = useMemo(() => products.filter((p) => {
    const catMatch = categoryId === "all" || p.cid === categoryId;
    const q = search.trim().toLowerCase();
    const searchMatch = !q || [p.name, p.sku, categoryName(p.cid)].some((v) => String(v || "").toLowerCase().includes(q));
    return catMatch && searchMatch;
  }), [products, categoryId, search, categories]);

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const change = amount ? Number(amount) - total : 0;

  function addToCart(p) {
    setCart((prev) => {
      const ex = prev.find((i) => i._id === p._id);
      if (ex) return prev.map((i) => i._id === p._id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { ...p, qty: 1 }];
    });
  }
  function updateQty(id, delta) {
    setCart((prev) => prev.map((i) => i._id === id ? { ...i, qty: Math.max(1, i.qty + delta) } : i));
  }
  function removeItem(id) { setCart((prev) => prev.filter((i) => i._id !== id)); }
  function clearFilters() { setSearch(""); setCategoryId("all"); }

  async function handlePay() {
    if (Number(amount) < total || cart.length === 0) return;
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: customerId,
          items: cart.map((i) => ({ product: i._id, quantity: i.qty })),
          saleDate: new Date().toISOString().slice(0, 10),
          requestKey: crypto.randomUUID(),
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      const sale = data.data;
      await fetch(`/api/sales/${sale._id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: total, method: "cash", date: new Date().toISOString().slice(0,10), requestKey: crypto.randomUUID() }),
      });
      setShowConfirm(true);
    } catch (e) {
      alert(e.message);
    }
  }

  function printSlip() {
    const w = window.open("", "_blank", "width=400,height=600");
    const customer = customers.find((c) => c._id === customerId)?.name || "Walk-in Customer";
    w.document.write(`<pre style="font-family:monospace;font-size:12px;width:80mm">${"MUSHTAQ SHOP\nPOS RECEIPT\n" + new Date().toLocaleString() + "\nCustomer: " + customer + "\n" + "-".repeat(32) + "\n" + cart.map((i) => `${i.name}\n  ${i.qty} x ${i.price} = ${i.qty * i.price}`).join("\n") + "\n" + "-".repeat(32) + "\nTotal: ${total}\nPaid: ${amount}\nChange: ${change}\n"}</pre>`);
    w.document.close();
    w.print();
    setCart([]);
    setAmount("");
    setShowConfirm(false);
  }

  return (
    <div className="fixed inset-0 z-50 bg-zinc-100 flex flex-col">
      <header className="bg-white border-b px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="bg-zinc-800 text-white px-3 py-1 rounded text-sm">Back</Link>
          <h1 className="font-bold text-lg">POS</h1>
        </div>
        <form action="/api/logout" method="POST"><button type="submit" className="bg-red-600 text-white px-3 py-1 rounded text-sm">Logout</button></form>
      </header>
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex flex-col p-4 overflow-hidden">
          <div className="flex gap-2 mb-3">
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="border rounded px-2 py-1 text-sm">
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c._id || c.id} value={c._id || c.id}>{c.name}</option>)}
            </select>
            <input type="search" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-2 py-1 text-sm flex-1" />
            <button onClick={clearFilters} className="bg-zinc-200 px-3 py-1 rounded text-sm">Clear filter</button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 overflow-y-auto">
            {filtered.map((p) => (
              <button key={p._id} onClick={() => addToCart(p)} className="bg-white border rounded p-3 text-left hover:shadow">
                <div className="font-semibold text-sm">{p.name}</div>
                <div className="text-xs text-zinc-500">{categoryName(p.cid)}</div>
                <div className="text-sm font-bold mt-1">{formatMoney(Number(p.price || 0) * 100)}</div>
              </button>
            ))}
          </div>
        </div>
        <aside className="w-96 bg-white border-l flex flex-col p-4">
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="border rounded px-2 py-1 text-sm mb-3">
            <option value="walkin">Walk-in Customer</option>
            {customers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          <div className="flex-1 overflow-y-auto space-y-2">
            {cart.map((i) => (
              <div key={i._id} className="border rounded p-2 flex items-center justify-between text-sm">
                <div className="flex-1">
                  <div className="font-medium">{i.name}</div>
                  <div>{i.qty} x {i.price}</div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => updateQty(i._id, -1)} className="px-2 border rounded">-</button>
                  <button onClick={() => updateQty(i._id, 1)} className="px-2 border rounded">+</button>
                  <button onClick={() => removeItem(i._id)} className="text-red-600 px-1">x</button>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t pt-3 space-y-2">
            <div className="flex justify-between font-bold"><span>Total</span><span>{total}</span></div>
            <input type="number" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} className="border rounded px-2 py-1 w-full text-sm" />
            {amount && <div className="text-sm">Change: {change.toFixed(2)}</div>}
            <button disabled={Number(amount) < total || cart.length === 0} onClick={handlePay} className="bg-green-600 text-white w-full py-2 rounded disabled:opacity-50">Pay Now</button>
          </div>
        </aside>
      </div>
      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60">
          <div className="bg-white p-6 rounded shadow max-w-sm w-full">
            <h2 className="font-bold mb-3">Confirm Payment</h2>
            <p>Total: {total}</p>
            <p>Paid: {amount}</p>
            <p>Change: {change.toFixed(2)}</p>
            <div className="flex gap-2 mt-4">
              <button onClick={printSlip} className="bg-blue-600 text-white px-4 py-2 rounded">Print</button>
              <button onClick={() => { setShowConfirm(false); setCart([]); setAmount(""); }} className="bg-zinc-300 px-4 py-2 rounded">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
