# Uzhavar Connect

Uzhavar Connect is a Tamil Nadu farm-to-market application for growers, household buyers, wholesale buyers, logistics partners, and administrators. It connects produce listings and orders to pooled delivery, batch traceability, and transparent rupee splits.

![Uzhavar Connect marketplace with produce listings, prices, and farm shares](docs/screenshots/marketplace.webp)

## What you can do

| Workspace | Main workflows |
| --- | --- |
| Farmer | Submit Patta/Chitta details for review, publish harvests from a form or Tamil voice transcript, grade produce photos, manage inventory, inspect city demand, and track earnings. |
| Home Buyer | Browse produce, compare prices with the fair-price simulator, check out, join neighborhood group buys, and schedule weekly baskets. |
| Bulk Buyer | Place wholesale bids, claim surplus lots, and message growers in private lot inquiries. |
| Logistics | Review pooled runs, verify pickup and delivery by batch code, and release eligible escrow. |
| Admin | Review farmer KYC, resolve disputes with full release, partial refund, or full refund, and audit settlements. |

English and Tamil views share the same workflows. Orders include a delivery timeline, a QR-linked Origin Pass, and a printable receipt. Motion follows the browser’s reduced-motion preference.

## Screenshots

All screenshots use the project's seeded demo data.

<details>
<summary>Sign-in and account registration</summary>

| Sign-in | Create account |
| --- | --- |
| ![Sign-in screen](docs/screenshots/sign-in.webp) | ![Registration with workspace selection](docs/screenshots/register.webp) |

</details>

<details>
<summary>Farmer workspace</summary>

| Farm overview | Tamil voice-to-listing |
| --- | --- |
| ![Farmer dashboard and earnings](docs/screenshots/farm-overview.webp) | ![Recognized Tamil crop, quantity, and price](docs/screenshots/voice-listing.webp) |

| Photo grading | City demand |
| --- | --- |
| ![Produce photo grading in the publish listing form](docs/screenshots/photo-grading.webp) | ![City demand matrix with a crop-listing shortcut](docs/screenshots/demand.webp) |

</details>

<details>
<summary>Marketplace, group buys, and weekly baskets</summary>

| Fair-price simulator | Neighborhood pools |
| --- | --- |
| ![Direct and traditional sale price comparison](docs/screenshots/price-simulator.webp) | ![Group-buy pools and fill progress](docs/screenshots/group-buy.webp) |

| Checkout | Join a pool |
| --- | --- |
| ![Basket quantities, delivery address, and escrow checkout](docs/screenshots/checkout.webp) | ![Pool contribution and delivery details](docs/screenshots/join-pool.webp) |

| Weekly basket plans | Basket preferences |
| --- | --- |
| ![Weekly basket tiers, contents, and farmer share](docs/screenshots/subscriptions.webp) | ![Basket delivery day and crop exclusions](docs/screenshots/basket-preferences.webp) |

</details>

<details>
<summary>Wholesale bids and lot inquiries</summary>

| B2B market | Private lot inquiry |
| --- | --- |
| ![Wholesale bidding and surplus lots](docs/screenshots/bulk-market.webp) | ![Buyer and grower lot inquiry](docs/screenshots/lot-inquiry.webp) |

![Wholesale bid form with rate and delivery address](docs/screenshots/place-bid.webp)

</details>

<details>
<summary>Orders, QR traceability, dispatch, and wallet settlement</summary>

| Order tracker | Origin Pass and QR |
| --- | --- |
| ![Orders with route checkpoints and escrow status](docs/screenshots/orders.webp) | ![Produce Origin Pass and QR-linked traceability drawer](docs/screenshots/origin-pass.webp) |

| Batch trace | Printable receipt |
| --- | --- |
| ![Batch trace with a farm origin and crop details](docs/screenshots/batch-trace.webp) | ![Receipt with buyer, grower, escrow reference, and rupee split](docs/screenshots/receipt.webp) |

| Dispatch workspace | Settlement |
| --- | --- |
| ![Logistics runs, manifests, and pickup controls](docs/screenshots/logistics.webp) | ![Delivery settlement and farmer payout](docs/screenshots/settlement.webp) |

![Batch QR pickup verification](docs/screenshots/qr-pickup.webp)

</details>

<details>
<summary>Admin, disputes, and bilingual alerts</summary>

| KYC queue | Disputes desk |
| --- | --- |
| ![Admin desk with farmer verification applications](docs/screenshots/admin-kyc.webp) | ![Admin desk with order evidence and frozen escrow](docs/screenshots/admin-disputes.webp) |

