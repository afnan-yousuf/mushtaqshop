"use client";
import { useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/app/components/Icon";

const groups = [
  { label: "Workspace", links: [["Overview", "/dashboard", "overview"], ["POS", "/pos", "box"]] },
  { label: "Inventory & purchasing", links: [["Products", "/dashboard/products", "box"], ["Categories", "/dashboard/categories", "category"], ["Purchases", "/dashboard/purchases", "purchase"], ["Supplier bills", "/dashboard/supplier-bills", "bill"]] },
  { label: "Sales & receivables", links: [["Sales", "/dashboard/sales", "purchase"], ["Customer invoices", "/dashboard/customer-invoices", "bill"]] },
  { label: "Your network", links: [["Suppliers", "/dashboard/suppliers", "truck"], ["Customers", "/dashboard/customers", "people"]] },
];

export default function DashboardShell({ children }) {
  const pathname = usePathname();
  const drawer = useRef(null);
  const active = (href) => href === "/dashboard" ? pathname === href : pathname.startsWith(href);
  const current = groups.flatMap((group) => group.links).find(([, href]) => active(href))?.[0] || "Workspace";
  const nested = pathname.endsWith("/add") ? "New entry" : pathname.endsWith("/edit") ? "Edit details" : /purchases\/[a-f\d]{24}$/.test(pathname) ? "Bill details" : /sales\/[a-f\d]{24}$/.test(pathname) ? "Invoice details" : null;
  function navigation() {
    return <>
      <Link className="brand" href="/dashboard" onClick={() => drawer.current?.close()}><span className="brand-symbol"><Icon name="box" size={24} /></span><span>Mushtaq<span className="brand-accent">Shop</span><small>BUSINESS WORKSPACE</small></span></Link>
      <nav aria-label="Main navigation" className="sidebar-navigation">{groups.map((group) => <div className="nav-group" key={group.label}><p className="nav-label">{group.label}</p>{group.links.map(([label, href, icon]) => <Link key={href} href={href} onClick={() => drawer.current?.close()} aria-current={active(href) ? "page" : undefined} className={`sidebar-link ${active(href) ? "is-active" : ""}`}><Icon name={icon} /><span>{label}</span>{active(href) && <span className="nav-active-dot" />}</Link>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="workspace-note"><span className="workspace-note-icon"><Icon name="check" size={17} /></span><div><strong>Your shop, organized.</strong><p>Everything in one place.</p></div></div><form action="/api/logout" method="POST"><button className="sidebar-link logout-link" type="submit"><Icon name="logout" />Sign out</button></form></div>
    </>;
  }
  return <div className="dashboard-shell"><a className="skip-link" href="#main-content">Skip to content</a><aside className="desktop-sidebar">{navigation()}</aside><dialog ref={drawer} className="mobile-sidebar" aria-label="Navigation"><button className="drawer-close" aria-label="Close navigation" onClick={() => drawer.current?.close()}><Icon name="close" /></button>{navigation()}</dialog><div className="dashboard-workspace">
    <header className="workspace-header"><div className="header-leading"><button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => drawer.current?.showModal()}><Icon name="menu" /></button><div className="breadcrumbs"><span>Workspace</span><Icon name="chevron" size={13} /><span className={!nested ? "breadcrumb-current" : ""}>{current}</span>{nested && <><Icon name="chevron" size={13} /><span className="breadcrumb-current">{nested}</span></>}</div></div><div className="header-trailing"><span className="workspace-tag"><span /> Shop management</span><span className="header-divider" /><div className="account-label"><span className="avatar">MS</span><div><strong>Shop admin</strong><small>Administrator</small></div></div></div></header>
    <main id="main-content" className="dashboard-content" tabIndex={-1}>{children}</main><footer className="workspace-footer"><span>MushtaqShop <span className="footer-dot">·</span> Your everyday business workspace</span><span>Inventory. People. Purchases.</span></footer>
  </div></div>;
}
