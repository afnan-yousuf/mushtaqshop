"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import { purchaseRequest } from "../purchases/purchase-client";
import { billStatus, formatMoney } from "@/lib/purchase-values.mjs";
import SalesSummary from "./SalesSummary";

export default function Overview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all(["products", "purchases", "suppliers", "customers"].map((resource) => purchaseRequest(`/api/${resource}`, { signal: controller.signal })))
      .then(([products, purchases, suppliers, customers]) => {
        const now = new Date();
        const months = Array.from({ length: 6 }, (_, i) => {
          const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
          const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
          return { key, label: date.toLocaleDateString("en", { month: "short" }), total: purchases.filter((bill) => bill.purchaseDate.startsWith(key)).reduce((sum, bill) => sum + bill.totalMinor, 0) };
        });
        setData({ products, purchases, suppliers, customers, months }); setError("");
      }).catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [reload]);
  const products = data?.products || [];
  const purchases = data?.purchases || [];
  const units = products.reduce((sum, product) => sum + Number(product.qty || 0), 0);
  const total = purchases.reduce((sum, bill) => sum + bill.totalMinor, 0);
  const paid = purchases.reduce((sum, bill) => sum + bill.paidMinor, 0);
  const lowStock = products.filter((product) => product.status === "active" && Number(product.qty || 0) <= 5).sort((a, b) => (a.qty || 0) - (b.qty || 0));
  const stats = [
    { label: "Products", value: products.length.toLocaleString(), detail: `${units.toLocaleString()} units available`, icon: "box", color: "indigo", href: "/dashboard/products" },
    { label: "Purchase total", value: formatMoney(total), detail: `${purchases.length} purchase entries`, icon: "purchase", color: "teal", href: "/dashboard/purchases" },
    { label: "Outstanding bills", value: formatMoney(total - paid), detail: `${purchases.filter((bill) => billStatus(bill) !== "paid").length} bills to settle`, icon: "wallet", color: "amber", href: "/dashboard/supplier-bills" },
    { label: "Your network", value: ((data?.suppliers.length || 0) + (data?.customers.length || 0)).toLocaleString(), detail: `${data?.suppliers.length || 0} suppliers · ${data?.customers.length || 0} customers`, icon: "people", color: "violet", href: "/dashboard/suppliers" },
  ];
  const maxMonth = Math.max(1, ...(data?.months.map((month) => month.total) || []));
  const paidPercent = total ? Math.round(paid / total * 100) : 0;
  return <div className="overview-page">
    <header className="page-heading"><div><p className="eyebrow">YOUR BUSINESS AT A GLANCE</p><h1>Overview</h1><p>Welcome back. Here’s what’s happening in your shop.</p></div><Link className="primary-button" href="/dashboard/purchases/add"><Icon name="plus" size={18} />New purchase</Link></header>
    {error && <div role="alert" className="notice-error">Could not load the overview: {error} <button onClick={() => { setError(""); setReload((n) => n + 1); }}>Try again</button></div>}
    <div className="stat-grid">{stats.map((stat) => <Link href={stat.href} key={stat.label} className="stat-card"><div className="stat-top"><span>{stat.label}</span><span className={`stat-icon ${stat.color}`}><Icon name={stat.icon} /></span></div><strong className={!data ? "skeleton-value" : ""}>{data ? stat.value : "—"}</strong><div className="stat-bottom"><span>{data ? stat.detail : error ? "Unavailable" : "Loading..."}</span><Icon name="arrow" size={16} /></div></Link>)}</div>
    <SalesSummary />
    <div className="overview-charts">
      <section className="surface purchase-chart"><div className="panel-heading"><div><h2>Purchase activity</h2><p>Monthly purchasing over the last six months</p></div><span className="subtle-pill">PKR</span></div>
        <div className="bar-chart" role="img" aria-label={data ? data.months.map((month) => `${month.label}: ${formatMoney(month.total)}`).join(", ") : "Purchase activity unavailable"}>{(data?.months || Array.from({ length: 6 }, (_, i) => ({ key: i, label: "—", total: 0 }))).map((month) => <div className="chart-column" key={month.key}><div className="bar-track"><div className="chart-bar" style={{ height: `${month.total ? Math.max(3, month.total / maxMonth * 100) : 0}%` }} /><span className="chart-tooltip">{formatMoney(month.total)}</span></div><span>{month.label}</span></div>)}</div>
        <div className="chart-caption"><span><i /> Purchase cost</span><span>{data && data.months.every((month) => month.total === 0) ? "No purchases in this period" : "Based on purchase dates"}</span></div>
      </section>
      <section className="surface bill-summary"><div className="panel-heading"><div><h2>Payment overview</h2><p>All supplier bills</p></div><Icon name="bill" /></div><div className="payment-ring" style={{ "--paid": `${paidPercent}%` }}><div><strong>{data ? `${paidPercent}%` : "—"}</strong><span>amount paid</span></div></div><div className="payment-legend"><div><span><i className="paid-dot" />Paid</span><strong>{data ? formatMoney(paid) : "—"}</strong></div><div><span><i className="unpaid-dot" />Outstanding</span><strong>{data ? formatMoney(total - paid) : "—"}</strong></div></div><Link href="/dashboard/supplier-bills" className="panel-link">Manage supplier bills<Icon name="arrow" size={16} /></Link></section>
    </div>
    <div className="overview-bottom">
      <section className="surface recent-purchases"><div className="panel-heading"><div><h2>Recent purchases</h2><p>Your latest stock arrivals</p></div><Link href="/dashboard/purchases" className="text-link">View all<Icon name="arrow" size={15} /></Link></div>{!data ? <p className="empty-panel" role="status">{error ? "Purchase data unavailable" : "Loading your purchases..."}</p> : !purchases.length ? <div className="empty-panel"><Icon name="purchase" size={28} /><h3>Your next purchase starts here</h3><p>Receive stock and keep supplier bills organized.</p><Link href="/dashboard/purchases/add" className="text-link">Create a purchase<Icon name="arrow" size={15} /></Link></div> : <div className="table-scroll"><table><thead><tr><th>Supplier</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead><tbody>{purchases.slice(0, 5).map((bill) => <tr key={bill._id}><td><Link href={`/dashboard/purchases/${bill._id}`} className="table-primary">{bill.supplierSnapshot.name}</Link><small className="table-secondary">{bill.supplierReference || "Purchase bill"}</small></td><td>{bill.purchaseDate}</td><td className="tabular-nums">{formatMoney(bill.totalMinor)}</td><td><span className={`status-badge ${billStatus(bill)}`}>{billStatus(bill) === "partial" ? "Partial" : billStatus(bill)}</span></td></tr>)}</tbody></table></div>}</section>
      <section className="surface stock-watch"><div className="panel-heading"><div><h2>Stock watch</h2><p>Active products with 5 units or fewer</p></div><span className="stat-icon amber"><Icon name="alert" size={18} /></span></div>{!data ? <p className="empty-panel">{error ? "Stock data unavailable" : "Loading stock..."}</p> : !lowStock.length ? <div className="empty-panel"><Icon name="check" size={28} /><h3>Stock is looking good</h3><p>No active products need attention.</p></div> : <div className="stock-list">{lowStock.slice(0, 4).map((product) => <Link key={product._id} href={`/dashboard/products/${product._id}/edit`}><span className="stock-product-icon"><Icon name="box" size={18} /></span><span><strong>{product.name}</strong><small>{product.sku}</small></span><span className={`stock-quantity ${!product.qty ? "zero" : ""}`}>{product.qty || 0} left</span></Link>)}</div>}<Link className="panel-link" href="/dashboard/products">View inventory<Icon name="arrow" size={16} /></Link></section>
    </div>
  </div>;
}
