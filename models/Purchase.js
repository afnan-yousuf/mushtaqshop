import mongoose from "mongoose";

const integer = { type: Number, required: true, min: 0, validate: Number.isSafeInteger };
const PurchaseSchema = new mongoose.Schema({
  billNumber: { type: String, required: true, unique: true },
  requestKey: { type: String, required: true, unique: true },
  requestHash: { type: String, required: true },
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
  supplierSnapshot: { name: String, company: String, phone: String, email: String, address: String },
  purchaseDate: { type: String, required: true },
  supplierReference: { type: String, default: "" },
  notes: { type: String, default: "" },
  currency: { type: String, default: "PKR", enum: ["PKR"] },
  items: [{
    _id: false, product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true }, sku: { type: String, required: true },
    quantity: { ...integer, min: 1 }, unitCostMinor: integer, lineTotalMinor: integer,
  }],
  totalMinor: integer,
  paidMinor: { ...integer, default: 0 },
  createdBy: { type: String, required: true },
  payments: [{
    requestKey: { type: String, required: true }, requestHash: { type: String, required: true },
    amountMinor: { ...integer, min: 1 }, date: { type: String, required: true },
    method: { type: String, enum: ["cash", "bank", "other"], required: true },
    reference: String, notes: String, recordedBy: { type: String, required: true },
    recordedAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true });
PurchaseSchema.index({ purchaseDate: -1, createdAt: -1 });
PurchaseSchema.index({ supplier: 1, purchaseDate: -1 });

if (process.env.NODE_ENV === "development" && mongoose.models.Purchase) mongoose.deleteModel("Purchase");
export default mongoose.models.Purchase || mongoose.model("Purchase", PurchaseSchema);
