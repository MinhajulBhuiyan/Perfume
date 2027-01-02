# Sporshiya

An online perfume shop. Products, prices, brands and categories come from the database.

## Structure
    apps/store/       the customer website
    apps/admin/       the operator panel
    packages/shared/  product data and types used by both apps

One repository, npm workspaces and one lock file at the root.

## Commands (run from the root)
    npm install      # first time only
    npm run dev      # store on http://localhost:3000, admin on http://localhost:3001
    npm run lint     # both apps
    npm run build    # both apps

To run one app only, add `-w @perfume/store` or `-w @perfume/admin`.

## Product data (Supabase)
Both apps read and write through `packages/shared`. Tables and access rules: `supabase/migrations/`.
Photos uploaded in the operator panel go to the `product-photos` bucket.
If the database stops a question, the store asks once more (`apps/store/src/lib/ask.ts`). If it still fails, an extra part of the page is left out, and for the product, the shop list or the brand list the store shows "Please try again" (`apps/store/src/lib/parts.ts`). Both are in the server log: search the Vercel logs for `[shop]`.
The store remembers answers for 40 seconds (`apps/store/src/lib/memory.ts`), so a change shows within a minute. Errors are never remembered. The bag and the operator panel always read the current data.

Set up once (the `.env.example` files list the values; `.env.local` files are ignored by Git):

1. Fill `apps/store/.env.local` and `apps/admin/.env.local`, including `ADMIN_PASSWORD`.
2. Fill `.env.local` in the root, then run `npm run db:setup`. It runs the migration files that have not run yet, and never overwrites products. `npm run backup` saves all data and pictures to `Desktop/Sporshiya-backups`.

On Vercel, add the same values to each project's environment variables.

