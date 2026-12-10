import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import mongoose from "mongoose";
import { purchaseService } from "../lib/purchase-service.mjs";

test("MongoDB: atomic stock/bill writes, rollback, concurrent retries and payments", { skip: process.env.RUN_PURCHASE_DB_TEST !== "1", timeout: 90000 }, async () => {
  // Always use a new isolated database; never write fixtures into the configured app database.
  const databaseName = `mshop_pt_${randomUUID().replaceAll("-", "").slice(0, 24)}`;
  const db = new mongoose.Mongoose();
  try {
    await db.connect(process.env.MONGODB_URI, { dbName: databaseName, serverSelectionTimeoutMS: 10000 });
    function model(file, name) {
      const source = readFileSync(new URL(`../models/${file}`, import.meta.url), "utf8")
        .replace(/^import .*\r?\n/gm, "").replace("export default", "globalThis.result =");
      const context = vm.createContext({ mongoose: db, process: { env: { NODE_ENV: "test" } } });
      vm.runInContext(source, context);
      assert.equal(context.result.modelName, name);
      return context.result;
    }
    const Purchase = model("Purchase.js", "Purchase");
    const Product = model("Product.js", "Product");
    const Supplier = db.model("Supplier", new db.Schema({ name: String, status: String, phone: String }));
    await Promise.all([Purchase.init(), Product.init(), Supplier.init()]);
    const supplier = await Supplier.create({ name: "Integration supplier", status: "active", phone: "0300" });
    const products = await Product.create([
      { sku: "TEST-A", name: "Product A", price: 50, qty: 5, cid: "test", images: ["test"] },
      { sku: "TEST-B", name: "Product B", price: 60, qty: 8, cid: "test", images: ["test"] },
    ]);
    const input = { requestKey: randomUUID(), supplier: String(supplier._id), purchaseDate: "2026-12-10", items: products.map((product, i) => ({ product: String(product._id), quantity: i === 0 ? 3 : 2, unitCost: i === 0 ? "10.25" : "20.10" })) };
    const service = purchaseService({ Purchase, Product, Supplier, connection: db.connection, newId: () => new db.Types.ObjectId() });
    const [first, retry] = await Promise.all([service.create(input, "test-admin"), service.create(input, "test-admin")]);
    assert.equal(String(first._id), String(retry._id));
    assert.equal(await Purchase.countDocuments(), 1);
    assert.equal(first.totalMinor, 7095);
    let stock = await Product.find().sort({ sku: 1 });
    assert.deepEqual(stock.map((item) => item.qty), [8, 10]);
    assert.deepEqual(stock.map((item) => item.price), [50, 60]);

    const realUpdate = Product.updateOne;
    Product.updateOne = function (filter, ...args) {
      if (String(filter._id) === String(products[1]._id)) throw new Error("Injected second stock write failure");
      return realUpdate.call(this, filter, ...args);
    };
    try {
      await assert.rejects(service.create({ ...input, requestKey: randomUUID() }, "test-admin"), /Injected/);
    } finally { Product.updateOne = realUpdate; }
    assert.equal(await Purchase.countDocuments(), 1);
    stock = await Product.find().sort({ sku: 1 });
    assert.deepEqual(stock.map((item) => item.qty), [8, 10]);

    const payment = { requestKey: randomUUID(), amount: "20.00", date: "2026-12-11", method: "cash" };
    await Promise.all([service.pay(String(first._id), payment, "test-admin"), service.pay(String(first._id), payment, "test-admin")]);
    let saved = await Purchase.findById(first._id);
    assert.equal(saved.paidMinor, 2000);
    assert.equal(saved.payments.length, 1);
    const competing = await Promise.allSettled([
      service.pay(String(first._id), { ...payment, requestKey: randomUUID(), amount: "40.00" }, "test-admin"),
      service.pay(String(first._id), { ...payment, requestKey: randomUUID(), amount: "40.00" }, "test-admin"),
    ]);
    assert.equal(competing.filter((result) => result.status === "fulfilled").length, 1);
    saved = await service.pay(String(first._id), { ...payment, requestKey: randomUUID(), amount: "10.95" }, "test-admin");
    assert.equal(saved.paidMinor, 7095);
    assert.equal(saved.payments.length, 3);
    await assert.rejects(service.pay(String(first._id), { ...payment, requestKey: randomUUID(), amount: "0.01" }, "test-admin"), /exceeds/);
    await Product.updateOne({ _id: products[0]._id }, { $set: { name: "Renamed", price: 999 } });
    await Supplier.deleteOne({ _id: supplier._id });
    saved = await Purchase.findById(first._id);
    assert.equal(saved.items[0].name, "Product A");
    assert.equal(saved.items[0].unitCostMinor, 1025);
    assert.equal(saved.supplierSnapshot.name, "Integration supplier");
    assert.equal((await Product.findById(products[0]._id)).qty, 8);
  } finally {
    try {
      if (db.connection.readyState === 1) {
        assert.match(databaseName, /^mshop_pt_[a-f0-9]{24}$/);
        assert.equal(db.connection.name, databaseName);
        await db.connection.dropDatabase();
      }
    } finally { await db.disconnect(); }
  }
});
