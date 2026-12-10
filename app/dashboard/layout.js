import Link from "next/link";

export default function DashboardLayout({ children }) {
  return (
    <div className="min-h-screen bg-zinc-100">
      <nav className="bg-black p-4 flex items-center justify-between">
        <Link href="/dashboard" className="text-white font-bold text-xl">
          Dukan Management
        </Link>
        <form action="/api/logout" method="POST" className="flex items-center">
          <button className="text-zinc-300 hover:text-white underline">
            Logout
          </button>
        </form>
      </nav>
      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="w-full md:w-64 shrink-0 bg-zinc-200 p-4 border-r border-zinc-300">
          <nav className="space-y-2">
            <Link
              href="/dashboard"
              className="block p-2 rounded bg-zinc-300 text-zinc-800"
            >
              Dashboard
            </Link>
            <Link
              href="/dashboard/products"
              className="block p-2 rounded hover:bg-zinc-300 text-zinc-800"
            >
              Products
            </Link>
            <Link
              href="/dashboard/sales"
              className="block p-2 rounded hover:bg-zinc-300 text-zinc-800"
            >
              Sales
            </Link>
            <Link
              href="/dashboard/categories"
              className="block p-2 rounded hover:bg-zinc-300 text-zinc-800"
            >
              Categories
            </Link>
            <Link href="/dashboard/suppliers" className="block p-2 rounded hover:bg-zinc-300 text-zinc-800">
              Suppliers
            </Link>
            <Link href="/dashboard/customers" className="block p-2 rounded hover:bg-zinc-300 text-zinc-800">
              Customers
            </Link>
          </nav>
        </aside>
        <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
