<div align="center">

# 🌾 Uzhavar Connect

**A bilingual farm-to-market platform for Tamil Nadu that connects growers with household and wholesale buyers through direct sales, pooled delivery, and QR batch traceability.**

**[Open Uzhavar Connect on Vercel](https://uzhavar-connect-aurex-e926.vercel.app/)**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=next.js)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Prisma 6](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)

<p align="center">
  <a href="#-interface-preview">Preview</a> •
  <a href="#-key-features">Features</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-tech-stack">Tech Stack</a> •
  <a href="#-roles--permissions">Roles</a> •
  <a href="#-getting-started">Getting Started</a> •
  <a href="#-project-structure">Structure</a> •
  <a href="#-license">License</a>
</p>

---

![Uzhavar Connect marketplace with produce listings, prices, and farm shares](docs/screenshots/marketplace.webp)

</div>

## 📸 Interface Preview

<div align="center">

| Authentication | Farmer Dashboard |
| :---: | :---: |
| <img src="docs/screenshots/sign-in.webp" width="420" alt="Sign-in screen" /> | <img src="docs/screenshots/farm-overview.webp" width="420" alt="Farmer dashboard and earnings" /> |

| Order Tracking | Logistics Dispatch |
| :---: | :---: |
| <img src="docs/screenshots/orders.webp" width="420" alt="Orders with route checkpoints and escrow status" /> | <img src="docs/screenshots/logistics.webp" width="420" alt="Logistics runs, manifests, and pickup controls" /> |

<p align="center">
  <img src="docs/screenshots/mobile-market.webp" width="240" alt="Mobile marketplace and fair-price simulator" />
  <img src="docs/screenshots/mobile-trace.webp" width="240" alt="Mobile Origin Pass and traceability" />
  <br />
  <em>Marketplace and QR batch trace on mobile</em>
</p>

</div>

All 31 screenshots use seeded demo data. Expand a workflow for the full gallery.

<details>
<summary>Account registration</summary>

| Create an account |
| :---: |
| <img src="docs/screenshots/register.webp" width="420" alt="Registration with workspace selection" /> |

</details>

<details>
<summary>Farmer workspace</summary>

| Tamil voice-to-listing | Photo grading |
| :---: | :---: |
| <img src="docs/screenshots/voice-listing.webp" width="420" alt="Recognized Tamil crop, quantity, and price" /> | <img src="docs/screenshots/photo-grading.webp" width="420" alt="Produce photo grading in the publish listing form" /> |

| City demand |
| :---: |
| <img src="docs/screenshots/demand.webp" width="420" alt="City demand matrix with a crop-listing shortcut" /> |

</details>

<details>
<summary>Marketplace, group buys, and weekly baskets</summary>

| Fair-price simulator | Neighborhood pools |
| :---: | :---: |
| <img src="docs/screenshots/price-simulator.webp" width="420" alt="Direct and traditional sale price comparison" /> | <img src="docs/screenshots/group-buy.webp" width="420" alt="Group-buy pools and fill progress" /> |

| Checkout | Join a pool |
| :---: | :---: |
| <img src="docs/screenshots/checkout.webp" width="420" alt="Basket quantities, delivery address, and escrow checkout" /> | <img src="docs/screenshots/join-pool.webp" width="420" alt="Pool contribution and delivery details" /> |

| Weekly basket plans | Basket preferences |
| :---: | :---: |
| <img src="docs/screenshots/subscriptions.webp" width="420" alt="Weekly basket tiers, contents, and farmer share" /> | <img src="docs/screenshots/basket-preferences.webp" width="420" alt="Basket delivery day and crop exclusions" /> |

</details>

<details>
<summary>Wholesale bids and lot inquiries</summary>

| Bulk marketplace | Private lot inquiry |
| :---: | :---: |
| <img src="docs/screenshots/bulk-market.webp" width="420" alt="Wholesale bidding and surplus lots" /> | <img src="docs/screenshots/lot-inquiry.webp" width="420" alt="Buyer and grower lot inquiry" /> |

| Place a bid |
| :---: |
| <img src="docs/screenshots/place-bid.webp" width="420" alt="Wholesale bid form with rate and delivery address" /> |

</details>

<details>
<summary>Traceability, dispatch, and settlement</summary>

| Origin Pass and QR | Batch trace |
| :---: | :---: |
| <img src="docs/screenshots/origin-pass.webp" width="420" alt="Produce Origin Pass and QR-linked traceability drawer" /> | <img src="docs/screenshots/batch-trace.webp" width="420" alt="Batch trace with a farm origin and crop details" /> |

| Printable receipt | Batch pickup verification |
| :---: | :---: |
| <img src="docs/screenshots/receipt.webp" width="420" alt="Receipt with buyer, grower, escrow reference, and rupee split" /> | <img src="docs/screenshots/qr-pickup.webp" width="420" alt="Batch QR pickup verification" /> |

| Delivery settlement |
| :---: |
| <img src="docs/screenshots/settlement.webp" width="420" alt="Delivery settlement and farmer payout" /> |

</details>

<details>
<summary>Admin, disputes, and bilingual alerts</summary>

| KYC queue | Disputes desk |
| :---: | :---: |
| <img src="docs/screenshots/admin-kyc.webp" width="420" alt="Admin desk with farmer verification applications" /> | <img src="docs/screenshots/admin-disputes.webp" width="420" alt="Admin desk with order evidence and frozen escrow" /> |

| Partial resolution | Supply chain audit |
| :---: | :---: |
| <img src="docs/screenshots/dispute-resolution.webp" width="420" alt="Dispute resolution form with payout and refund" /> | <img src="docs/screenshots/admin-audit.webp" width="420" alt="Settlement audit and farmer payout ratio" /> |

| Report an order issue | Bilingual notifications |
| :---: | :---: |
| <img src="docs/screenshots/report-issue.webp" width="420" alt="Buyer dispute form with reason and evidence upload" /> | <img src="docs/screenshots/notifications.webp" width="420" alt="Notifications drawer with simulated SMS and WhatsApp entries" /> |

</details>

---

## ✨ Key Features

- 🌱 **Direct produce listings** let farmers publish harvests from a form or a Tamil voice transcript, grade produce photos, and track inventory, demand, and earnings.
- 🧺 **Household shopping** includes a fair-price simulator, neighborhood group buys, and recurring weekly baskets.
- 🤝 **Wholesale trading** supports bids, surplus lots, and private conversations between buyers and growers.
- 🚚 **Pooled dispatch and QR traceability** give logistics partners a shared run manifest and let buyers trace a batch back to its origin.
- 💸 **Escrow and dispute resolution** show the rupee split on orders and receipts. Admins can resolve disputed funds with a release, partial refund, or full refund.
- 🌐 **English and Tamil workspaces** support the same workflows. Motion respects the browser’s reduced-motion preference.

---

## 🏛 Architecture

1. **Web workspaces** use the Next.js App Router for marketplace, farmer, wholesale, logistics, and admin pages.
2. **API and sessions** use Next.js route handlers and signed cookies to authenticate requests and enforce access by role.
3. **Marketplace services** coordinate listings, pricing, checkout, escrow, dispatch, and QR traceability. Prisma stores application data in SQLite.
4. **Scheduled tasks** import mandi rates and dispatch recurring baskets when invoked by an external scheduler.

---

## 💻 Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Web application | Next.js 15, React 19, TypeScript | App Router pages, API routes, and typed application code |
| Interface | Tailwind CSS 4, Framer Motion, Recharts | Responsive layouts, motion, and demand charts |
| Client data | TanStack Query 5 | Fetching and refreshing workspace data |
| Persistence | Prisma 6, SQLite | Data storage for listings, orders, escrow, and batch events |
| Authentication | jose, bcryptjs | Signed sessions and password hashing |
| Verification | Playwright, TypeScript | Browser workflows, API checks, and type checking |

---

## 🛡 Roles & Permissions

| Workspace | Main workflows |
| --- | --- |
| Farmer | Submit Patta/Chitta details for review, publish harvests from a form or Tamil voice transcript, grade produce photos, manage inventory, inspect city demand, and track earnings. |
| Home Buyer | Browse produce, compare prices with the fair-price simulator, check out, join neighborhood group buys, and schedule weekly baskets. |
| Bulk Buyer | Place wholesale bids, claim surplus lots, and message growers in private lot inquiries. |
| Logistics | Review pooled runs, verify pickup and delivery by batch code, and release eligible escrow. |
| Admin | Review farmer KYC, resolve disputes with full release, partial refund, or full refund, and audit settlements. |

---

## 🏁 Getting Started

### Prerequisites

- Node.js 22 or later
- npm and Git

### 1. Clone and install

```bash
git clone https://github.com/iamTharun143/Uzhavar-Connect.git
cd Uzhavar-Connect
npm ci
```

### 2. Prepare the local SQLite database

```bash
npx prisma generate
npx prisma db push
npm run seed
```

### 3. Start the development server

```bash
npm run dev -- --hostname 127.0.0.1
```

Open [localhost:3000/login](http://localhost:3000/login) and click **Sign in** to use the prefilled demo buyer. Expand **Demo accounts** to try another local role. All seeded accounts use `HarvestDemo26`.

| Demo role | Email | Workspace |
| --- | --- | --- |
| Farmer | `farmer@uzhavar.demo` | `/farmer` |
| Home Buyer | `buyer@uzhavar.demo` | `/market` |
| Bulk Buyer | `bulk@uzhavar.demo` | `/b2b` |
| Logistics | `driver@uzhavar.demo` | `/logistics` |
| Admin | `admin@uzhavar.demo` | `/admin` |

Sign in as `grower-review@uzhavar.demo` to see a pending farmer KYC application. For an existing local database, back it up before synchronizing the schema and run `npm run migrate:kyc` to carry forward previously verified growers.

### 4. Run the verification suite

| Command | Coverage |
| --- | --- |
| `npm run typecheck` and `npm run build` | TypeScript and production build |
| `npm run verify` | Authentication, listings, checkout, bidding, and escrow settlement |
| `npm run verify:phase2` | KYC, photo grading, demand, subscriptions, disputes, traceability, messaging, and notifications |
| `npm run verify:ui` and `npm run verify:phase2-ui` | Desktop and mobile workflows, QR codes, and printable receipts |
| `npm run verify:phase3` | Cross-role motion, price simulator timing, test audio, and reduced-motion behavior |

Run state-changing verification against a fresh seeded test database. Set `UZHAVAR_DATABASE_URL` to the same SQLite `file:` URL for the server and verification script, and set `UZHAVAR_BASE_URL` when using another port. For browser checks, run `npx playwright install chromium` or set `UZHAVAR_BROWSER_PATH` to an installed Chromium or Edge executable. Set `UZHAVAR_SCREENSHOT_DIR` to capture the tested screens.

---

## 📂 Project Structure

```text
Uzhavar-Connect/
├── src/
│   ├── app/                 # App Router pages and role-scoped API routes
│   ├── components/          # Feature workspaces, shared UI, and motion
│   ├── lib/                 # Shared types, utilities, and session helpers
│   └── server/              # Marketplace, payouts, dispatch, and traceability
├── prisma/                  # SQLite schema and demo data
├── scripts/                 # Verification, market sync, and basket dispatch
├── docs/
│   └── screenshots/        # Desktop and mobile demo captures
├── LICENSE                  # MIT license
└── README.md                # Project documentation
```

---

## ⚙️ Runtime Configuration

### Vercel deployment

Connect a dedicated Turso database to the Vercel project and set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and a random `SESSION_SECRET` of at least 32 characters in the production environment.
Initialize a new Turso database with the SQL from the command below. Apply the SQL once before deploying.

```bash
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script
```

For a public showcase, run `npm run seed` against the dedicated Turso database to load sample listings. The live sign-in form prefills the demo buyer credentials. Each demo sign-in opens a separate buyer workspace. Visitors can also register their own accounts, and the other seeded roles are available in local development.

### Local and optional services

- **Demo services** simulate UPI, SMS, and WhatsApp and record their outcomes in SQLite. Photo grading uses an image heuristic. Browser speech and camera scanning fall back to sample transcripts and manual batch-code entry.
- **Market rates** start with illustrative mandi benchmarks. Set `MANDI_FEED_URL` and optionally `MANDI_FEED_TOKEN`, then run `npm run sync:mandi`. The HTTPS feed accepts records with `cropName`, `tamilName`, `district`, `wholesaleRatePerKg`, `cityRetailRatePerKg`, `source`, and ISO `observedAt`.
- **Recurring dispatch** runs at 08:00 IST on the selected delivery day when `npm run dispatch:baskets` is called by a scheduler. Demo mode also offers immediate dispatch.
- **Production startup** uses HTTPS and a random `SESSION_SECRET` of at least 32 characters. For a local smoke test with `npm start`, set `UZHAVAR_LOCAL_DEMO=1` and bind to loopback. Set `NEXT_PUBLIC_TRACE_ORIGIN` at build time if QR links should point to a device-accessible origin.

---

## 👤 Author

- **Tharun** [@iamTharun143](https://github.com/iamTharun143)

---

## 📄 License

Uzhavar Connect is licensed under the **MIT License**. See [LICENSE](LICENSE) for details.
