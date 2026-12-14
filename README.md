This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Purchases and supplier bills

Admins can open **Purchases → New purchase**, select an active supplier, enter the purchase date, and add products with whole-unit quantities and unit costs in PKR. Saving creates a numbered bill and increments each product's **Available Qty**. Selling prices are unchanged. Posted purchases are read-only.

**Supplier Bills** shows totals, payments and balances, with supplier/reference search and payment-status filters. Open a bill to print/save it as PDF or record a partial/full payment made to the supplier. Recording a payment does not transfer money. Each payment retains its date, method, reference and notes.

Purchase lines retain product names, SKUs and costs; bills retain supplier contact details even if those records change later. Amounts are stored as integer paisa. Purchase creation and stock changes use a MongoDB transaction, so the database must be MongoDB Atlas or a replica set. Bills and payments reject duplicate retries and payments exceeding the remaining balance.

Run purchase unit tests:

```bash
node --test tests/purchases.test.mjs
```

For real transaction/concurrency tests, use a MongoDB account permitted to create and drop a temporary test database. The test creates a randomly named `mshop_pt_*` database and removes that exact database afterward; it does not write to the application's database.

```powershell
$env:RUN_PURCHASE_DB_TEST = "1"
node --env-file=.env --test tests/purchases.integration.test.mjs
Remove-Item Env:RUN_PURCHASE_DB_TEST
```

## Sales and customer invoices

Use **Sales → New sale** to select an active customer, sale date and in-stock products. Each product's catalog price fills automatically and can be edited for that invoice without changing the catalog. Quantities must be whole units, and invoice totals must be positive. All amounts are PKR.

Saving atomically reduces **Available Qty** and creates an unpaid, numbered customer invoice. Posted sales are read-only. Customer and product details are retained on the invoice even if the original records change. Concurrent sales cannot oversell stock; retrying a saved submission does not deduct stock again.

Open **Customer invoices → View / Receive** to print an invoice or record partial/full payments received from the customer. Each receipt retains its date, method, reference and notes. Payments cannot exceed the remaining balance and do not initiate a bank transfer.

```bash
node --test tests/sales.test.mjs tests/sale-api.test.mjs
```

The optional MongoDB integration test creates and cleans up a separate `mshop_st_*` database, never the application database:

```powershell
$env:RUN_SALE_DB_TEST = "1"
node --env-file=.env --test tests/sales.integration.test.mjs
Remove-Item Env:RUN_SALE_DB_TEST
```

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
