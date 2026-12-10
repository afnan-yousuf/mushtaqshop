import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import mongoose from "mongoose";

const modelSource = readFileSync(new URL("../models/Product.js", import.meta.url), "utf8")
  .replace('import mongoose from "mongoose"', "")
  .replace("export default", "globalThis.Product =");
const routeSource = readFileSync(new URL("../app/api/products/route.js", import.meta.url), "utf8")
  .replace(/^import .*;\r?\n/gm, "")
  .replace(/export async function/g, "async function");

test("add and update send qty to MongoDB after reloading an older Product schema", async () => {
  const db = new mongoose.Mongoose();
  const oldModel = db.model("Product", new db.Schema({ name: String }));
  assert.equal(new oldModel({ name: "Old", qty: 12 }).toObject().qty, undefined);

  const context = vm.createContext({ mongoose: db, process: { env: { NODE_ENV: "development" } } });
  vm.runInContext(modelSource, context);
  const Product = context.Product;
  assert.notEqual(Product, oldModel);

  // Capture the actual Mongoose collection boundary without touching live data.
  let stored;
  Product.collection.insertOne = async (doc) => {
    stored = { ...doc };
    return { acknowledged: true, insertedId: doc._id };
  };
  Product.collection.findOneAndUpdate = async (_filter, update) => {
    Object.assign(stored, update.$set);
    return { ...stored };
  };
  Object.assign(context, {
    NextResponse: Response, dbConnection: async () => {}, Buffer,
    cloudinary: { uploader: { upload_stream: (_options, callback) => ({
      end: () => callback(null, { secure_url: "https://example.com/test-product.jpg" }),
    }) } },
  });
  vm.runInContext(routeSource, context);
  const request = (body) => ({
    json: async () => body,
    formData: async () => {
      const data = new FormData();
      for (const [key, value] of Object.entries(body)) data.set(key, String(value));
      data.append("images", new Blob(["test-image"], { type: "image/jpeg" }), "test.jpg");
      return data;
    },
  });

  const created = await context.POST(request({ sku: "QTY-TEST", name: "Test", price: 10, cid: "test", qty: 12 }));
  assert.equal(created.status, 201);
  assert.equal(stored.qty, 12);
  assert.equal((await created.json()).data.qty, 12);

  for (const qty of [7, 0]) {
    const updated = await context.PUT(request({ id: String(stored._id), qty }));
    assert.equal(updated.status, 200);
    assert.equal(stored.qty, qty);
    assert.equal((await updated.json()).data.qty, qty);
  }
  await context.PUT(request({ id: String(stored._id), name: "Renamed" }));
  assert.equal(stored.qty, 0);
  await context.POST(request({ sku: "DEFAULT", name: "Default", price: 10, cid: "test" }));
  assert.equal(stored.qty, 0);
});
