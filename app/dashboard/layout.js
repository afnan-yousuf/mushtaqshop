import DashboardShell from "./components/DashboardShell";
import { Suspense } from "react";

export default function DashboardLayout({ children }) {
  return <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-zinc-500" role="status">Loading workspace...</div>}><DashboardShell>{children}</DashboardShell></Suspense>;
}
