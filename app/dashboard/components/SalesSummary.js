"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import { saleRequest } from "../sales/sale-client";
import { invoiceStatus, formatMoney } from "@/lib/sale-values.mjs";

export default function SalesSummary() {
  const [sales, setSales] = useState(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    saleRequest("/api/sales", { signal: controller.signal })
      .then((records) => { setSales(records); setError(""); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [reload]);

  const totals = (sales || []).reduce((summary, sale) => {
    summary.total += sale.totalMinor;
    summary.received += sale.paidMinor;
    summary[invoiceStatus(sale)]++;
    return summary;
  }, { total: 0, received: 0, paid: 0, partial: 0, unpaid: 0 });
  const cards = [
    { label: "Total sales", value: formatMoney(totals.total), detail: "All-time invoiced sales", icon: "purchase", color: "indigo", href: "/dashboard/sales" },
    { label: "Payments received", value: formatMoney(totals.received), detail: "Customer payments collected", icon: "wallet", color: "teal", href: "/dashboard/customer-invoices" },
    { label: "Customer outstanding", value: formatMoney(totals.total - totals.received), detail: `${totals.unpaid + totals.partial} invoices to collect`, icon: "bill", color: "amber", href: "/dashboard/customer-invoices" },
    { label: "Sales invoices", value: (sales?.length || 0).toLocaleString(), detail: `${totals.unpaid} unpaid · ${totals.partial} partial · ${totals.paid} paid`, icon: "people", color: "violet", href: "/dashboard/sales" },
  ];

  return <section aria-labelledby="sales-summary-heading" className="space-y-5">
    <header className="page-heading">
      <div><h2 id="sales-summary-heading" className="text-lg font-semibold">Sales summary</h2><p className="mt-1">All-time sales and customer collections</p></div>
      <Link href="/dashboard/sales/add" className="primary-button"><Icon name="plus" size={18} />New sale</Link>
    </header>
    {error && <div role="alert" className="notice-error">Could not load sales: {error} <button onClick={() => { setError(""); setReload((value) => value + 1); }}>Try again</button></div>}
    <div className="stat-grid">{cards.map((card) => <Link key={card.label} href={card.href} className="stat-card">
      <div className="stat-top"><span>{card.label}</span><span className={`stat-icon ${card.color}`}><Icon name={card.icon} /></span></div>
      <strong>{sales ? card.value : "—"}</strong>
      <div className="stat-bottom"><span>{sales ? card.detail : error ? "Unavailable" : "Loading..."}</span><Icon name="arrow" size={16} /></div>
    </Link>)}</div>
    <section className="surface" aria-labelledby="recent-sales-heading">
      <div className="panel-heading"><div><h2 id="recent-sales-heading">Recent sales</h2><p>Latest five invoices, ordered by sale date</p></div><Link href="/dashboard/sales" className="text-link">View all sales<Icon name="arrow" size={15} /></Link></div>
      {!sales ? <p className="empty-panel" role="status">{error ? "Sales data unavailable" : "Loading your sales..."}</p> : !sales.length ? <div className="empty-panel"><Icon name="purchase" size={28} /><h3>No sales yet</h3><p>Your sales and customer payments will appear here.</p><Link href="/dashboard/sales/add" className="text-link">Create your first sale<Icon name="arrow" size={15} /></Link></div> : <div className="table-scroll"><table>
        <thead><tr><th scope="col">Customer / Invoice</th><th scope="col">Sale date</th><th scope="col">Total</th><th scope="col">Received</th><th scope="col">Balance</th><th scope="col">Status</th></tr></thead>
        <tbody>{sales.slice(0, 5).map((sale) => <tr key={sale._id}>
          <td><Link href={`/dashboard/sales/${sale._id}`} className="table-primary">{sale.customerSnapshot.name}</Link><small className="table-secondary">{sale.invoiceNumber}</small></td>
          <td className="whitespace-nowrap">{sale.saleDate}</td>
          <td className="whitespace-nowrap tabular-nums">{formatMoney(sale.totalMinor)}</td>
          <td className="whitespace-nowrap tabular-nums">{formatMoney(sale.paidMinor)}</td>
          <td className="whitespace-nowrap tabular-nums">{formatMoney(sale.totalMinor - sale.paidMinor)}</td>
          <td><span className={`status-badge ${invoiceStatus(sale)}`}>{invoiceStatus(sale) === "partial" ? "Partial" : invoiceStatus(sale)}</span></td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </section>;
}
