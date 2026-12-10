import { createHash } from "node:crypto";
import { normalizePurchase, normalizePayment, objectId, PurchaseError } from "./purchase-values.mjs";

const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
function replay(record, fingerprint) {
  if (record.requestHash !== fingerprint) throw new PurchaseError("This submission was already used for different details. Reload before creating a new entry.", 409);
  return record;
}

export function purchaseService({ Purchase, Product, Supplier, connection, newId }) {
  return {
    async create(body, actor) {
      const input = normalizePurchase(body);
      const fingerprint = hash(input);
      // Build unique indexes before the transaction, including on the first use.
      await Purchase.init();
      const existing = await Purchase.findOne({ requestKey: input.requestKey });
      if (existing) return replay(existing, fingerprint);
      const id = newId();
      try {
        return await connection.transaction(async (session) => {
          const supplier = await Supplier.findOne({ _id: input.supplier, status: "active" }).session(session);
          if (!supplier) throw new PurchaseError("Select an active supplier");
          const products = await Product.find({ _id: { $in: input.items.map((line) => line.product) }, status: "active" }).session(session);
          const byId = new Map(products.map((product) => [String(product._id), product]));
          const items = input.items.map((line) => {
            const product = byId.get(line.product);
            if (!product) throw new PurchaseError("One or more products no longer exist or are inactive");
            const qty = product.qty ?? 0;
            if (!Number.isSafeInteger(qty) || qty < 0 || !Number.isSafeInteger(qty + line.quantity)) throw new PurchaseError(`Correct the available quantity for ${product.name} before purchasing`);
            return { ...line, name: product.name, sku: product.sku };
          });
          const [purchase] = await Purchase.create([{
            ...input, _id: id, billNumber: `PUR-${String(id).toUpperCase()}`, requestHash: fingerprint,
            supplierSnapshot: Object.fromEntries(["name", "company", "phone", "email", "address"].map((field) => [field, supplier[field] || ""])),
            items, createdBy: actor,
          }], { session });
          // Sequential transaction operations: all stock increments and the bill commit together.
          for (const line of items) {
            const result = await Product.updateOne({ _id: line.product, status: "active" }, { $inc: { qty: line.quantity } }, { session });
            if (result.matchedCount !== 1) throw new PurchaseError("A product changed during purchase. Please retry.", 409);
          }
          return purchase;
        });
      } catch (error) {
        if (error.code === 11000) {
          const saved = await Purchase.findOne({ requestKey: input.requestKey });
          if (saved) return replay(saved, fingerprint);
        }
        throw error;
      }
    },
    async pay(id, body, actor) {
      objectId(id, "Purchase");
      const payment = normalizePayment(body);
      const fingerprint = hash(payment);
      // One document update makes balance checking, payment history and paid total atomic.
      const updated = await Purchase.findOneAndUpdate({
        _id: id, purchaseDate: { $lte: payment.date }, "payments.requestKey": { $ne: payment.requestKey },
        $expr: { $gte: [{ $subtract: ["$totalMinor", "$paidMinor"] }, payment.amountMinor] },
      }, {
        $inc: { paidMinor: payment.amountMinor },
        $push: { payments: { ...payment, requestHash: fingerprint, recordedBy: actor, recordedAt: new Date() } },
      }, { returnDocument: "after", runValidators: true });
      if (updated) return updated;
      const purchase = await Purchase.findById(id);
      if (!purchase) throw new PurchaseError("Purchase not found", 404);
      const prior = purchase.payments.find((item) => item.requestKey === payment.requestKey);
      if (prior) { replay(prior, fingerprint); return purchase; }
      if (payment.date < purchase.purchaseDate) throw new PurchaseError("Payment date cannot be before the purchase date");
      throw new PurchaseError("Payment exceeds the outstanding balance. Refresh the bill and try again.", 409);
    },
  };
}
