import { PurchaseError as SaleError, objectId, requestKey, dateOnly, textValue, moneyToMinor } from "./purchase-values.mjs";
export { SaleError };
export { billStatus as invoiceStatus, formatMoney, today } from "./purchase-values.mjs";
export { objectId, normalizePayment, MAX_AMOUNT, moneyToMinor, dateOnly } from "./purchase-values.mjs";

export function normalizeSale(body) {
  if (!body || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 100) throw new SaleError("Add between 1 and 100 products");
  const seen = new Set();
  const items = body.items.map((line) => {
    const product = objectId(line?.product, "Product");
    if (seen.has(product)) throw new SaleError("Select each product only once; combine its quantities");
    seen.add(product);
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 1_000_000) throw new SaleError("Quantity must be a whole number between 1 and 1,000,000");
    // A missing price uses the product's database price. An explicit price is an invoice-only override.
    const unitPriceMinor = line.unitPrice === undefined ? null : moneyToMinor(line.unitPrice, "Unit price");
    return { product, quantity: line.quantity, unitPriceMinor };
  });
  return {
    requestKey: requestKey(body.requestKey), customer: objectId(body.customer, "Customer"),
    saleDate: dateOnly(body.saleDate, "Sale date"), customerReference: textValue(body.customerReference, "Customer reference", 120),
    notes: textValue(body.notes, "Notes"), items,
  };
}
