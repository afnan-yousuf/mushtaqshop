import assert from "node:assert/strict";
import test from "node:test";
import { purchaseService } from "../lib/purchase-service.mjs";
import { normalizePurchase, moneyToMinor, dateOnly, billStatus } from "../lib/purchase-values.mjs";

const supplierId = "111111111111111111111111";
const productA = "222222222222222222222222";
const productB = "333333333333333333333333";
const purchaseId = "444444444444444444444444";
const entry = () => ({ requestKey: "purchase-submission-001", supplier: supplierId, purchaseDate: "2026-12-10", items: [{ product: productA, quantity: 3, unitCost: "10.25" }, { product: productB, quantity: 2, unitCost: "20.10" }] });
const payment = (amount, key = "payment-submission-001") => ({ requestKey: key, amount, date: "2026-12-11", method: "cash", reference: "receipt-1" });

// A transaction-aware fake for fault injection. Real MongoDB coverage is separate.
function fixture() {
  let bills = [];
  let stock = [{ _id: productA, name: "Product A", sku: "A", qty: 5, status: "active" }, { _id: productB, name: "Product B", sku: "B", qty: 8, status: "active" }];
  let failProduct;
  let supplierActive = true;
  const Purchase = {
    init: async () => {},
    findOne: async (filter) => bills.find((bill) => bill.requestKey === filter.requestKey),
    findById: async (id) => bills.find((bill) => bill._id === id),
    create: async ([value], options) => {
      assert.ok(options.session);
      const bill = { ...structuredClone(value), paidMinor: 0, payments: [] };
      bills.push(bill);
      return [bill];
    },
    findOneAndUpdate: async (filter, update) => {
      const bill = bills.find((record) => record._id === filter._id);
      if (!bill || bill.purchaseDate > filter.purchaseDate.$lte || bill.payments.some((item) => item.requestKey === filter["payments.requestKey"].$ne) || bill.totalMinor - bill.paidMinor < filter.$expr.$gte[1]) return null;
      // No await between checking and updating: emulate MongoDB atomic document update.
      bill.paidMinor += update.$inc.paidMinor;
      bill.payments.push(update.$push.payments);
      return structuredClone(bill);
    },
  };
  const service = purchaseService({
    Purchase, newId: () => purchaseId,
    Supplier: { findOne: (filter) => ({ session: async (session) => { assert.ok(session); assert.equal(filter.status, "active"); return supplierActive && filter._id === supplierId ? { name: "Original supplier", phone: "0300" } : null; } }) },
    Product: {
      find: (filter) => ({ session: async (session) => { assert.ok(session); return stock.filter((item) => filter._id.$in.includes(item._id) && item.status === filter.status); } }),
      updateOne: async (filter, update, options) => {
        assert.ok(options.session);
        if (filter._id === failProduct) throw new Error("Injected stock write failure");
        const row = stock.find((item) => item._id === filter._id && item.status === filter.status);
        if (!row) return { matchedCount: 0 };
        row.qty += update.$inc.qty;
        return { matchedCount: 1 };
      },
    },
    connection: { transaction: async (callback) => {
      const snapshot = structuredClone({ stock, bills });
      try { return await callback({ transaction: true }); }
      catch (error) { stock = snapshot.stock; bills = snapshot.bills; throw error; }
    } },
  });
  return { service, stock: () => stock, bills: () => bills, fail: (id) => { failProduct = id; }, deactivateSupplier: () => { supplierActive = false; } };
}

