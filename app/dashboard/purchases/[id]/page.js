import { Suspense } from "react";
import PurchaseBill from "./PurchaseBill";

export default function PurchasePage({ params }) {
  return <Suspense fallback={<p>Loading bill...</p>}><PurchaseBill params={params} /></Suspense>;
}
