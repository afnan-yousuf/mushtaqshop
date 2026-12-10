import mongoose from "mongoose";

export default function contactModel(name) {
  const schema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 120 },
    company: { type: String, trim: true, default: "", maxlength: 120 },
    phone: { type: String, trim: true, default: "", maxlength: 40 },
    email: {
      type: String, trim: true, lowercase: true, default: "", maxlength: 254,
      validate: { validator: (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), message: "Enter a valid email address" },
    },
    address: { type: String, trim: true, default: "", maxlength: 1000 },
    notes: { type: String, trim: true, default: "", maxlength: 2000 },
    status: { type: String, enum: ["active", "inactive"], default: "active", required: true },
  }, { timestamps: true });
  if (process.env.NODE_ENV === "development" && mongoose.models[name]) mongoose.deleteModel(name);
  return mongoose.models[name] || mongoose.model(name, schema);
}
