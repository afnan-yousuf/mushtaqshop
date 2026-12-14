import { createHash } from "node:crypto";
import { normalizeSale, normalizePayment, objectId, SaleError, MAX_AMOUNT, moneyToMinor } from "./sale-values.mjs";

const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
function replay(record, fingerprint) {
  if (record.requestHash !== fingerprint) throw new SaleError("This submission was already used for different details. Reload before creating a new entry.", 409);
  return record;
}

export function saleService({ Sale, Product, Customer, connection, newId }) {
  return {
    async create(body, actor) {
      const input = normalizeSale(body);
      const fingerprint = hash(input);
      await Sale.init();
      const existing = await Sale.findOne({ requestKey: input.requestKey });
      if (existing) return replay(existing, fingerprint);
      const id = newId();
      try {
        return await connection.transaction(async (session) => {
          // MongoDB may retry this callback after another copy of the same
          // submission commits. Resolve that invoice before checking depleted stock.
          const committed = await Sale.findOne({ requestKey: input.requestKey }, null, { session });
          if (committed) return replay(committed, fingerprint);
          const customer = await Customer.findOne({ _id: input.customer, status: "active" }).session(session);
          if (!customer) throw new SaleError("Select an active customer");
          const products = await Product.find({ _id: { $in: input.items.map((line) => line.product) }, status: "active" }).session(session);
          const byId = new Map(products.map((product) => [String(product._id), product]));
          let totalMinor = 0;
          const items = input.items.map((line) => {
            const product = byId.get(line.product);
            if (!product) throw new SaleError("One or more products no longer exist or are inactive");
            const available = product.qty ?? 0;
            if (!Number.isSafeInteger(available) || available < line.quantity) throw new SaleError(`Insufficient stock for ${product.name}. Available Qty: ${available}`, 409);
            const unitPriceMinor = line.unitPriceMinor ?? moneyToMinor(product.price, `Price for ${product.name}`);
            const lineTotalMinor = line.quantity * unitPriceMinor;
            totalMinor += lineTotalMinor;
            if (!Number.isSafeInteger(totalMinor) || totalMinor > MAX_AMOUNT) throw new SaleError("Sale total is too large");
            return { ...line, name: product.name, sku: product.sku, unitPriceMinor, lineTotalMinor };
          });
          if (totalMinor <= 0) throw new SaleError("Sale total must be greater than zero");
          const [sale] = await Sale.create([{
            ...input, _id: id, invoiceNumber: `INV-${String(id).toUpperCase()}`, requestHash: fingerprint,
            customerSnapshot: Object.fromEntries(["name", "company", "phone", "email", "address"].map((field) => [field, customer[field] || ""])),
            items, totalMinor, paidMinor: 0, payments: [], createdBy: actor,
          }], { session });
          // Guard the stock deduction inside the same transaction as the invoice.
          // Concurrent sales cannot consume the same remaining units.
          for (const line of items) {
            const result = await Product.updateOne({ _id: line.product, status: "active", qty: { $gte: line.quantity } }, { $inc: { qty: -line.quantity } }, { session });
            if (result.matchedCount !== 1) throw new SaleError("Stock changed while saving. Refresh the products and try again.", 409);
          }
          return sale;
        });
      } catch (error) {
        if (error.code === 11000) {
          const saved = await Sale.findOne({ requestKey: input.requestKey });
          if (saved) return replay(saved, fingerprint);
        }
        throw error;
      }
    },
    async pay(id, body, actor) {
      objectId(id, "Sale");
      const payment = normalizePayment(body);
      const fingerprint = hash(payment);
      const updated = await Sale.findOneAndUpdate({
        _id: id, saleDate: { $lte: payment.date }, "payments.requestKey": { $ne: payment.requestKey },
        $expr: { $gte: [{ $subtract: ["$totalMinor", "$paidMinor"] }, payment.amountMinor] },
      }, {
        $inc: { paidMinor: payment.amountMinor },
        $push: { payments: { ...payment, requestHash: fingerprint, recordedBy: actor, recordedAt: new Date() } },
      }, { returnDocument: "after", runValidators: true });
      if (updated) return updated;
      const sale = await Sale.findById(id);
      if (!sale) throw new SaleError("Sale not found", 404);
      const prior = sale.payments.find((item) => item.requestKey === payment.requestKey);
      if (prior) { replay(prior, fingerprint); return sale; }
      if (payment.date < sale.saleDate) throw new SaleError("Payment date cannot be before the sale date");
      throw new SaleError("Payment exceeds the outstanding balance. Refresh the invoice and try again.", 409);
    },
  };
}
