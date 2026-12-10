import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import mongoose from "mongoose";

const modelSource = readFileSync(new URL("../models/contact-model.js", import.meta.url), "utf8")
  .replace(/^import .*;\r?\n/gm, "").replace("export default function", "function");
const handlerSource = readFileSync(new URL("../lib/contact-handlers.js", import.meta.url), "utf8")
  .replace(/^import .*;\r?\n/gm, "").replace("export function", "function");

for (const name of ["Supplier", "Customer"]) {
  test(`${name}: CRUD persistence, validation and admin protection`, async () => {
    const db = new mongoose.Mongoose();
    let role = "admin";
    let connected = 0;
    const context = vm.createContext({
      mongoose: db, process: { env: { NODE_ENV: "test" } }, Response, console,
      cookies: async () => ({ get: () => role ? { value: "test-token" } : undefined }),
      verifyToken: async () => ({ role }), dbConnection: async () => { connected++; },
    });
    vm.runInContext(modelSource, context);
    vm.runInContext(handlerSource, context);
    const Model = context.contactModel(name);
    const rows = new Map();
    Model.collection.insertOne = async (doc) => {
      rows.set(String(doc._id), { ...doc });
      return { acknowledged: true, insertedId: doc._id };
    };
    Model.collection.find = () => ({ toArray: async () => [...rows.values()] });
    Model.collection.findOneAndUpdate = async (filter, update) => {
      const row = rows.get(String(filter._id));
      if (!row) return null;
      Object.assign(row, update.$set);
      return { ...row };
    };
    Model.collection.findOneAndDelete = async (filter) => {
      const row = rows.get(String(filter._id));
      rows.delete(String(filter._id));
      return row || null;
    };
    const handlers = context.contactHandlers(Model);
    const request = (body) => ({ json: async () => body });
    for (const [access, expected] of [[null, 401], ["user", 403]]) {
      role = access;
      for (const method of ["GET", "POST", "PUT", "DELETE"]) {
        assert.equal((await handlers[method](request({}))).status, expected);
      }
    }
    assert.equal(connected, 0);
    role = "admin";
    for (const body of [null, [], { name: "  " }, { name: "Test", phone: 123 }, { name: "Test", email: "bad" }, { name: "Test", status: "invalid" }]) {
      assert.equal((await handlers.POST(request(body))).status, 400);
    }
    const created = await handlers.POST(request({ name: "  Test Contact  ", phone: "+92 03001234567", email: "TEST@example.com", address: "Lahore", notes: "Delivery contact", company: "Shop", status: "active", ignored: "value" }));
    assert.equal(created.status, 201);
    const record = (await created.json()).data;
    assert.equal(record.name, "Test Contact");
    assert.equal(record.email, "test@example.com");
    assert.equal(rows.get(record._id).phone, "+92 03001234567");
    assert.equal(rows.get(record._id).ignored, undefined);
    assert.equal((await (await handlers.GET()).json()).data.length, 1);
    assert.equal((await handlers.PUT(request({ id: "invalid", name: "Other" }))).status, 400);
    assert.equal((await handlers.PUT(request({ id: record._id, name: " " }))).status, 400);
    assert.equal((await handlers.PUT(request({ id: record._id, status: "invalid" }))).status, 400);
    const updated = await handlers.PUT(request({ id: record._id, name: "Updated", phone: "", status: "inactive" }));
    assert.equal(updated.status, 200);
    assert.equal((await updated.json()).data.status, "inactive");
    assert.equal(rows.get(record._id).phone, "");
    assert.equal(rows.get(record._id).address, "Lahore");
    assert.equal((await handlers.PUT(request({ id: "000000000000000000000000", name: "Missing" }))).status, 404);
    assert.equal((await handlers.DELETE(request({ id: record._id }))).status, 200);
    assert.equal(rows.size, 0);
    assert.equal((await handlers.DELETE(request({ id: record._id }))).status, 404);
  });
}
