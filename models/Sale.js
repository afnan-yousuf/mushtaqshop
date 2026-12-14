import mongoose from "mongoose";

const integer = {
  type: Number,
  required: true,
  min: 0,
  validate: Number.isSafeInteger,
};
const SaleSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    requestKey: { type: String, required: true, unique: true },
    requestHash: { type: String, required: true },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    customerSnapshot: {
      name: String,
      company: String,
      phone: String,
      email: String,
      address: String,
    },
    saleDate: { type: String, required: true },
    customerReference: { type: String, default: "" },
    notes: { type: String, default: "" },
    currency: { type: String, default: "PKR", enum: ["PKR"] },
    items: [
      {
        _id: false,
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        name: { type: String, required: true },
        sku: { type: String, required: true },
        quantity: { ...integer, min: 1 },
        unitPriceMinor: integer,
        lineTotalMinor: integer,
      },
    ],
    totalMinor: integer,
    paidMinor: { ...integer, default: 0 },
    createdBy: { type: String, required: true },
    payments: [
      {
        requestKey: { type: String, required: true },
        requestHash: { type: String, required: true },
        amountMinor: { ...integer, min: 1 },
        date: { type: String, required: true },
        method: {
          type: String,
          enum: ["cash", "bank", "other"],
          required: true,
        },
        reference: String,
        notes: String,
        recordedBy: { type: String, required: true },
        recordedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);
SaleSchema.index({ saleDate: -1, createdAt: -1 });
SaleSchema.index({ customer: 1, saleDate: -1 });

if (process.env.NODE_ENV === "development" && mongoose.models.Sale)
  mongoose.deleteModel("Sale");
export default mongoose.models.Sale || mongoose.model("Sale", SaleSchema);
