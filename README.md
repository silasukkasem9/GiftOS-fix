# GiftOS — Gift Shop POS System

A complete, premium Point-of-Sale and business management system for gift shops and gift-wrapping businesses.

## Features

| Section | Description |
|---|---|
| Dashboard | Live metrics: revenue, sales, transactions, low stock, wrapping jobs |
| POS | Full checkout with product search, cart, discounts, payment methods |
| Products | Add/edit products with SKU, barcode, pricing, categories, stock tracking |
| Categories | Organize products into categories |
| Inventory | Track stock levels, record adjustments, low-stock alerts |
| Gift Wrapping | Configure wrapping packages and service pricing |
| Orders | View and manage order status and payment |
| Customers | Register customers, manage profiles, track loyalty points |
| Membership | Create loyalty tiers with discounts and point rules |
| Employees | Staff accounts with role-based access |
| Suppliers | Vendor contact management |
| Finance | Record and track business expenses by category |
| Devices | Configure printers, scanners, cash drawers |
| Settings | Store name, currency, timezone, tax, receipt preferences |

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Database**: SQLite via better-sqlite3
- **Authentication**: JWT via jose + bcryptjs
- **Styling**: Tailwind CSS v4 + custom CSS variables
- **Icons**: Lucide React
- **Tests**: Jest + ts-jest

## Installation

### Prerequisites

- Node.js 18+ (tested on v24)
- npm 9+

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev
```

The app opens at [http://localhost:3000](http://localhost:3000).

On first visit, click **"First time? Set up your store →"** to create the owner account. No demo data is inserted — the owner configures everything manually.

### Production

```bash
npm run build
npm start
```

## Database

The SQLite database is created automatically at `data/giftos.db` on first run.

**Seed data includes only:**
- 4 system roles: Owner, Manager, Cashier, Stock Clerk
- Default store settings (store name, currency, timezone)

**No business data is pre-inserted.** The owner adds all products, categories, customers, etc. through the application.

## Environment Variables

Create a `.env.local` file (optional — the app runs with defaults):

```env
AUTH_SECRET=your-secret-key-at-least-32-characters
```

If `AUTH_SECRET` is not set, a default is used. **Change this in production.**

## Running Tests

```bash
npm test
```

14 unit tests covering:
- Empty database on fresh install
- Role and settings seeding
- Product and inventory CRUD
- Order total calculation
- SKU uniqueness enforcement

## Directory Structure

```
src/
  app/
    (dashboard)/      # Protected dashboard pages
      dashboard/      # Overview
      pos/            # Checkout
      products/       # Product management
      categories/     # Category management
      inventory/      # Stock management
      wrapping/       # Gift wrapping packages
      orders/         # Order history
      customers/      # Customer registry
      membership/     # Loyalty tiers
      employees/      # Staff accounts
      suppliers/      # Vendor contacts
      finance/        # Expense tracking
      reports/        # Analytics (Phase 2)
      devices/        # Peripheral config
      settings/       # Store settings
    api/              # REST API routes
    login/            # Authentication
  lib/
    db/               # SQLite schema + helpers
    auth.ts           # JWT authentication
    utils.ts          # Shared utilities
  components/
    layout/           # Sidebar, Header
    ui/               # Modal, Toast, EmptyState
  types/              # TypeScript interfaces
data/
  giftos.db           # SQLite database (auto-created)
```

## Security Notes

- Passwords are hashed with bcrypt (12 rounds)
- Sessions are JWT tokens stored in an `httpOnly` cookie
- All API routes check the session before returning data
- Server-side input validation on all mutations
- Soft deletion for records with transaction history
- Role-based authorization (owner, manager, cashier, stock_clerk)

## Extending

- **Add a new module**: create `src/app/(dashboard)/modulename/page.tsx` + `src/app/api/modulename/route.ts`
- **Add a DB table**: add `CREATE TABLE IF NOT EXISTS` to `schema.sql`, add seed data to `seed.sql`
- **Add a role**: insert a row into the `roles` table in `seed.sql`
"# Giftos" 
