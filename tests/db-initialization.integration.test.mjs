import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import mongoose from "mongoose";

test("models loaded during database connection initialize and remain usable", { skip: process.env.RUN_DB_INIT_TEST !== "1", timeout: 60000 }, async () => {
  const databaseName = `mshop_init_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/${databaseName}`;
  const db = new mongoose.Mongoose();
  const source = readFileSync(new URL("../lib/db.js", import.meta.url), "utf8")
    .replace(/^import .*;\r?\n/gm, "").replace("export default async function", "async function");
  const context = vm.createContext({ mongoose: db, global: {}, console: { log() {} }, process: { env: { MONGODB_URI: uri.toString() } } });
  vm.runInContext(source, context);
  try {
    // Next dev can load a new route/model while another route is connecting.
    const connecting = context.dbConnection();
    const Sale = db.model("LateSale", new db.Schema({ requestKey: { type: String, unique: true } }));
    const [connectionResult, modelResult] = await Promise.allSettled([connecting, Sale.init()]);
    assert.equal(connectionResult.status, "fulfilled");
    assert.equal(modelResult.status, "fulfilled", modelResult.reason?.message);
    await Sale.init();
    const row = await Sale.create({ requestKey: randomUUID() });
    assert.ok(await Sale.findById(row._id));
  } finally {
    try {
      if (db.connection.readyState === 1) {
        assert.match(databaseName, /^mshop_init_[a-f0-9]{20}$/);
        assert.equal(db.connection.name, databaseName);
        await db.connection.dropDatabase();
      }
    } finally { await db.disconnect(); }
  }
});
