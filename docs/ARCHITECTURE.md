# Household Store: architecture aur roadmap

Sir ki maang: ghar ke saaman ka online store (B2C), kai category, **client khud product daale** (fully dynamic),
payment gateway aur shipping API baad me.

## 1. Kis cheez se bana hai

| Hissa | Tool | Kyun |
|---|---|---|
| Website | Next.js (App Router) + TypeScript | Tez page, SEO, server par data |
| Design | Tailwind CSS + shadcn/ui | Ek jaisa, saaf design; mobile se desktop tak |
| Database, login, photo | Supabase (Postgres, Auth, Storage) | Client ka data ek jagah, sabko turant dikhe |
| Hosting | Vercel | Next.js ke liye seedha |
| Testing | Playwright | Asli browser me poora flow check |

## 2. Data kaise chalta hai

```
Customer / Admin ka browser
        |
   Next.js (Vercel)  -- server par page banata hai, form ke kaam (Server Actions)
        |
   Supabase
     - Postgres : products, orders... (har table par Row Level Security)
     - Auth     : login / register
     - Storage  : product ki photo
```

- Browser ke paas sirf **publishable key** hoti hai. Koi secret key frontend me nahi.
- Kaun kya dekh / badal sakta hai, yeh **database khud tay karta hai** (RLS), sirf website ke bharose nahi.
- Order banana, stock ghatana, order cancel karna: yeh **database functions** karte hain, ek hi baar me (transaction),
  aur daam hamesha database se liya jaata hai, browser se nahi.

## 3. Kaun kya kar sakta hai

| Kaun | Kya |
|---|---|
| Bina login | Products dekhna, dhoondhna, cart (browser me) |
| Customer | Cart, wishlist, address, order karna, apne order dekhna |
| Staff | Products, category, stock, orders sambhalna |
| Admin | Staff ka sab kuch + store ki settings + kisko staff/admin banana hai |

Role `user_roles` table me hai. Policies `private.has_role()` se check karti hain (har request par taaza).

## 4. Database (tables)

| Table | Kaam |
|---|---|
| `profiles` | Customer ka naam, phone (login hote hi apne aap banta hai) |
| `user_roles` | admin / staff |
| `categories` | Category: naam, slug, photo, kram, on/off |
| `brands` | Brand (har product ka apna) |
| `products` | Naam, category, brand, size, MRP, bikri ka daam, stock, badge, on/off |
| `product_images` | Ek product ki kai photo |
| `collections`, `collection_products` | Home page ke hisse ("Popular", "New") jo admin banata hai |
| `store_settings` | Store ka naam, hero, delivery charge, COD on/off, test payment |
| `addresses` | Customer ke pate |
| `cart_items`, `wishlist_items` | Login customer ka cart aur wishlist |
| `orders`, `order_items` | Order aur uske saaman (daam us waqt ka save) |
| `order_events` | Order ka safar: pending -> confirmed -> packed -> shipped -> delivered |
| `payments` | Payment ka record (abhi test; baad me gateway) |

Baad ke liye jagah: `orders` me `courier`, `tracking_number`, `tracking_url` (shipping API) aur `payments.provider` (gateway).

SQL: `supabase/migrations/`.

## 5. Folder

```
src/app/(shop)/      storefront: home, shop, category, product, cart, wishlist, checkout, account
src/app/(auth)/      login, register
src/app/admin/       admin panel
src/components/ui/   shadcn components
src/components/      shop aur admin ke components
src/lib/supabase/    Supabase client (browser, server, proxy)
src/lib/             data laane wale functions, helpers
supabase/migrations/ database ka SQL
e2e/                 Playwright tests
docs/                yeh file
```

## 6. Roadmap (ek-ek step, har step test ke baad agla)

| # | Step | Kya banega |
|---|---|---|
| 0 | Naksha | Yeh document + database schema |
| 1 | Neev | Project, design system, Supabase jodna, purane 40 product daalna |
| 2 | Storefront | Home, category, shop (search + filter + sort), product page |
| 3 | Cart + wishlist | Bina login browser me, login par account me |
| 4 | Login + account | Register, login, profile, address, mere order |
| 5 | Checkout | Address, COD / test payment, order ban-na, stock ghatna |
| 6 | Admin panel | Dashboard, products, category, stock, orders, customers, settings, roles |
| 7 | Quality | Playwright tests, SEO, accessibility, speed |
| 8 | Live | Vercel par deploy |
| Baad me | | Asli payment gateway, shipping API, coupon, SMS/email |

**Haal (29 November 2026):** step 0 se 7 ho gaye (18 browser test production build par pass). Step 8 (Vercel par live) baaki.

Live karne se pehle Supabase dashboard me do cheezein:

1. Authentication → Sign In / Providers → Email → **Confirm email** band karo, ya apna SMTP jodo.
   Iske bina naye customer register nahi kar paate (Supabase ka apna email sirf project ke member ko jaata hai).
2. Authentication → URL Configuration → **Site URL** me live site ka address daalo.

Vercel par teen env variable: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`.

## 7. Suraksha ke niyam

- Har table par RLS; naye table ke saath grant aur policy ek hi migration me.
- Secret key kabhi `NEXT_PUBLIC_` me nahi, kabhi git me nahi (`.env.local` git se bahar).
- Server par user ki pehchaan `getClaims()` se, `getSession()` par bharosa nahi.
- Admin page: proxy me rok + server par rok + database me rok (teen parat).
- Form ka har input server par dobara check (zod).
- Koi analytics / tracking script nahi; Next.js telemetry band.