| Partial resolution | Supply chain audit |
| --- | --- |
| ![Dispute resolution form with payout and refund](docs/screenshots/dispute-resolution.webp) | ![Settlement audit and farmer payout ratio](docs/screenshots/admin-audit.webp) |

| Report an order issue | Bilingual notifications |
| --- | --- |
| ![Buyer dispute form with reason and evidence upload](docs/screenshots/report-issue.webp) | ![Notifications drawer with simulated SMS and WhatsApp entries](docs/screenshots/notifications.webp) |

</details>

<details>
<summary>Mobile views</summary>

| Marketplace and simulator | Batch trace |
| --- | --- |
| ![Mobile marketplace and fair-price simulator](docs/screenshots/mobile-market.webp) | ![Mobile Origin Pass and traceability](docs/screenshots/mobile-trace.webp) |

</details>

## Run locally

Node.js 22 or later and npm are required. The demo uses a local SQLite database.

```bash
git clone https://github.com/iamTharun143/Uzhavar-Connect.git
cd Uzhavar-Connect
npm ci
npx prisma generate
npx prisma db push
npm run seed
npm run dev -- --hostname 127.0.0.1
```

Open [localhost:3000/login](http://localhost:3000/login), expand **Demo accounts**, select a role, and sign in. All seeded accounts use `HarvestDemo26`.

| Demo role | Email | Workspace |
| --- | --- | --- |
| Farmer | `farmer@uzhavar.demo` | `/farmer` |
| Home Buyer | `buyer@uzhavar.demo` | `/market` |
| Bulk Buyer | `bulk@uzhavar.demo` | `/b2b` |
| Logistics | `driver@uzhavar.demo` | `/logistics` |
| Admin | `admin@uzhavar.demo` | `/admin` |

Sign in as `grower-review@uzhavar.demo` to see a pending farmer KYC application. For an existing local database, back it up before synchronizing the schema and run `npm run migrate:kyc` to carry forward previously verified growers.

## Project structure

- `src/app/` contains the Next.js App Router pages and role-scoped API routes.
- `src/components/` contains the workspaces, shared UI, and Framer Motion primitives.
- `src/server/` contains authentication, order and escrow transactions, subscription dispatch, notifications, and traceability.
- `prisma/` contains the schema and demo seed data. `scripts/` contains maintenance and verification commands.

The app uses Next.js, TypeScript, React, Tailwind CSS, React Query, Prisma, SQLite, and Framer Motion.

## Verification

| Command | Coverage |
| --- | --- |
| `npm run typecheck` and `npm run build` | TypeScript and production build |
| `npm run verify` | Authentication, listings, checkout, bidding, and escrow settlement |
| `npm run verify:phase2` | KYC, photo grading, demand, subscriptions, disputes, traceability, messaging, and notifications |
| `npm run verify:ui` and `npm run verify:phase2-ui` | Desktop and mobile workflows, QR codes, and printable receipts |
| `npm run verify:phase3` | Cross-role motion, price simulator timing, test audio, and reduced-motion behavior |

Run state-changing verification against a fresh seeded test database. Set `UZHAVAR_DATABASE_URL` to the same SQLite `file:` URL for the server and verification script, and set `UZHAVAR_BASE_URL` when using another port. For browser checks, run `npx playwright install chromium` or set `UZHAVAR_BROWSER_PATH` to an installed Chromium or Edge executable. Set `UZHAVAR_SCREENSHOT_DIR` to capture the tested screens.

## Runtime configuration

- **Demo services** simulate UPI, SMS, and WhatsApp and record their outcomes in SQLite. Photo grading uses an image heuristic. Browser speech and camera scanning fall back to sample transcripts and manual batch-code entry.
- **Market rates** start with illustrative mandi benchmarks. Set `MANDI_FEED_URL` and optionally `MANDI_FEED_TOKEN`, then run `npm run sync:mandi`. The HTTPS feed accepts records with `cropName`, `tamilName`, `district`, `wholesaleRatePerKg`, `cityRetailRatePerKg`, `source`, and ISO `observedAt`.
- **Recurring dispatch** runs at 08:00 IST on the selected delivery day when `npm run dispatch:baskets` is called by a scheduler. Demo mode also offers immediate dispatch.
- **Production startup** uses HTTPS and a random `SESSION_SECRET` of at least 32 characters. For a local smoke test with `npm start`, set `UZHAVAR_LOCAL_DEMO=1` and bind to loopback. Set `NEXT_PUBLIC_TRACE_ORIGIN` at build time if QR links should point to a device-accessible origin.

## License

[MIT License](LICENSE)