test("exact monetary values and invalid purchase inputs", () => {
  assert.equal(moneyToMinor("0.29"), 29);
  assert.equal(moneyToMinor("10.2"), 1020);
  assert.equal(normalizePurchase(entry()).totalMinor, 7095);
  for (const amount of ["", "-1", "1.001", "1e3", Infinity, null]) assert.throws(() => moneyToMinor(amount));
  assert.throws(() => dateOnly("2026-02-30", "Date"));
  for (const quantity of [0, -1, 1.5, "3", 1000001]) {
    const input = entry(); input.items[0].quantity = quantity;
    assert.throws(() => normalizePurchase(input));
  }
  const duplicate = entry(); duplicate.items.push(duplicate.items[0]);
  assert.throws(() => normalizePurchase(duplicate), /only once/);
  assert.throws(() => normalizePurchase({ ...entry(), items: [] }));
});

test("purchase increases every product once and retains historical costs and supplier details", async () => {
  const f = fixture();
  const bill = await f.service.create(entry(), "admin-1");
  assert.deepEqual(f.stock().map((item) => item.qty), [8, 10]);
  assert.equal(bill.totalMinor, 7095);
  assert.equal(bill.items[0].unitCostMinor, 1025);
  assert.equal(bill.items[0].lineTotalMinor, 3075);
  assert.equal(bill.supplierSnapshot.name, "Original supplier");
  assert.equal(billStatus(bill), "unpaid");
  f.stock()[0].name = "Renamed";
  assert.equal(bill.items[0].name, "Product A");
  const retry = await f.service.create(entry(), "admin-1");
  assert.equal(retry._id, bill._id);
  assert.equal(f.bills().length, 1);
  assert.deepEqual(f.stock().map((item) => item.qty), [8, 10]);
  await assert.rejects(f.service.create({ ...entry(), notes: "Different payload" }, "admin-1"), /different details/);
});

test("failed stock update rolls back the purchase and all earlier stock changes", async () => {
  const f = fixture(); f.fail(productB);
  await assert.rejects(f.service.create(entry(), "admin-1"), /Injected/);
  assert.deepEqual(f.stock().map((item) => item.qty), [5, 8]);
  assert.equal(f.bills().length, 0);
});

test("missing/inactive products and suppliers cannot create a purchase", async () => {
  const f = fixture(); f.stock()[1].status = "inactive";
  await assert.rejects(f.service.create(entry(), "admin-1"), /inactive/);
  assert.equal(f.bills().length, 0);
  f.deactivateSupplier();
  await assert.rejects(f.service.create(entry(), "admin-1"), /active supplier/);
});

test("partial/full payments preserve stock, reject overpayments and replay safely", async () => {
  const f = fixture(); await f.service.create(entry(), "admin-1");
  const partial = await f.service.pay(purchaseId, payment("20.00"), "admin-1");
  assert.equal(partial.paidMinor, 2000);
  assert.equal(billStatus(partial), "partial");
  await f.service.pay(purchaseId, payment("20.00"), "admin-1");
  assert.equal(f.bills()[0].payments.length, 1);
  await assert.rejects(f.service.pay(purchaseId, payment("21.00"), "admin-1"), /different details/);
  await assert.rejects(f.service.pay(purchaseId, payment("50.96", "payment-overflow-001"), "admin-1"), /exceeds/);
  await assert.rejects(f.service.pay(purchaseId, { ...payment("1.00", "payment-early-001"), date: "2026-12-09" }, "admin-1"), /before/);
  const paid = await f.service.pay(purchaseId, payment("50.95", "payment-submission-002"), "admin-1");
  assert.equal(billStatus(paid), "paid");
  assert.equal(paid.payments.length, 2);
  assert.deepEqual(f.stock().map((item) => item.qty), [8, 10]);
});

test("concurrent payment attempts cannot exceed the balance", async () => {
  const f = fixture(); await f.service.create(entry(), "admin-1");
  const results = await Promise.allSettled([
    f.service.pay(purchaseId, payment("50.00", "concurrent-payment-001"), "admin-1"),
    f.service.pay(purchaseId, payment("50.00", "concurrent-payment-002"), "admin-2"),
  ]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(f.bills()[0].paidMinor, 5000);
  assert.equal(f.bills()[0].payments.length, 1);
});
