# Selpak

The Selpak online store for everyday home products (B2C). The store owner adds categories, products, photos,
prices and stock from an admin panel, and shoppers see the change straight away. No developer is needed
to list a product.

Built with Next.js 16 (App Router, TypeScript), Tailwind CSS 4, shadcn/ui, Supabase (Postgres, Auth,
Storage) and Playwright. Designed to be hosted on Vercel.

## What works today

**Shoppers**

- Home page with categories and product shelves chosen by the admin
- All products, category pages with subcategories, filters (category, brand, price, in stock) and sorting
  (including Top rated). The list has no page numbers: a "Show more products" button adds the next
  products under the ones already shown, and coming back from a product returns to the same place
- Search box that suggests categories and products while typing
- "All categories" menu on computers; an All categories page and a five-button bar (Home, Categories,
  Wishlist, Cart, Account) on phones
- Product page with photos (zoom on a computer, full-screen viewer with swipe), MRP, selling price,
  discount and stock, key points, "How to use", a details table, a Share button and links to the
  shipping and returns policies
- PIN code check on the product page ("Delivery to 400001 in 3 to 7 days") and the delivery time for
  each saved address at checkout; an order to a PIN code the store does not reach cannot be placed
- Ratings and reviews: only a customer whose order with the product was delivered can rate it (one
  review per product, which they can change or remove). The average shows on the product card and page
