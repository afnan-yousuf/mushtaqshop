import { Suspense } from "react";
import SaleInvoice from "./SaleInvoice";

export default function SalePage({ params }) {
  return <Suspense fallback={<p>Loading invoice...</p>}><SaleInvoice params={params} /></Suspense>;
}