## Store screens
- `/` home
- `/new`, `/gifting`, `/sale` the newest perfumes, gift sets and what is on sale. Brands, Gifting, Sale and the shop share one list: `apps/store/src/components/shop/listing.tsx`
- `/shop` search (name, brand, country, region, family, notes, description), filters, sorting. A filter without products is hidden
- `/brands` all brands, `/brands/<name>` one brand
- `/product/<name>` product page and cart, similar fragrances, recently viewed (kept in the visitor's browser only)
- `/about`, `/contact` and the other information pages, when they are published
- `/checkout` details, UK address, billing address, delivery, total and the terms, without an account. Then to the payment page of Stripe. Not found while checkout is off
- `/order/<secret key>` what was ordered, its status and the invoice. The key is the only way in: never in search engines

The site is light only.

## Orders
All rules are in the database: `supabase/migrations/0010_orders.sql` and `0016_payment.sql`. It works out prices, delivery and totals, and checks stock again when an order is placed. The browser's total is only compared.

- **Switch**: in the operator panel, under Checkout and delivery. Off by default. It opens only with an active delivery method, while the automatic cancellation runs, with Stripe set up, and with the legal name, address, contact email, finished invoice terms and published Terms and Returns pages. None of these can be emptied while it is on
- **Stock**: an order reserves the bottles. They are given back when it is cancelled or refunded before it is sent. Shipped takes them off the stock. Returned asks if they go back in stock. Each step counts once
- A size without a stock number cannot be ordered. Inventory lists those sizes under "No stock number"
- **Unpaid orders** are cancelled after 60 minutes by a timer in the database (Supabase Cron, every 5 minutes)
- **Limits** for unpaid orders: 2 at a time for one email or phone, 4 for one internet connection, 20 items in one order
- **Parcel limits**: bottles of at most 150 ml, and at most 8 bottles in one order (quantity x bottles in the pack). Changed under Business and invoices
- The minutes, limits and postcodes without delivery (JE, GY, IM) are changed in the operator panel, under Rules
- Orders and customers can only be read by the operator panel. Backups contain customer details: keep them private

## Card payment (Stripe)
The customer pays on Stripe's own page: card, Apple Pay or Google Pay. Card numbers never reach this shop.

1. The store saves the order, keeps the bottles and opens the payment page (`apps/store/src/lib/payment.ts`). That page closes 10 minutes before the bottles are given back.
2. Stripe sends a signed message to `/api/stripe` of the operator panel (`apps/admin/src/app/api/stripe/route.ts`). There is no login, but only a message with a valid signature counts. **Only this makes an order Paid**: not the thank-you page, not a button, not the public key of the database.
3. In one step the order becomes Paid and gets its invoice. The same message twice does nothing the second time.
4. Cancelled, expired or failed: the bottles are free again and the customer still has the bag.

Refunds are made in the Stripe dashboard, and the order follows by itself. All the money back: Refunded. A part: the status stays, and the amount is shown on the order and the invoice. The sales on the Dashboard do not go down for a part.

| Variable | `apps/store/.env.local` | `apps/admin/.env.local` | What |
| --- | --- | --- | --- |
| `STRIPE_SECRET_KEY` | yes | yes | starts with `sk_test_` |
| `STRIPE_WEBHOOK_SECRET` | | yes | starts with `whsec_`, from the webhook |
| `GMAIL_USER` | | yes | the Gmail address that sends the invoices |
| `GMAIL_APP_PASSWORD` | | yes | an app password of that Google account |
| `STRIPE_LIVE` | later | later | `yes`, only together with a real `sk_live_` key. Without it a real key is refused |

On Vercel: the same names in the same two projects. Publish again after a change.

**Webhook online**: in the Stripe dashboard, Developers, Webhooks, add `https://<address of the operator panel>/api/stripe` with the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `charge.refunded`, `refund.updated` and `refund.failed`. Copy its signing secret to `STRIPE_WEBHOOK_SECRET` of the admin project. Test mode and real mode each have their own webhook and secret. If Vercel asks for a login before the operator panel opens (Deployment Protection), Stripe cannot reach it.

**Webhook on this computer**: `stripe login`, then `stripe listen --forward-to localhost:3001/api/stripe`. It shows a `whsec_` secret for `apps/admin/.env.local`; it is not the secret of the online webhook. Remember that localhost uses the same database as the online shop.

## Invoices
- Made by the database when the payment arrives, numbered INV-00001 and upwards without gaps. Everything on it is a copy of that moment: later changes of products or business details do not change it, and it cannot be edited or deleted
- The PDF is drawn when somebody opens it (`packages/shared/src/invoice-pdf.ts`): by the customer on the order page or in the account, by the owner on the order
- Business details, VAT and the short terms are in the operator panel, under Business and invoices. VAT is off by default
- **Email**: the order confirmation with the PDF goes out with Gmail after the payment. If that fails the order stays Paid; the Orders page shows it, and the order has a button to send it again

## Dashboard
In the operator panel. What each number means is in `supabase/migrations/0011_dashboard.sql`: a sale is an order that is Paid, Processing, Shipped or Delivered, on the day it was placed (UK time). Sales are without delivery, revenue is with delivery.

## Accounts
Customers can register, log in, see and follow their orders, and keep their details and addresses. Guests can still order. The rules are in the database: `supabase/migrations/0012_accounts.sql`.

- **Switch**: in the operator panel, under Checkout and delivery. Off by default. While it is off, the account pages do not exist and nobody can register
- Supabase keeps the logins and sends the emails. The shop asks it with the public key, from the server only: `packages/shared/src/account-auth.ts`. The login is in two cookies that scripts in the browser cannot read; `apps/store/src/proxy.ts` renews it
- **The password is chosen after opening the link in the email**, never before. So nobody can register with the address of somebody else and wait for them to confirm it
- **Guest orders** join an account when its email address is confirmed. An order placed while logged in belongs to that account, also with another email address
- A customer reads and changes data only through functions that look up who is logged in (`account_now`). The tables are closed. The operator panel has its own login, which has nothing to do with these accounts
- **Limits**: 10 login attempts in 15 minutes for one visitor and email, 3 emails an hour to one address, 20 addresses
- `npm run backup` saves the customers' details and addresses, but not their passwords. Those are only in Supabase

The emails are sent by Gmail, from `sporshiya.uk@gmail.com`. Before accounts are switched on, set in Supabase under Authentication:
1. Email, SMTP settings: sender `sporshiya.uk@gmail.com`, name `Sporshiya`, host `smtp.gmail.com`, port `465`, username `sporshiya.uk@gmail.com`. The password is a Google app password. It is only in Supabase: never in a file of this project
2. URL configuration, Site URL: `https://www.sporshiya.com`, without `/` at the end. The links in the emails use it
3. Sign in, Email: "Confirm email" stays on, at least 8 characters in a password, links work for 3600 seconds
4. Email, Templates: "Confirm sign up" from `supabase/emails/confirm.html`, with the subject "Confirm your account". "Reset password" from `supabase/emails/reset.html`, with the subject "Reset your password"
5. Rate limits: 15 emails an hour. A free Gmail account may send about 500 a day, and then stops for up to 24 hours. 15 an hour is at most 360 a day

Then register once with a real address, and choose a new password once. The email address of an account cannot be changed yet.

If no emails arrive: a new password for the Google account ends the app password, so make a new one and put it in Supabase. The server log of the shop says "an email was not sent" when the limit is reached.

## Comparison
Customers choose up to 4 perfumes with "Compare" and see them side by side on `/compare`. The choice stays in their own browser (`apps/store/src/lib/compare.ts`), also with an account. Prices and details are read again each time. A row that is empty for every chosen perfume is not shown, so fill in the details in the operator panel. The country of origin is the perfume's own, never that of its brand.

## The owner's own texts and pictures
In the operator panel: Website settings, Home page, Banners and Information pages. What they can hold, how it is checked and what the shop shows while it is empty: `packages/shared/src/site.ts`. They need `supabase/migrations/0014_website.sql`. Without it the panel says so, and the shop looks as it did before.

- **Website settings**: name, slogan, contact details and social media. What is empty is not shown. The name in the emails of accounts is not changed by this: it is in Supabase
- **Offer bar and trust strip**: both off until they are turned on, on every page of the shop. They need `supabase/migrations/0017_shop_front.sql`; without it the shop leaves them out and the panel says so
- **Home page**: the three tabs (New in, Offers, Best sellers), the round pictures, two adverts and two headings. A tab without a choice fills itself; what it then shows is said in the panel. A section without anything in it is not in the shop. Offers and Best sellers fill themselves only after `supabase/migrations/0017_shop_front.sql`
- **Gifting and Sale**: pages of the shop that are in the menu only while there are such products. Gifting: what has the product type Gift Set (any type with the word gift). Sale: what has a sale price; that needs `supabase/migrations/0017_shop_front.sql`. Sale prices are entered on the page of the product, in Bulk edit, or in the spreadsheet ("New sale price"; none ends the sale)
- **Banners**: the big pictures at the top of the home page. Off until they are turned on. All that are on and in their days are shown, at most six, in the owner's order. Both days are included, in UK time. They do not move by themselves. The panel needs `supabase/migrations/0017_shop_front.sql`
- **Popup**: a window over the shop, off until it is turned on. Each visitor sees it once: their own browser remembers its headline and picture, so another one is a new popup. Never on the checkout, account and order pages, and not over the open bag or while somebody is typing. The public key cannot read it while it is off or outside its days. It needs `supabase/migrations/0017_shop_front.sql`
- **Information pages**: `/about`, `/contact`, `/delivery`, `/returns`, `/faq`, `/privacy` and `/terms`. All start as a draft with [blanks]. The database refuses to publish a page with a blank, and the public key cannot read a draft. Only published pages are in the footer and in `/sitemap.xml`
- **Texts are never code**: links must start with `/`, `https://`, `http://` or `mailto:`, and the shop checks everything again when it reads it
- **Pictures** of the whole panel are made smaller in the browser and sent to the panel, which reads the file itself before it keeps it: a real JPG, PNG or WebP, at most 4 MB, and large enough for its place (`packages/shared/src/picture.ts`). A replaced picture stays in the storage

## Many products at once
In the operator panel: Bulk edit, Import and export, Missing information and Change history. They need `supabase/migrations/0015_bulk.sql`. Without it the panel says so, and everything else works as before.

- **Fields and rules**: `packages/shared/src/bulk.ts`, with the same checks as the product form. Rows are matched by product ID and size ID. A name that is not in its list is a mistake, never a new item
- **Spreadsheet**: one row for each size, at most 5000 rows and 4 MB. An empty cell changes nothing. "Stock now" and "Price now" are only to read. The cost price, supplier and SKU are never in it
- **Before saving**: the panel shows every change. A row with a mistake is left out as a whole. A price that changes by more than 30% must be agreed to (`BIG_CHANGE`). If anything changed since the preview, nothing is saved
- **Saving** is one step in the database, all or nothing, and it may take up to 40 seconds instead of the usual 8
- **Undo** puts a value back only when it is still what the change made of it, and never takes away stock that is kept for an order. Orders keep their own names and prices
- **Gender** is the shop's category For Him, For Her or Unisex. Other categories, such as Mini, stay
- **Stock history**: the database writes every change of a stock number itself, whoever makes it. Nobody can edit it. It starts on the day that 0015 runs

## Google
- **Switch**: in the operator panel, under Checkout and delivery. Off by default: every page then asks search engines not to show it. Accounts, checkout, orders, the comparison and the operator panel are never shown, whatever the switch says
- **Title and description**: in the form of a product and of a brand. When they are empty, they are made from the real data: `apps/store/src/lib/seo.ts`
- The address for search engines and shared links is in `apps/store/src/config/brand.ts`
- `/sitemap.xml` has every active product, brand and category, and the published information pages. A search or a filter is not for search engines: it shows the same perfumes once more
- What search engines read about a product says if it is in stock only when it has a stock number
- The brand fields and the switch need `supabase/migrations/0013_google.sql`. Without it they are not shown, and the shop stays off Google

## What to change
- Delivery methods and prices: in the operator panel, under Checkout and delivery
- Products: in the operator panel
- Stock: in the operator panel, under Inventory, or under Bulk edit for many at once. Empty means in stock, not counted, and cannot be ordered online. For a pack, count packs
- Fields of the product form: `packages/shared/src/product-fields.ts`. `internal: true` shows "Only in the admin"
- Brands, regions, countries, cities, families, notes, product types and collections: in the operator panel. A renamed or merged name is remembered, so the import does not bring it back
- Active / inactive: an inactive brand hides its page and its products at once, also online. An inactive region, country or city hides only its name and filter
- "For Him" and "For Her" in the database are shown as "Men" and "Women": `packages/shared/src/products.ts`
- Formatted texts (bold, lists, links, pictures): only safe parts are kept, see `packages/shared/src/rich.ts`. A plain copy is saved too
- Shop name, slogan, WhatsApp number (the button is hidden while it is empty), home page and information pages: in the operator panel. The original texts: `packages/shared/src/site.ts`
- Colours, type scale and buttons: `apps/store/src/app/globals.css`; fonts: `apps/store/src/app/layout.tsx`. The sections of the home page: `apps/store/src/components/home`. The links of the menu: `apps/store/src/lib/menu.ts`
- Picture of a shared link: `apps/store/public/images/social.jpg` (only the name of the shop)

Not included: PayPal, Klarna, emails about the status of an order, coupons, wishlist, reviews, loyalty points and a contact form.
