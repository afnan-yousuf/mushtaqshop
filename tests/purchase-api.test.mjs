import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { PurchaseError } from "../lib/purchase-values.mjs";

test("purchase routes enforce admin access before connecting and retain the actor", async () => {
  let user = null;
  let connections = 0;
  let calls = 0;
  const source = readFileSync(new URL("../lib/purchase-api.js", import.meta.url), "utf8")
    .replace(/^import .*;\r?\n/gm, "").replace("export { Purchase };", "").replace(/export /g, "");
  const context = vm.createContext({
    mongoose: { connection: {}, Types: {} }, Purchase: {}, Product: {}, Supplier: {},
    purchaseService: () => ({}), PurchaseError, Response, console,
    cookies: async () => ({ get: () => user ? { value: "test-token" } : undefined }),
    verifyToken: async () => user, dbConnection: async () => { connections++; },
  });
  vm.runInContext(source, context);
  const handler = context.purchaseRoute(async (_request, _context, actor) => {
    calls++; return Response.json({ actor });
  });
  assert.equal((await handler()).status, 401);
  user = { role: "user", userId: "regular-user" };
  assert.equal((await handler()).status, 403);
  assert.equal(connections, 0);
  assert.equal(calls, 0);
  user = { role: "admin", userId: "admin-123" };
  assert.equal((await (await handler()).json()).actor, "admin-123");
  assert.equal(connections, 1);
  const invalid = context.purchaseRoute(async () => { throw new PurchaseError("Invalid purchase", 400); });
  assert.equal((await invalid()).status, 400);
  await assert.rejects(context.readBody({ json: async () => { throw new SyntaxError(); } }), /Invalid JSON/);
});
