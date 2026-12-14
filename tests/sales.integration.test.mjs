import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import mongoose from "mongoose";
import { saleService } from "../lib/sale-service.mjs";

test("MongoDB: atomic stock/bill writes, rollback, concurrent retries and payments", { skip: process.env.RUN_SALE_DB_TEST !== "1", timeout: 90000 }, async () => {
  // Always use a new isolated database; never write fixtures into the configured app database.
  const databaseName = `mshop_st_${randomUUID().replaceAll("-", "").slice(0, 24)}`;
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
    const Sale = model("Sale.js", "Sale");
    const Product = model("Product.js", "Product");
    const Customer = db.model("Customer", new db.Schema({ name: String, status: String, phone: String }));
    await Promise.all([Sale.init(), Product.init(), Customer.init()]);
    const customer = await Customer.create({ name: "Integration customer", status: "active", phone: "0300" });
    const products = await Product.create([
      { sku: "TEST-A", name: "Product A", price: 50, qty: 5, cid: "test", images: ["test"] },
      { sku: "TEST-B", name: "Product B", price: 60, qty: 8, cid: "test", images: ["test"] },
    ]);
    const input = { requestKey: randomUUID(), customer: String(customer._id), saleDate: "2026-12-10", items: products.map((product, i) => ({ product: String(product._id), quantity: i === 0 ? 3 : 2, unitPrice: i === 0 ? "10.25" : "20.10" })) };
    delete input.items[0].unitPrice;
    const service = saleService({ Sale, Product, Customer, connection: db.connection, newId: () => new db.Types.ObjectId() });
    const [first, retry] = await Promise.all([service.create(input, "test-admin"), service.create(input, "test-admin")]);
    assert.equal(String(first._id), String(retry._id));
    assert.equal(await Sale.countDocuments(), 1);
    assert.equal(first.totalMinor, 19020);
    let stock = await Product.find().sort({ sku: 1 });
    assert.deepEqual(stock.map((item) => item.qty), [2, 6]);
    assert.deepEqual(stock.map((item) => item.price), [50, 60]);

    const realUpdate = Product.updateOne;
    Product.updateOne = function (filter, ...args) {
      if (String(filter._id) === String(products[1]._id)) throw new Error("Injected second stock write failure");
      return realUpdate.call(this, filter, ...args);
    };
    try {
      await assert.rejects(service.create({ ...input, items: input.items.map(line => ({ ...line, quantity: 1 })), requestKey: randomUUID() }, "test-admin"), /Injected/);
    } finally { Product.updateOne = realUpdate; }
    assert.equal(await Sale.countDocuments(), 1);
    stock = await Product.find().sort({ sku: 1 });
    assert.deepEqual(stock.map((item) => item.qty), [2, 6]);

    const payment = { requestKey: randomUUID(), amount: "20.00", date: "2026-12-11", method: "cash" };
    await Promise.all([service.pay(String(first._id), payment, "test-admin"), service.pay(String(first._id), payment, "test-admin")]);
    let saved = await Sale.findById(first._id);
    assert.equal(saved.paidMinor, 2000);
    assert.equal(saved.payments.length, 1);
    const competing = await Promise.allSettled([
      service.pay(String(first._id), { ...payment, requestKey: randomUUID(), amount: "100.00" }, "test-admin"),
      service.pay(String(first._id), { ...payment, requestKey: randomUUID(), amount: "100.00" }, "test-admin"),
    ]);
    assert.equal(competing.filter((result) => result.status === "fulfilled").length, 1);
    saved = await service.pay(String(first._id), { ...payment, requestKey: randomUUID(), amount: "70.20" }, "test-admin");
    assert.equal(saved.paidMinor, 19020);
    assert.equal(saved.payments.length, 3);
    await assert.rejects(service.pay(String(first._id), { ...payment, requestKey: randomUUID(), amount: "0.01" }, "test-admin"), /exceeds/);
    await Product.updateOne({ _id: products[0]._id }, { $set: { name: "Renamed", price: 999 } });
    const competingSales = await Promise.allSettled([
      service.create({ ...input, requestKey: randomUUID(), items: [{ product: String(products[0]._id), quantity: 2 }] }, "test-admin"),
      service.create({ ...input, requestKey: randomUUID(), items: [{ product: String(products[0]._id), quantity: 2 }] }, "test-admin"),
    ]);
    assert.equal(competingSales.filter(result => result.status === "fulfilled").length, 1);
    assert.equal((await Product.findById(products[0]._id)).qty, 0);
    assert.equal(await Sale.countDocuments(), 2);
    await Customer.deleteOne({ _id: customer._id });
    saved = await Sale.findById(first._id);
    assert.equal(saved.items[0].name, "Product A");
    assert.equal(saved.items[0].unitPriceMinor, 5000);
    assert.equal(saved.customerSnapshot.name, "Integration customer");
    assert.equal((await Product.findById(products[0]._id)).qty, 0);
  } finally {
    try {
      if (db.connection.readyState === 1) {
        assert.match(databaseName, /^mshop_st_[a-f0-9]{24}$/);
        assert.equal(db.connection.name, databaseName);
        await db.connection.dropDatabase();
      }
    } finally { await db.disconnect(); }
  }
});