- Recently viewed products (kept only in the shopper's browser)
- Products in several pack sizes show as one card ("+2 more sizes"); the product page has size buttons
- Coupon codes at checkout, and the full bill (MRP, discount, coupon, delivery, total) on every order
- The same checkout can never place an order twice, even if the button is pressed again
- Optional announcement line at the top of every page, set in Store settings
- Cart (kept in the browser for guests, in the account after sign-in) and wishlist
- Register, sign in, profile and delivery addresses; Show/Hide on password boxes
- Forgot password: a code by email, typed on the same page with the new password (needs your own SMTP
  sender in Supabase, and the "Reset Password" email template must contain `{{ .Token }}`); changing
  the password asks for the current one
- Wrong-try limits: five wrong passwords or codes, then a wait of 15 minutes, then 1 hour, then
  7 hours, with a countdown. Used on sign-in (store and admin), the reset code, reset emails, and
  wherever the current password is asked again. See "Wrong-try limits" below
- Notifications: when the store confirms, packs, ships, delivers or cancels an order, the customer
  sees it under Account → Notifications (no email or SMS yet)
- Checkout with cash on delivery or online payment in **test mode**
- Order page with progress, history, courier details and cancel-before-packing
- Contact page with a message form, and policy pages (shipping, returns, privacy, terms)

**Store owner (admin panel on its own address, see [Admin address](#admin-address))**

- Separate admin sign-in page; customer accounts are turned away
- Works on phones and tablets: a Menu button instead of the sidebar, and tables become cards
- Dashboard: orders to handle, sales, low stock
- Products: add, edit, hide, MRP and selling price, stock, offer label, key points, details
  ("Label: Value" lines) and how to use
- Photos: up to 6 per product, several picked at once. Each photo is prepared in the browser before it
  is saved: turned upright, cropped to the product, fitted inside 1200 x 1200 and made light. A picked
  photo can be up to 15 MB; a saved photo is never above 1 MB. Any photo can be made the main one
- Reviews: every review with the customer's name, Hide from store / Show on store, and Delete
- Delivery areas (admins only): deliver everywhere or only to listed PIN codes, the usual delivery
  time, and rules for one PIN code or for all PIN codes that start with the same digits
- Products list: search, category, status (on sale, hidden, running low, out of stock) and sort, 25 per
  page; tick many to put on sale, hide, set stock, move to a category or delete in one go
- Inventory: what is sold out or running low, and a quick "stock arrived" box per product.
  The running-low number is set in Store settings
- Deleting a product or category: staff can only send a request with a reason (the item is hidden
  meanwhile) and an admin approves or rejects it under **Deletion requests**. An admin's own delete
  moves the item to the **Recycle Bin**, where it can be restored; removing it for good needs the
  admin's password again
- Activity log: who changed what and when (admins only)
- Categories and subcategories (one level: a category can be placed under a main category), home page shelves
- Product sizes: a product can be marked "Another size of" a main product
- Coupons (admins only): percentage or fixed amount, minimum order, cap, dates, usage limits
- Orders: status changes, notes, courier and tracking link
- Deleted orders: a cancelled order that is deleted goes to a bin, can be put back, and is only
  removed for good after the admin types their password
- Google sign-in button, shown automatically once Google is enabled in Supabase
- Customers, and who is staff or admin
- Messages sent from the Contact page
- Store settings: name, seller, home page text, delivery charge, payment options

The policy pages are a **draft**: the return window and the full terms still have to come from the
seller (`src/lib/policies.ts`). The shipping policy takes its delivery area and time from
**Admin → Delivery areas**.

**Not connected yet (room is left for them):** a real payment gateway, a shipping API, SMS or email
notifications, coupons.

## Run it on your computer

You need Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev                  # http://localhost:3000
```

`.env.local` holds the Supabase project URL and the **publishable** key. Both are safe in the browser;
the database decides what each visitor may read or change. Never put a secret key in a variable that
starts with `NEXT_PUBLIC_`.

## Database

The SQL lives in `supabase/migrations/`. Apply the files in order to a new Supabase project.
The newest file, `0016`, adds product text, reviews and delivery areas; it has to be applied before
the code that reads those columns is deployed.
Every table has Row Level Security. Orders are created by database functions, so prices, delivery
charge and stock are always worked out on the server and cannot be changed from the browser.

To make someone an admin, add a row for them in `user_roles` (role `admin` or `staff`) from the
Supabase SQL editor. After the first admin exists, roles can be changed from **Admin → Customers**.

For customers to register with any email address, either switch off **Confirm email** in Supabase
(Authentication → Sign In / Providers → Email) or connect your own SMTP sender. Supabase's built-in
sender only delivers to members of the Supabase project.

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Wrong-try limits

After five wrong tries the form makes the person wait: 15 minutes the first time, 1 hour the second,
7 hours after that. A right answer, or a day without wrong tries, starts the count again. The count
is kept in the database (`supabase/migrations/0015_attempt_limits.sql`), so closing the page or
changing browser does not reset it. The code is in `src/lib/attempt-limits.ts`.

| What is counted | Counted for |
|---|---|
| Wrong password at sign-in (store and admin) | the email, from the network the tries come from |
| Wrong code on the forgot-password page | the email, from that network |
| Reset emails asked for | the email, from that network |
| Wrong "current password" while signed in | the account |

Signed-out counts include the network address on purpose: a stranger who types wrong codes for
somebody's email makes only themselves wait, not the owner of that email.

These limits guard the store's own forms. Somebody who talks to the sign-in server directly, without
the site, is held back by Supabase's own limits instead, so keep those tight in the Supabase
dashboard (Authentication): a short email code lifetime, and the rate limits for sign-ins and code
checks. A hard per-account lock inside the sign-in server needs Supabase's password hook, which is
only on the Team plan.

If the database functions are missing or cannot be reached, the forms work as they did without the
limits: counting must never be the reason somebody cannot sign in.

## Admin address

The admin panel can live on its own address, so the store never shows that it exists:

| Setting (Vercel → Environment Variables) | What it does |
| --- | --- |
| `ADMIN_HOST` | Host of the admin address, e.g. `office-xxxx.vercel.app` (no `https://`). Add the same name under Project → Domains. On this address only the admin panel opens; `/` goes to the dashboard. On every other address, `/admin` answers "page not found". |
| `NEXT_PUBLIC_SITE_URL` | The store's own address, e.g. `https://my-store.in`. Needed once a second domain is added, so links, the sitemap and "View store" keep pointing at the store. |

Without `ADMIN_HOST` (for example while developing), the admin panel stays at `/admin` on the same address.
Keep the admin address private; it is not written anywhere in the store, `robots.txt` or the sitemap,
and the admin pages tell search engines not to list them.

## Checks

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm run build       # production build
npm run test:e2e    # 22 browser tests against a production build
```

The browser tests sign in with two test accounts. Put their logins in `.test-accounts.local`
(this file is git-ignored):

```
customer=<test customer email>
password=<password>
admin=<test admin email>
admin_password=<password>
```

Tests use Microsoft Edge by default. Set `PW_CHANNEL=chrome` to use Chrome.

Locally the tests run the admin panel on `http://admin.localhost:<port>` (browsers send `*.localhost`
to your own computer), so the separate admin address is tested too. Against the live site set both
`E2E_BASE_URL` (the store) and `E2E_ADMIN_URL` (the admin address).

### Unit tests and coverage

```bash
npm run test:unit       # fast tests for plain logic (prices, slugs, form validation, category helpers)
npm run test:coverage   # the same, plus a coverage table; open coverage/index.html for the full report
```

Unit tests sit next to the code they test (`src/lib/*.test.ts`) and never touch the database.
Coverage is measured for `src/lib` only: pages, components and server actions are covered by the
browser tests, which a unit-test coverage tool cannot see.

### Code quality reports

These checks run on your computer only; no code is sent to any service. They report and never
block `npm run check` or a deploy.

```bash
npm run quality:lint         # SonarQube's JavaScript/TypeScript rules and security rules, through ESLint
npm run quality:unused       # exports and files that nothing uses
npm run quality:duplicates   # copy-pasted code
npm run quality:audit        # known vulnerabilities in installed packages
npm run quality              # all four
```

To scan for passwords or keys committed by mistake, use [gitleaks](https://github.com/gitleaks/gitleaks)
(a separate program, not an npm package): `gitleaks git . --redact`.

Read `quality:lint` results with judgement. Most findings are style suggestions, and some are wrong
for this code: for example it asks to rewrite `!(mrp > 0)` as `mrp <= 0`, which would break the
"not a number" case that a unit test protects.

## Folders

```
src/app/(shop)/      storefront pages
src/app/admin/       admin panel
src/components/      shop, account, admin and shared UI components
src/lib/             Supabase clients, catalogue reads, server actions, validation
supabase/migrations/ database schema, policies and functions
e2e/                 Playwright tests
docs/                architecture and roadmap
```
