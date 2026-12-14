// Optional end-to-end test. Requires a production build and Playwright/Edge.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { readFileSync, mkdirSync } = require("node:fs");
const net = require("node:net");
const path = require("node:path");
const vm = require("node:vm");
const mongoose = require("mongoose");

async function main() {
  if (process.env.RUN_SALE_BROWSER_TEST !== "1") return console.log("Skipped: set RUN_SALE_BROWSER_TEST=1 to run the isolated browser test.");
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
  const { SignJWT } = await import("jose");
  const databaseName = `mshop_ui_${randomUUID().replaceAll("-", "").slice(0, 24)}`;
  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/${databaseName}`;
  const secret = randomUUID();
  const db = new mongoose.Mongoose();
  let server;
  let browser;
  try {
    await db.connect(process.env.MONGODB_URI, { dbName: databaseName, serverSelectionTimeoutMS: 10000 });
    const source = readFileSync(path.join(__dirname, "../models/Product.js"), "utf8").replace(/^import .*\r?\n/gm, "").replace("export default", "globalThis.Product =");
    const context = vm.createContext({ mongoose: db, process: { env: { NODE_ENV: "test" } } });
    vm.runInContext(source, context);
    const Product = context.Product;
    const Customer = db.model("Customer", new db.Schema({ name: String, status: String }));
    const customer = await Customer.create({ name: "Browser test customer", status: "active" });
    const products = await Product.create([
      { sku: "UI-A", name: "Browser product A", price: 50, qty: 5, cid: "test", images: ["test"] },
      { sku: "UI-B", name: "Browser product B", price: 60, qty: 8, cid: "test", images: ["test"] },
    ]);
    const reservation = net.createServer();
    reservation.listen(0, "127.0.0.1"); await once(reservation, "listening");
    const port = reservation.address().port;
    await new Promise((resolve) => reservation.close(resolve));
    const origin = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
      cwd: path.join(__dirname, ".."), windowsHide: true,
      env: { ...process.env, MONGODB_URI: uri.toString(), JWT_SECRET: secret }, stdio: ["ignore", "pipe", "pipe"],
    });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Preview server startup timed out")), 30000);
      server.stdout.on("data", (data) => { if (data.toString().includes("Ready")) { clearTimeout(timer); resolve(); } });
      server.on("error", (error) => { clearTimeout(timer); reject(error); });
      server.on("exit", (code) => { clearTimeout(timer); reject(new Error(`Preview server exited: ${code}`)); });
    });
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const token = await new SignJWT({ userId: "browser-test", role: "admin" }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("15m").sign(new TextEncoder().encode(secret));
    const web = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await web.addCookies([{ name: "auth_token", value: token, domain: "127.0.0.1", path: "/" }]);
    // Verify the running application points to our isolated fixtures before making any write.
    const listed = await (await web.request.get(`${origin}/api/products`)).json();
    assert.deepEqual(listed.data.map((item) => item._id).sort(), products.map((item) => String(item._id)).sort());
    const unauthorized = await browser.newContext();
    assert.equal((await unauthorized.request.get(`${origin}/api/sales`)).status(), 401);
    await unauthorized.close();
    const page = await web.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${origin}/dashboard/sales/add`, { waitUntil: "networkidle" });
    await page.getByLabel("Customer *", { exact: true }).selectOption(String(customer._id));
    await page.getByLabel("Product 1", { exact: true }).selectOption(String(products[0]._id));
    assert.equal(await page.getByLabel("Unit price 1", { exact: true }).inputValue(), "50");
    await page.getByLabel("Unit price 1", { exact: true }).fill("45.25");
    await page.getByLabel("Quantity 1", { exact: true }).fill("99");
    assert.equal(await page.getByLabel("Quantity 1", { exact: true }).evaluate((input) => input.validity.rangeOverflow), true);
    await page.getByLabel("Quantity 1", { exact: true }).fill("2");
    await page.getByRole("button", { name: "+ Add product", exact: true }).click();
    await page.getByLabel("Product 2", { exact: true }).selectOption(String(products[1]._id));
    assert.equal(await page.getByLabel("Unit price 2", { exact: true }).inputValue(), "60");
    await page.getByLabel("Quantity 2", { exact: true }).fill("3");
    await page.getByRole("button", { name: "Save sale & generate invoice" }).click();
    await page.waitForURL(/\/dashboard\/sales\/[a-f\d]{24}$/, { timeout: 30000 });
    await page.getByRole("heading", { name: "Customer Invoice", exact: true }).waitFor();
    await page.getByText("unpaid", { exact: true }).waitFor();
    await page.locator("article").getByText(/45\.25/).waitFor();
    await page.locator("article").getByText(/270\.50/).first().waitFor();
    const id = page.url().split("/").pop();
    let saved = await db.connection.db.collection("sales").findOne({ _id: new db.Types.ObjectId(id) });
    assert.equal(saved.totalMinor, 27050);
    assert.equal(saved.paidMinor, 0);
    assert.equal(saved.items[0].unitPriceMinor, 4525);
    assert.equal((await Product.findById(products[0]._id)).qty, 3);
    assert.equal((await Product.findById(products[1]._id)).qty, 5);
    assert.equal((await Product.findById(products[0]._id)).price, 50);
    console.log("Browser -> API -> MongoDB: automatic/edited prices, unpaid invoice and stock deductions passed.");
    await page.getByLabel("Amount (PKR) *", { exact: true }).fill("70.00");
    await page.getByRole("button", { name: "Record payment", exact: true }).click();
    await page.getByText("partial", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Use full balance", exact: true }).click();
    assert.equal(await page.getByLabel("Amount (PKR) *", { exact: true }).inputValue(), "200.50");
    await page.getByRole("button", { name: "Record payment", exact: true }).click();
    await page.getByText("paid", { exact: true }).waitFor();
    saved = await db.connection.db.collection("sales").findOne({ _id: new db.Types.ObjectId(id) });
    assert.equal(saved.paidMinor, 27050); assert.equal(saved.payments.length, 2);
    assert.equal((await Product.findById(products[0]._id)).qty, 3);
    mkdirSync(".next/sales-review", { recursive: true });
    await page.screenshot({ path: ".next/sales-review/invoice-desktop.png", fullPage: true });
    await page.emulateMedia({ media: "print" });
    assert.equal(await page.locator(".workspace-header").isVisible(), false);
    assert.equal(await page.locator(".sale-invoice").isVisible(), true);
    await page.emulateMedia({ media: "screen" });
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ["/dashboard/sales", "/dashboard/customer-invoices", "/dashboard/sales/add", `/dashboard/sales/${id}`]) {
      await page.goto(origin + route, { waitUntil: "networkidle" });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, route);
    }
    assert.deepEqual(errors, []);
    console.log("Partial/full payments, invoice print layout, mobile pages and browser runtime: passed.");
  } finally {
    if (browser) await browser.close();
    if (server && server.exitCode === null) { server.kill(); await once(server, "exit"); }
    try {
      if (db.connection.readyState === 1) {
        assert.match(databaseName, /^mshop_ui_[a-f0-9]{24}$/); assert.equal(db.connection.name, databaseName);
        await db.connection.dropDatabase();
      }
    } finally { await db.disconnect(); }
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
